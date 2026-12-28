import { createAccess } from "../src";
import { STAFF_ACTIONS } from "./staffActions";

// Checked by "pnpm typecheck", and never run. Each @ts-expect-error fails when the line below it starts to compile.

const { ActionButton, ActionLink, Can, RequireAccess, useAccess, useActionMutation } = createAccess(STAFF_ACTIONS);
const send = async (packs: number) => ({ packs });

export function Compiles() {
  const { can } = useAccess();
  const arrive = useActionMutation("delivery.arrive", { pointId: "sen_sok", status: "waiting_goods" }, { mutationFn: send });
  const create = useActionMutation("items.create", {}, { mutationFn: async () => {} });
  const packs: number | undefined = arrive.data?.packs;
  return (
    <>
      {can("items.view") && packs}
      {can("delivery.arrive", { pointId: "sen_sok" }) && packs}
      <ActionButton action="items.create" variant="secondary" onClick={() => create.mutate()}>a</ActionButton>
      <ActionButton action="pickup.scan" pointId="sen_sok">a</ActionButton>
      <ActionButton action="sales.publish" status="draft">a</ActionButton>
      <ActionButton action="delivery.arrive" pointId="sen_sok" status="waiting_goods" loading={arrive.isPending}>a</ActionButton>
      <ActionLink action="sales.create" href="/sales/new">a</ActionLink>
      <Can action="orders.view" status="open" fallback="b">a</Can>
      <RequireAccess action="delivery.view" pointId="sen_sok">a</RequireAccess>
    </>
  );
}

export function DoesNotCompile() {
  const { can } = useAccess();
  // @ts-expect-error unknown action
  can("sales.nope");
  // @ts-expect-error pointId is missing
  useActionMutation("delivery.arrive", { status: "waiting_goods" }, { mutationFn: send });
  // @ts-expect-error unknown action
  useActionMutation("sales.nope", {}, { mutationFn: send });
  // @ts-expect-error nobody may make a payment wait for the connection
  useActionMutation("items.create", {}, { mutationFn: send, networkMode: "online" });
  const waits = { mutationFn: send, networkMode: "online" as const };
  // @ts-expect-error also not with options from somewhere else
  useActionMutation("items.create", {}, waits);
  return (
    <>
      {/* @ts-expect-error pointId and status are missing */}
      <ActionButton action="delivery.arrive">a</ActionButton>
      {/* @ts-expect-error pointId is missing */}
      <ActionButton action="delivery.arrive" status="waiting_goods">a</ActionButton>
      {/* @ts-expect-error status is missing */}
      <ActionButton action="delivery.arrive" pointId="sen_sok">a</ActionButton>
      {/* @ts-expect-error status is missing */}
      <ActionButton action="sales.publish">a</ActionButton>
      {/* @ts-expect-error this action has no point */}
      <ActionButton action="items.create" pointId="sen_sok">a</ActionButton>
      {/* @ts-expect-error unknown action */}
      <ActionButton action="sales.nope">a</ActionButton>
      {/* @ts-expect-error pointId is missing */}
      <ActionLink action="pickup.scan" href="/scan">a</ActionLink>
      {/* @ts-expect-error unknown action */}
      <ActionLink action="sales.nope" href="/sales">a</ActionLink>
      {/* @ts-expect-error pointId is missing */}
      <Can action="delivery.view">a</Can>
      {/* @ts-expect-error pointId is missing */}
      <RequireAccess action="delivery.view">a</RequireAccess>
      {/* @ts-expect-error unknown action */}
      <RequireAccess action="sales.nope">a</RequireAccess>
    </>
  );
}
