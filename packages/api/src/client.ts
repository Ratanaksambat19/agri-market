import type { BuyerMe } from "./contract";
import { ApiError, toApiError, withNetworkErrors } from "./error";
import { fillPath, toQuery, type Params, type Query } from "./url";

/** A weak signal can leave a request hanging for minutes. Give up, so the person can try again. */
const TIMEOUT = 30_000;

export interface ClientOptions {
  /** Null when signed out. It may wait, for example to renew the token. */
  getToken: () => string | null | Promise<string | null>;
  getLocale: () => BuyerMe["locale"];
  /** After a 401. The error is still thrown. */
  onSignedOut: (error: ApiError) => void;
  /** After a 403. The error is still thrown. */
  onForbidden: (error: ApiError) => void;
  /** Gets the server's time from every answer. Connect it to the clock in @agri/shared. */
  onServerTime?: (iso: string) => void;
  baseUrl?: string;
}

/** Has the same shape as the argument of a queryFn, so `queryFn: api.getItems` can be cancelled too. */
export interface RequestOptions {
  signal?: AbortSignal;
}

type Method = "GET" | "POST" | "PATCH" | "DELETE";

interface Call extends RequestOptions {
  /** Fills the ":name" parts of the path. */
  params?: Params;
  query?: Query;
  /** Sent as JSON, except a form with a file. */
  body?: unknown;
  /** Sent as Idempotency-Key, so sending the same thing twice counts once. */
  key?: string;
  /** Instead of the language of the screen. */
  locale?: BuyerMe["locale"];
  /** Instead of 30 seconds, for something large. */
  timeout?: number;
}

export interface DownloadedFile {
  blob: Blob;
  /** Null when the server gives no name. */
  name: string | null;
}

export type Client = ReturnType<typeof createClient>;

export function createClient({
  getToken,
  getLocale,
  onSignedOut,
  onForbidden,
  onServerTime,
  baseUrl = "/api/v1",
}: ClientOptions) {
  async function send<T>(
    method: Method,
    path: string,
    { params, query, body, key, signal, locale }: Call,
    read: (response: Response) => Promise<T>,
    timeout?: number,
  ): Promise<T> {
    const url = baseUrl + fillPath(path, params) + toQuery(query);
    const limit = withTimeout(signal, timeout);
    try {
      return await withNetworkErrors(signal, async () => {
        const token = await getToken();
        // The browser itself describes a form, because only it knows where each part ends.
        const isForm = body instanceof FormData;
        const response = await fetch(url, {
          method,
          headers: {
            "Accept-Language": locale ?? getLocale(),
            ...(token && { Authorization: `Bearer ${token}` }),
            ...(body !== undefined && !isForm && { "Content-Type": "application/json" }),
            ...(key !== undefined && { "Idempotency-Key": key }),
          },
          body: isForm || body === undefined ? body : JSON.stringify(body),
          signal: limit.signal,
        });
        // The mock plays another day, and says so in X-Server-Time. The real server has only the usual header, in whole seconds.
        const serverTime = response.headers.get("X-Server-Time") ?? response.headers.get("Date");
        if (serverTime) onServerTime?.(serverTime);
        if (!response.ok) throw await toApiError(response);
        return await read(response);
      });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onSignedOut(error);
      if (error instanceof ApiError && error.status === 403) onForbidden(error);
      throw error;
    } finally {
      limit.clear();
    }
  }

  return {
    /** For an endpoint that returns data. */
    json: <T>(method: Method, path: string, call: Call = {}) =>
      send(method, path, call, (response) => readJson<T>(response), call.timeout ?? TIMEOUT),

    /** For an endpoint that returns nothing: a 204, or any other success with no body. */
    nothing: (method: Method, path: string, call: Call = {}) =>
      send(method, path, call, readNothing, TIMEOUT),

    /** For an endpoint that returns a file. There is no time limit, because a large file on a slow phone takes long. */
    file: (path: string, call: Call = {}) => send("GET", path, call, readFile),
  };
}

/** One signal that stops when the caller cancels, or when time is up. */
function withTimeout(signal: AbortSignal | undefined, timeout: number | undefined) {
  const controller = new AbortController();
  const cancel = () => controller.abort(signal?.reason);
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);
  const timer = timeout === undefined ? undefined : setTimeout(() => controller.abort(), timeout);
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
    },
  };
}

/** A success that is not from our API, such as the sign-in page of a public Wi-Fi. So we do not know what happened. */
const notOurAnswer = (cause?: unknown) =>
  new ApiError(0, "NETWORK", { message: "The answer is not from the API", cause });

function parse<T>(text: string): T {
  try {
    return JSON.parse(text) as T;
  } catch (cause) {
    throw notOurAnswer(cause);
  }
}

// An empty body fails here. Otherwise a payment could look finished with no result to show.
const readJson = async <T>(response: Response) => parse<T>(await response.text());

async function readNothing(response: Response): Promise<void> {
  const text = await response.text();
  if (text) parse(text);
}

async function readFile(response: Response): Promise<DownloadedFile> {
  // The API sends Excel and PDF files, never a web page.
  if (response.headers.get("Content-Type")?.startsWith("text/html")) throw notOurAnswer();
  return { blob: await response.blob(), name: fileName(response.headers.get("Content-Disposition") ?? "") };
}

/** Prefers filename*, the only form that can hold Khmer. */
function fileName(disposition: string): string | null {
  const encoded = /filename\*\s*=\s*UTF-8''([^;\s]+)/i.exec(disposition);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      // Badly encoded. Use the plain name.
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]+)"|([^;\s]+))/i.exec(disposition);
  return plain?.[1] ?? plain?.[2] ?? null;
}
