import { ScreenTransition, Skeleton } from "@agri/ui";

/** Shown before the app knows who is signed in. Uses no browser data. */
export function ScreenSkeleton() {
  return (
    <ScreenTransition>
      <div className="mx-auto flex h-dvh max-w-[430px] flex-col bg-page">
        <div className="box-content h-(--header) shrink-0 border-b border-line bg-white" />
        <div className="p-4">
          <Skeleton />
        </div>
      </div>
    </ScreenTransition>
  );
}
