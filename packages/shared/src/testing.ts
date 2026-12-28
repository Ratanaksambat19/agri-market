import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// For tests only. It reads files, so it is not in index.ts.

type Tree = { [key: string]: string | string[] | Tree };

/** Every key, with what both languages must share: the {{names}}, the bold marks and the length of a list. */
function keys(tree: Tree, path = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]): [string, string][] => {
    if (Array.isArray(value)) return [[path + key, `${value.length} entries`]];
    if (typeof value === "object") return keys(value, `${path}${key}.`);
    return [[path + key, (value.match(/\{\{\w+\}\}|\*\*/g) ?? []).sort().join(" ")]];
  });
}

function empty(tree: Tree, path = ""): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? (value.trim() ? [] : [path + key]) : empty(value as Tree, `${path}${key}.`),
  );
}

/**
 * Compares <folder>/km/*.json with <folder>/en/*.json. Each problem names the file and the key,
 * so a test only needs: expect(languageProblems(folder)).toEqual([])
 */
export function languageProblems(folder: string): string[] {
  const files = (locale: string) => readdirSync(join(folder, locale)).filter((name) => name.endsWith(".json"));
  const names = [...new Set([...files("km"), ...files("en")])].sort();
  return names.flatMap((name) => {
    const missing = ["km", "en"].filter((locale) => !existsSync(join(folder, locale, name)));
    if (missing.length > 0) return missing.map((locale) => `${locale}/${name}: the file is missing`);

    const read = (locale: string) => JSON.parse(readFileSync(join(folder, locale, name), "utf8")) as Tree;
    const km = read("km");
    const en = read("en");
    const kmKeys = new Map(keys(km));
    const enKeys = new Map(keys(en));
    return [
      ...[...enKeys.keys()].filter((key) => !kmKeys.has(key)).map((key) => `km/${name}: "${key}" is missing`),
      ...[...kmKeys.keys()].filter((key) => !enKeys.has(key)).map((key) => `en/${name}: "${key}" is missing`),
      ...[...enKeys]
        .filter(([key, shape]) => kmKeys.has(key) && kmKeys.get(key) !== shape)
        .map(([key, shape]) => `${name}: "${key}" has "${kmKeys.get(key)}" in km, but "${shape}" in en`),
      ...empty(km).map((key) => `km/${name}: "${key}" is empty`),
      ...empty(en).map((key) => `en/${name}: "${key}" is empty`),
    ];
  });
}
