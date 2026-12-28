import { safeStorage } from "@agri/shared";

const KEY = "agri-returning";

/** True on a phone where somebody has signed in before. They skip the welcome screen. */
export const isReturning = () => safeStorage.getItem(KEY) === "true";
export const rememberBuyer = () => safeStorage.setItem(KEY, "true");
