// The only file that touches window.Telegram.
// Every call checks the version first and carries on quietly when a method is missing.
import { setHaptics } from "@agri/shared";
import { setBackButton } from "@agri/ui";

interface WebApp {
  platform: string;
  /** Signed by Telegram. Only the server can check it. */
  initData: string;
  /** Not checked by anyone. */
  initDataUnsafe: { start_param?: string; user?: { id: number; photo_url?: string } };
  isVersionAtLeast(version: string): boolean;
  ready(): void;
  expand(): void;
  requestFullscreen?(): void;
  onEvent?(name: "contentSafeAreaChanged" | "fullscreenFailed", handler: () => void): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  disableVerticalSwipes?(): void;
  openLink?(url: string): void;
  requestWriteAccess?(callback: (allowed: boolean) => void): void;
  BackButton?: {
    show(): void;
    hide(): void;
    onClick(handler: () => void): void;
    offClick(handler: () => void): void;
  };
  SettingsButton?: {
    show(): void;
    hide(): void;
    onClick(handler: () => void): void;
    offClick(handler: () => void): void;
  };
  HapticFeedback?: {
    impactOccurred(style: "light"): void;
    notificationOccurred(type: "success"): void;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp };
  }
}

/** Null outside Telegram. The script also loads in a browser, with platform "unknown". */
function webApp(): WebApp | null {
  if (typeof window === "undefined") return null;
  const app = window.Telegram?.WebApp;
  return app && app.platform !== "unknown" ? app : null;
}

/** Runs an action only when this Telegram version supports it. */
function run(version: string, action: (app: WebApp) => void): void {
  const app = webApp();
  if (!app) return;
  try {
    if (app.isVersionAtLeast(version)) action(app);
  } catch {
    // An old or unusual client. The app works without this feature.
  }
}

export const isTelegram = () => webApp() !== null;

/** The buyer's own photo, only to show it on their own screen. Null when there is none, or when they hide it. */
export const getPhotoUrl = (): string | null => webApp()?.initDataUnsafe?.user?.photo_url ?? null;

export function startTelegram(): void {
  run("6.0", (app) => app.expand());
  // Phones only. On a computer it would cover the whole monitor.
  run("8.0", (app) => {
    if (["ios", "android", "android_x"].includes(app.platform)) app.requestFullscreen?.();
  });
  // Telegram covers the app until ready(). Fullscreen changes the height of the header, so
  // wait for that, but never for long.
  run("6.0", (app) => {
    app.onEvent?.("contentSafeAreaChanged", () => app.ready());
    app.onEvent?.("fullscreenFailed", () => app.ready());
    setTimeout(() => app.ready(), 400);
  });
  // Our title moves into Telegram's header. The height is in globals.css.
  if (hasTelegramMenu()) document.documentElement.dataset.telegram = "";
  run("6.9", (app) => app.setHeaderColor?.("#ffffff"));
  run("6.1", (app) => app.setBackgroundColor?.("#f4f5f7"));
  // Scrolling down must not collapse the app.
  run("7.7", (app) => app.disableVerticalSwipes?.());
  run("7.10", (app) => app.setBottomBarColor?.("#ffffff"));
  // Shared components vibrate the phone through haptic().
  setHaptics((kind) => (kind === "success" ? hapticSuccess() : hapticTap()));
  // An open sheet closes with Telegram's back button, before the screen below goes back.
  setBackButton(showBackButton);
}

/** Never changes, unlike a name. Null outside Telegram. Only to keep apart what several buyers save on one phone. */
export const getTelegramId = (): number | null => webApp()?.initDataUnsafe?.user?.id ?? null;

/** What the server needs to know who the buyer is, exactly as Telegram gives it. Null outside Telegram. */
export const getInitData = () => webApp()?.initData ?? null;

/**
 * The sale or order in the link that opened the app. Anyone can change a link, so check it before using it.
 * Telegram gives it in two places: in its data, and in the address.
 */
export const getStartParam = () =>
  webApp()?.initDataUnsafe.start_param ?? new URLSearchParams(window.location.search).get("tgWebAppStartParam");

/** Asks to let the bot message the buyer. True when it cannot be asked. */
export function requestWriteAccess(): Promise<boolean> {
  return new Promise((resolve) => {
    const app = webApp();
    try {
      if (!app?.requestWriteAccess || !app.isVersionAtLeast("6.9")) return resolve(true);
      app.requestWriteAccess(resolve);
    } catch {
      resolve(true);
    }
  });
}

/** Everything that uses Telegram's back button now: a screen, and the sheets on top of it. Only the last one hears it. */
const backs: { onBack: () => void }[] = [];
const pressBack = () => backs.at(-1)?.onBack();

/** Shows Telegram's back button. Returns a function that gives it back to who had it before, or hides it. */
export function showBackButton(onBack: () => void): () => void {
  const back = { onBack };
  backs.push(back);
  if (backs.length === 1) {
    run("6.1", (app) => {
      app.BackButton?.onClick(pressBack);
      app.BackButton?.show();
    });
  }
  return () => {
    backs.splice(backs.indexOf(back), 1);
    if (backs.length > 0) return;
    run("6.1", (app) => {
      app.BackButton?.offClick(pressBack);
      app.BackButton?.hide();
    });
  };
}

/** True when our menu can open from "Settings" in Telegram's own menu. */
export function hasTelegramMenu(): boolean {
  const app = webApp();
  return app?.SettingsButton !== undefined && app.isVersionAtLeast("7.0");
}

/** Adds "Settings" to Telegram's own menu. Returns a function that removes it again. */
export function showTelegramMenu(onOpen: () => void): () => void {
  run("7.0", (app) => {
    app.SettingsButton?.onClick(onOpen);
    app.SettingsButton?.show();
  });
  return () =>
    run("7.0", (app) => {
      app.SettingsButton?.offClick(onOpen);
      app.SettingsButton?.hide();
    });
}

/** Opens another website, outside the mini app. */
export function openLink(url: string): void {
  const app = webApp();
  if (app?.openLink) app.openLink(url);
  else window.open(url, "_blank", "noopener");
}

const hapticTap = () =>
  run("6.1", (app) => app.HapticFeedback?.impactOccurred("light"));
const hapticSuccess = () =>
  run("6.1", (app) => app.HapticFeedback?.notificationOccurred("success"));
