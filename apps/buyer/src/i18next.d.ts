import "i18next";
import type en from "@/locales/en.json";

// Makes TypeScript reject keys that do not exist.
declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
