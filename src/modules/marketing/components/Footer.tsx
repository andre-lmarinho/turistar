import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { PRIVACY_PATH, TERMS_PATH } from "@/lib/urls/paths";
import { Logo } from "@/ui/components/display";

const EXTERNAL_LINK_CLASS = "underline underline-offset-2 hover:text-primary-text";

const RESOURCE_LINKS = [
  { href: PRIVACY_PATH, labelKey: "privacyPolicy" },
  { href: TERMS_PATH, labelKey: "termsOfUse" },
] as const;

export async function Footer() {
  const t = await getTranslations();
  return (
    <footer className="px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto grid h-full w-full max-w-300 grid-cols-1 gap-8 md:grid-cols-[2fr_2fr]">
        <div>
          <Logo href="/" />
          <p className="mt-5 px-2">{t("footerTagline")}</p>
          <p className="mt-3 px-2">
            {t("madeWith")} <span aria-hidden="true">❤️</span> {t("by")}{" "}
            <a
              href="https://andremarinho.me/"
              className={EXTERNAL_LINK_CLASS}
              target="_blank"
              rel="noopener noreferrer">
              André Marinho
            </a>
          </p>
          <a
            href="https://github.com/andre-lmarinho/turistar"
            className={`mt-2 inline-block px-2 ${EXTERNAL_LINK_CLASS}`}
            target="_blank"
            rel="noopener noreferrer">
            {t("github")}
          </a>
          <a href="mailto:support@turistar.me" className={`mt-2 inline-block px-2 ${EXTERNAL_LINK_CLASS}`}>
            {t("support")}
          </a>
        </div>
        <div className="grid grid-cols-2 gap-6 px-2">
          <nav aria-label={t("resources")} className="flex flex-col gap-2">
            <p className="font-semibold">{t("resources")}</p>
            {RESOURCE_LINKS.map((link) => (
              <Link key={link.href} className="hover:text-primary-text" href={link.href}>
                {t(link.labelKey)}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
