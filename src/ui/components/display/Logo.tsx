import Link from "next/link";

export function Logo({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="text-foreground inline-flex items-center gap-2 justify-self-start rounded-md px-2 pb-2 text-lg font-semibold tracking-tight md:text-xl">
      <span className="after:bg-primary/70 relative inline-flex items-center after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-full after:rounded-full">
        Turistar
      </span>
    </Link>
  );
}
