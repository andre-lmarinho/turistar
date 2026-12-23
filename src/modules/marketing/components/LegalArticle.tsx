import type { ReactNode } from "react";

import { Plus, surfaceStyles } from "@/ui/components/display";

interface LegalArticleProps {
  children: ReactNode;
}

export function LegalArticle({ children }: LegalArticleProps) {
  return (
    <>
      <div className="mx-3">
        <div className="mx-auto w-full max-w-300 px-1 pt-4 sm:px-3 sm:pt-8">
          <div className={surfaceStyles({ elevation: "raised", className: "overflow-hidden" })}>
            <section className="mx-auto w-full max-w-262 py-4 sm:py-8">
              <article
                lang="en"
                className="mx-auto box-content flex max-w-[68ch] flex-col gap-5 wrap-anywhere p-4 text-left text-pretty text-base/7 text-muted-foreground [&_:is(h1,h2,h3)]:font-heading [&_:is(h1,h2,h3)]:text-balance [&_:is(h1,h2,h3)]:font-semibold [&_:is(h1,h2,h3)]:tracking-tight [&_:is(h1,h2,h3)]:text-foreground [&_a]:text-primary-text [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-primary-text-hover [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-ring [&_blockquote]:border-s-2 [&_blockquote]:border-primary/40 [&_blockquote]:ps-4 [&_h1]:text-3xl/tight sm:[&_h1]:text-4xl/tight [&_h2]:mt-5 [&_h2]:text-2xl/tight [&_h3]:mt-3 [&_h3]:text-xl/7 [&_hr]:my-4 [&_li]:ps-1 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:ps-6 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:ps-6">
                {children}
              </article>
            </section>
          </div>
        </div>
      </div>
      <PlusDivider />
    </>
  );
}

function PlusDivider() {
  return (
    <span className="relative flex h-8 w-full items-center before:absolute before:inset-x-0 before:top-1/2 before:h-px before:-translate-y-1/2 before:bg-border">
      <span className="relative z-10 mx-auto flex w-full max-w-306 items-center justify-between">
        <Plus aria-hidden="true" className="size-6 bg-background text-border" />
        <Plus aria-hidden="true" className="size-6 bg-background text-border" />
      </span>
    </span>
  );
}
