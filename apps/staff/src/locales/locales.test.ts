import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const folder = (locale: string) => join(__dirname, locale);

const flatten = (texts: object, before = ""): [string, string][] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "string" ? [[before + key, value] as [string, string]] : flatten(value, `${before}${key}.`),
  );
const read = (locale: string, file: string) =>
  new Map(flatten(JSON.parse(readFileSync(join(folder(locale), file), "utf8"))));
const marks = (text = "") => (text.match(/\{\{\w+\}\}|\*\*/g) ?? []).sort();

it.each(readdirSync(folder("en")).filter((file) => file.endsWith(".json")))("%s has the same texts in Khmer", (file) => {
  const en = read("en", file);
  const km = read("km", file);
  expect([...km.keys()].sort()).toEqual([...en.keys()].sort());
  for (const [key, text] of en) {
    expect(marks(km.get(key)), key).toEqual(marks(text));
    const words = text.replace(/\{\{\w+\}\}|KHQR/g, "");
    if (/[a-z]/i.test(words)) expect(km.get(key), key).not.toBe(text);
  }
});
