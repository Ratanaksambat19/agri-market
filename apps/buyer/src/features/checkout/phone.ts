/** People also type spaces, dashes and brackets. None of them is part of the number. */
export const compactPhone = (text: string) => text.replace(/[\s().-]/g, "");

/** The server checks the same (B02 and B06). */
export const isPhone = (text: string) => /^\+?\d{8,15}$/.test(compactPhone(text));

/** A saved number the way people here write it: +85512345678 is 012 345 678. A number from abroad stays as it is. */
export function showPhone(saved: string): string {
  const local = saved.replace(/^\+855(?=\d{8,9}$)/, "0");
  return /^0\d{8,9}$/.test(local) ? local.replace(/^(\d{3})(\d{3})/, "$1 $2 ") : saved;
}
