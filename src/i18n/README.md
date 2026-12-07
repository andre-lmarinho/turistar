# Internationalization

The UI uses `next-intl` and supports `en` and `pt-BR`. A change of language does not change the URL.

## How it works

1. [request.ts](request.ts) selects a valid `turistar_locale` cookie first. If there is no valid cookie, it uses an `Accept-Language` match or defaults to `en`.
2. The [root layout](../app/layout.tsx) sets `html lang`. It passes the active catalog to `NextIntlClientProvider`.
3. [LanguageSelect](../modules/auth/components/LanguageSelect.tsx) calls [setLocale](actions.ts), which validates the locale and writes a cookie lasting one year.

The cookie belongs to the browser, even in the shared demo. Tabs in the same browser profile share the preference.

## Adding translations

- Add matching keys to [en.json](locales/en.json) and [pt-BR.json](locales/pt-BR.json). [types.d.ts](types.d.ts) uses the English catalog to type message keys.
- Use `useTranslations()` in client components and `getTranslations()` in server components.
- Keep complete sentences in messages. Use parameters and plurals instead of concatenating translated fragments.
- For a new locale, update `config.ts`, the catalog loaders in `request.ts`, the selector, and the catalog tests.

Language does not set a trip's currency or time zone. The [budget amounts](../modules/planner/views/BudgetView/components/AmountDisplay.tsx) use locale-specific number formats and a fixed `$` symbol. The legal pages use English only.

## Verification

[config.test.ts](config.test.ts) covers locale selection, matching catalog keys, and nonempty translations.
[actions.test.ts](actions.test.ts) covers cookie updates. The [browser suite](../../tests/e2e/i18n.spec.ts) covers language changes.

See [contribution checks](../../CONTRIBUTING.md#checks) for test commands and the [architecture overview](../../docs/ARCHITECTURE.md) for application context.
