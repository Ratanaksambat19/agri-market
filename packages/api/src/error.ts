import type { ErrorCode } from "./contract";

/**
 * Codes from the server, plus two of our own.
 * NETWORK: no usable answer came back. The status is 0, and the change may still have been made.
 * UNKNOWN: the server refused, but without a code, such as a 502 page from a proxy.
 */
export type ApiErrorCode = ErrorCode | "NETWORK" | "UNKNOWN";

interface Info {
  message?: string;
  details?: unknown;
  requestId?: string | null;
  cause?: unknown;
}

/** The one kind of error a request can fail with, so screens handle one kind. */
export class ApiError extends Error {
  readonly details: unknown;
  /** Helps the backend team find the request in their logs. */
  readonly requestId: string | null;

  constructor(
    /** The HTTP status, or 0 when no usable answer came back. */
    readonly status: number,
    readonly code: ApiErrorCode,
    { message = code, details, requestId = null, cause }: Info = {},
  ) {
    super(message, { cause });
    this.name = "ApiError";
    this.details = details;
    this.requestId = requestId;
  }
}

/** Reads the error body. It may be cut off, empty or an HTML page, and the status still counts. */
export async function toApiError(response: Response): Promise<ApiError> {
  let body: Record<string, unknown> = {};
  try {
    body = Object(await response.json());
  } catch {
    // Not JSON. The status is all we know.
  }
  const text = (value: unknown) => (typeof value === "string" ? value : undefined);
  return new ApiError(response.status, (text(body.code) as ErrorCode | undefined) ?? "UNKNOWN", {
    message: text(body.message),
    details: body.details,
    requestId: text(body.requestId),
  });
}

/** Turns a lost connection into an ApiError. A request the caller cancelled is not a failure, so it stays as it is. */
export async function withNetworkErrors<T>(signal: AbortSignal | undefined, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (cause) {
    if (cause instanceof ApiError || signal?.aborted) throw cause;
    throw new ApiError(0, "NETWORK", { message: "No answer from the server", cause });
  }
}
