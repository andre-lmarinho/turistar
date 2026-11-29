import { createFormatter, createTranslator } from "next-intl";

import messages from "../src/i18n/locales/en.json";

/**
 * Browser stand-in for `next-intl/server`.
 * Server components call these helpers, so stories need a request-free version.
 */
export async function getTranslations() {
  return createTranslator({ locale: "en", messages });
}

export async function getFormatter() {
  return createFormatter({ locale: "en", timeZone: "UTC" });
}
