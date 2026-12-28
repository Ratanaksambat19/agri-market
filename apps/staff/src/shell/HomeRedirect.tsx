"use client";

import { Redirect } from "./Redirect";
import { useTabs } from "./StaffTabs";

/** "/" is the first tab this person can use. */
export function HomeRedirect() {
  return <Redirect to={useTabs()[0].href} />;
}
