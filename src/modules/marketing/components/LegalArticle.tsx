import type { ReactNode } from "react";
import { Section } from "@/modules/marketing/components/Section/Section";

interface LegalArticleProps {
  children: ReactNode;
}

export function LegalArticle({ children }: LegalArticleProps) {
  return (
    <Section variant="card">
      <article
        lang="en"
        className="mx-auto box-content flex max-w-[68ch] flex-col gap-5 wrap-anywhere p-4 text-left text-pretty text-base/7 text-muted-foreground [&_:is(h1,h2,h3)]:font-heading [&_:is(h1,h2,h3)]:text-balance [&_:is(h1,h2,h3)]:font-semibold [&_:is(h1,h2,h3)]:tracking-tight [&_:is(h1,h2,h3)]:text-foreground [&_a]:text-primary-text [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:text-primary-text-hover [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-ring [&_blockquote]:border-s-2 [&_blockquote]:border-primary/40 [&_blockquote]:ps-4 [&_h1]:text-3xl/tight sm:[&_h1]:text-4xl/tight [&_h2]:mt-5 [&_h2]:text-2xl/tight [&_h3]:mt-3 [&_h3]:text-xl/7 [&_hr]:my-4 [&_li]:ps-1 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:ps-6 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:ps-6">
        {children}
      </article>
    </Section>
  );
}
