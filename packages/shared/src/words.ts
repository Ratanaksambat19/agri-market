import commonEn from "../locales/en/common.json";
import dateEn from "../locales/en/date.json";
import errorEn from "../locales/en/error.json";
import pickupResultEn from "../locales/en/pickupResult.json";
import statusEn from "../locales/en/status.json";
import timeEn from "../locales/en/time.json";
import commonKm from "../locales/km/common.json";
import dateKm from "../locales/km/date.json";
import errorKm from "../locales/km/error.json";
import pickupResultKm from "../locales/km/pickupResult.json";
import statusKm from "../locales/km/status.json";
import timeKm from "../locales/km/time.json";

// The words both apps use. Each file is one top-level key.
export const en = {
  common: commonEn,
  date: dateEn,
  error: errorEn,
  pickupResult: pickupResultEn,
  status: statusEn,
  time: timeEn,
};
export type SharedWords = typeof en;
export const km: SharedWords = {
  common: commonKm,
  date: dateKm,
  error: errorKm,
  pickupResult: pickupResultKm,
  status: statusKm,
  time: timeKm,
};
