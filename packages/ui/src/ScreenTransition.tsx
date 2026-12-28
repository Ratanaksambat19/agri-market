import { ViewTransition, type ReactNode } from "react";

/** Navigation options for links and router calls. Without one, the new screen slides in from the right. */
export const GO_BACK = { transitionTypes: ["nav-back"] };
/** For redirects the person did not ask for. */
export const NO_SLIDE = { transitionTypes: ["nav-none"] };

/** Slides whole screens like a phone app. The animations are in styles/base.css. */
export function ScreenTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-back": "pop-in", "nav-none": "none", default: "push-in" }}
      exit={{ "nav-back": "pop-out", "nav-none": "none", default: "push-out" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
