// Turns the API's own definition (OpenAPI) into short lines of text, which are easy to compare with contractShapes().

export interface Shapes {
  /** By the name in the definition, such as "ItemDto". */
  types: Record<string, string[]>;
  /** Such as "GET /staff/items: ItemPageDto". */
  endpoints: string[];
}

interface Schema {
  $ref?: string;
  allOf?: Schema[];
  type?: string;
  enum?: (string | null)[];
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  nullable?: boolean;
}
type Content = Record<string, { schema?: Schema }>;
interface Operation {
  responses: Record<string, { content?: Content }>;
}
export interface Spec {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema> };
}

const withNull = (text: string, isNull: boolean | undefined) => (isNull ? `${text} | null` : text);

function typeText(schema: Schema | undefined): string {
  if (!schema) return "nothing";
  if (schema.$ref) return withNull(schema.$ref.split("/").at(-1)!, schema.nullable);
  if (schema.allOf) return withNull(schema.allOf.map(typeText).join(" & "), schema.nullable);
  if (schema.enum) return withNull(schema.enum.filter((one) => one !== null).sort().join(" | "), schema.nullable);
  if (schema.type === "array") return withNull(`${typeText(schema.items)}[]`, schema.nullable);
  return withNull(schema.type === "integer" ? "number" : (schema.type ?? "unknown"), schema.nullable);
}

export function specShapes({ paths, components }: Spec): Shapes {
  const types = Object.entries(components.schemas).map(([name, { properties = {}, required = [] }]) => {
    const lines = Object.entries(properties).map(([key, schema]) => `${key}${required.includes(key) ? "" : "?"}: ${typeText(schema)}`);
    return [name, lines.sort()] as const;
  });
  const endpoints = Object.entries(paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, { responses }]) => {
      const success = Object.keys(responses).find((status) => status.startsWith("2")) ?? "";
      const answer = Object.values(responses[success]?.content ?? {})[0]?.schema;
      return `${method.toUpperCase()} ${path.replace("/api/v1", "").replace(/\{(\w+)\}/g, ":$1")}: ${typeText(answer)}`;
    }),
  );
  return { types: Object.fromEntries(types), endpoints: endpoints.sort() };
}
