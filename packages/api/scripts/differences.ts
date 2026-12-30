import type { Shapes } from "./specShapes.ts";

/** Every difference in one line. "-" is only on the server, and "+" is only in this code. */
export function differences(server: Shapes, code: Shapes & { sameAs: Record<string, string> }): string[] {
  const rename = (line: string) => line.replace(/\w+Dto\b/g, (name) => code.sameAs[name] ?? name);
  const compare = (where: string, theirs: string[], ours: string[]) => [
    ...theirs.map(rename).filter((line) => !ours.includes(line)).map((line) => `- ${where}${line}`),
    ...ours.filter((line) => !theirs.map(rename).includes(line)).map((line) => `+ ${where}${line}`),
  ];
  const names = [...new Set([...Object.keys(server.types), ...Object.keys(code.types)])].sort();
  return [
    ...compare("", server.endpoints, code.endpoints),
    ...names.flatMap((name) => compare(`${name}.`, server.types[name] ?? [], code.types[name] ?? [])),
  ];
}
