import { ApiError } from "./error";

export type Params = Record<string, string>;
export type Query = Record<string, string | number | boolean | null | undefined>;

/** Fills "/staff/sales/:number". Values can come from a link, so they must never change which endpoint is called. */
export function fillPath(path: string, params: Params = {}): string {
  return path.replace(/:(\w+)/g, (_, name: string) => {
    const value = params[name];
    // Encoding does not help here: "" and ".." would still lead to another endpoint. Nothing has such an id.
    if (!value || value === "." || value === "..") throw new ApiError(404, "NOT_FOUND", { message: `No ${name}` });
    return encodeURIComponent(value);
  });
}

/** Leaves out empty filters, such as the cursor of the first page. */
export function toQuery(query: Query = {}): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) search.set(name, String(value));
  }
  const text = search.toString(); // search.size is missing on older iPhones
  return text && `?${text}`;
}
