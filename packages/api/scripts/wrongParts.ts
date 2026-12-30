import type { Shapes } from "./specShapes.ts";

/** What in a real answer does not fit its type, such as "sales[0].status: finished is not one of …". */
export function wrongParts(types: Shapes["types"], type: string, value: unknown, path = "answer"): string[] {
  const options = type.split(" | ");
  if (value === null) return options.includes("null") ? [] : [`${path}: null, but it should be ${type}`];
  const [first] = options;
  if (first.endsWith("[]")) {
    if (!Array.isArray(value)) return [`${path}: not a list`];
    return value.flatMap((one, index) => wrongParts(types, first.slice(0, -2), one, `${path}[${index}]`));
  }
  const lines = types[first];
  if (lines) {
    if (typeof value !== "object") return [`${path}: not an object`];
    const fields = lines.map((line) => /^(\w+)(\??): (.+)$/.exec(line)!);
    const known = fields.map(([, key]) => key);
    const entries = value as Record<string, unknown>;
    return [
      ...Object.keys(entries).filter((key) => !known.includes(key)).map((key) => `${path}.${key}: this app does not know it`),
      ...fields.flatMap(([, key, optional, text]) => {
        if (entries[key] === undefined) return optional ? [] : [`${path}.${key}: missing`];
        return wrongParts(types, text, entries[key], `${path}.${key}`);
      }),
    ];
  }
  if (["string", "number", "boolean", "object"].includes(first)) {
    return typeof value === first ? [] : [`${path}: ${typeof value}, but it should be ${type}`];
  }
  return options.includes(String(value)) ? [] : [`${path}: ${String(value)} is not one of ${type}`];
}
