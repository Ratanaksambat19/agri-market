import type { ErrorCode } from "@agri/api";

/** SRS 9.1. The apps translate the code, so the message is only for developers. */
const ERRORS = {
  INVALID_INPUT: [400, "Something is missing or not right."],
  NOT_SIGNED_IN: [401, "Sign in first."],
  INVALID_TELEGRAM_DATA: [401, "This did not come from Telegram, or it is too old."],
  FORBIDDEN: [403, "Your role may not do this."],
  WRONG_POINT: [403, "This is for another drop-off point."],
  ACCOUNT_NOT_SET_UP: [403, "This account has no role yet."],
  NOT_FOUND: [404, "Not found."],
  CODE_NOT_FOUND: [404, "No order has this code."],
  INVALID_STATUS: [409, "Not possible in this status."],
  CHANGED: [409, "Someone else changed this."],
  BASKET_CHANGED: [409, "Some goods are no longer available."],
  AMOUNT_CHANGED: [409, "The amount has changed."],
  ALREADY_PAID: [409, "This is already paid."],
  NOT_READY: [409, "The goods have not arrived."],
  PICKUP_FINISHED: [409, "Pickup has finished."],
  TOO_MANY_REQUESTS: [429, "Too many requests. Wait a moment."],
} as const satisfies Record<ErrorCode, readonly [status: number, message: string]>;

export const isErrorCode = (value: unknown): value is ErrorCode => typeof value === "string" && value in ERRORS;

/** Throw this anywhere, and the caller gets the error body from SRS 9.1. */
export class Failure extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    readonly details?: unknown,
    /** Only for WRONG_POINT, which is 409 after a scan. */
    status: number = ERRORS[code][0],
  ) {
    super(ERRORS[code][1]);
    this.status = status;
  }
}
