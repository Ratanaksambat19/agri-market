import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "@agri/ui";

// For screens that are not built yet. The last STAFF task removes this file.

/** Says which task builds this screen. */
export function StubNote({ task, children }: { task: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted">{task}</p>
      {children}
    </div>
  );
}

/** Ways to the next screens. Leave out href for something this person may see but not open. */
export function StubLinks({ links }: { links: { href?: string; label: string }[] }) {
  return links.map(({ href, label }) =>
    href === undefined ? (
      <Card key={label}>{label}</Card>
    ) : (
      <Link key={label} href={href}>
        <Card>{label}</Card>
      </Link>
    ),
  );
}
