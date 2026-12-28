import { safePath as anySafePath } from "@agri/shared";

/** Only paths inside this app. Anything else becomes the list of sales. */
export const safePath = (path: string | null) => anySafePath(path, ["/sales", "/basket", "/orders", "/profile", "/demo"]);
