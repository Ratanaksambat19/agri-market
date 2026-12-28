"use client";

import Link from "next/link";
import { Card, ScreenLayout } from "@agri/ui";
import { gallery } from "@agri/ui/gallery";

/** Every shared component. Not in a production build, see pageExtensions in next.config.ts. */
export default function Page() {
  return (
    <ScreenLayout title="@agri/ui">
      <div className="flex flex-col gap-2">
        {gallery.map(({ name }) => (
          <Link key={name} href={`/dev/ui/${name}`}>
            <Card>{name}</Card>
          </Link>
        ))}
      </div>
    </ScreenLayout>
  );
}
