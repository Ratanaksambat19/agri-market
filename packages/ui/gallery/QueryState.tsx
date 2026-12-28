import type { UseQueryResult } from "@tanstack/react-query";
import { Card, QueryState } from "../src";
import { Example } from "./Example";
import { KHMER } from "./samples";

// The parts of a query that QueryState reads.
const query = (state: { data?: string; isPending?: boolean; error?: Error }) =>
  ({ refetch: async () => {}, isPending: false, error: null, ...state }) as unknown as UseQueryResult<string>;
const missing = Object.assign(new Error(), { code: "NOT_FOUND" });
const notFound = { title: "រកមិនឃើញការលក់នេះទេ", text: "តំណនេះអាចចាស់", link: { href: "#", label: "មើលការលក់ទាំងអស់" } };

export function QueryStateGallery() {
  const show = (data: string) => <Card>{data}</Card>;
  return (
    <>
      <Example name="loading"><QueryState query={query({ isPending: true })} skeleton={["h-16", "h-16"]}>{show}</QueryState></Example>
      <Example name="data"><QueryState query={query({ data: KHMER })}>{show}</QueryState></Example>
      <Example name="error"><QueryState query={query({ error: new Error() })}>{show}</QueryState></Example>
      <Example name="not found"><QueryState query={query({ error: missing })} notFound={notFound}>{show}</QueryState></Example>
    </>
  );
}
