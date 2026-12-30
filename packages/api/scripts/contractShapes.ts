import { readFileSync } from "node:fs";
import ts from "typescript";
import type { Shapes } from "./specShapes.ts";

const src = (name: string) => `${import.meta.dirname}/../src/${name}`;

/**
 * The same lines as specShapes(), from src/contract.ts and the endpoint functions.
 * Two types can have the same fields, such as a point and a province. Then one type here stands for both, and
 * `sameAs` gives the name that the lines use for each of them.
 */
export function contractShapes(): Shapes & { sameAs: Record<string, string> } {
  const program = ts.createProgram([src("contract.ts")], { strict: true, noEmit: true });
  const checker = program.getTypeChecker();
  const file = program.getSourceFile(src("contract.ts"))!;

  /** The names in the definition, by the name here. They stand at the start of the comment above each type. */
  const names = new Map<string, string[]>();
  const types: Shapes["types"] = {};

  const declarations = file.statements.filter((one) => ts.isInterfaceDeclaration(one) || ts.isTypeAliasDeclaration(one));
  for (const one of declarations) {
    const comment = ts.getJSDocCommentsAndTags(one).map((doc) => doc.getText()).join(" ");
    const found = /^\/\*\* ((?:\w+Dto(?:, )?)+)/.exec(comment)?.[1].split(", ");
    if (found) names.set(one.name.text, found);
  }

  const nameText = (name: string) => names.get(name)?.[0] ?? name;

  function typeText(type: ts.Type): string {
    const { flags } = type;
    if (type.isUnion()) {
      const parts = type.types.filter((one) => !(one.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)));
      const isNull = type.types.some((one) => one.flags & ts.TypeFlags.Null);
      const isBoolean = parts.every((one) => one.flags & ts.TypeFlags.BooleanLiteral);
      const text = isBoolean ? "boolean" : parts.map(typeText).sort().join(" | ");
      return isNull ? `${text} | null` : text;
    }
    if (type.isStringLiteral()) return type.value;
    if (flags & ts.TypeFlags.String) return "string";
    if (flags & ts.TypeFlags.Number) return "number";
    if (checker.isArrayType(type)) return `${typeText(checker.getTypeArguments(type as ts.TypeReference)[0])}[]`;
    if (type.aliasSymbol?.name === "Partial") return "object";
    if (!type.symbol) throw new Error(`Cannot read ${checker.typeToString(type)} in contract.ts`);
    return nameText(type.symbol.name);
  }

  // Without a name in the definition it is a small part of a type, or an error, which the definition does not have.
  for (const one of declarations.filter(({ name }) => names.has(name.text))) {
    const type = checker.getTypeAtLocation(one.name);
    const members = type.isUnion() ? type.types : [type];
    const keys = [...new Set(members.flatMap((member) => member.getProperties().map(({ name }) => name)))];
    const lines = keys.map((key) => {
      const found = members.flatMap((member) => member.getProperty(key) ?? []);
      const isOptional = found.length < members.length || found.some((symbol) => symbol.flags & ts.SymbolFlags.Optional);
      const texts = new Set(found.flatMap((symbol) => typeText(checker.getTypeOfSymbol(symbol)).split(" | ")));
      const text = [...texts].filter((part) => part !== "null").sort().concat(texts.has("null") ? ["null"] : []);
      return `${key}${isOptional ? "?" : ""}: ${text.join(" | ")}`;
    });
    for (const name of names.get(one.name.text)!) types[name] = lines.sort();
  }

  const code = ["staffApi.ts", "buyerApi.ts"].map((name) => readFileSync(src(name), "utf8")).join("\n");
  const calls = [...code.matchAll(/\b(?:json<([\w[\]]+)>|nothing)\(\s*"(\w+)",\s*"([^"]+)"/g)];
  const endpoints = calls.map(([, answer, method, path]) => {
    const [, name, list] = /^(\w+)(\[\])?$/.exec(answer ?? "nothing")!;
    return `${method} ${path}: ${nameText(name)}${list ?? ""}`;
  });
  const sameAs = Object.fromEntries([...names.values()].flatMap((all) => all.map((name) => [name, all[0]])));
  return { types, endpoints: endpoints.sort(), sameAs };
}
