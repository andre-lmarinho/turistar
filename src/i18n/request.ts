import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { localeCookie, resolveLocale } from "./config";

export default getRequestConfig(async () => {
  const store = await cookies();
  const locale = resolveLocale(store.get(localeCookie)?.value, (await headers()).get("accept-language"));
  return { locale, messages: (await import(`./locales/${locale}.json`)).default };
});
