import Link from "next/link";
import { cn } from "@/lib/utils";

type TextLinkProps = {
  href: string;
  children: React.ReactNode;
  className?: string;
  /** Opens in a new tab and appends an ↗. Use for anything off this domain. */
  external?: boolean;
  /** Pass `false` for a link that redirects to another host, like `/signup`. */
  prefetch?: false;
};

const base =
  "rounded-sm underline underline-offset-4 decoration-border-control hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function TextLink({ href, children, className, external, prefetch }: TextLinkProps) {
  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn(base, className)}
      >
        {children}
        <span aria-hidden="true"> ↗</span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }

  return (
    <Link href={href} prefetch={prefetch} className={cn(base, className)}>
      {children}
    </Link>
  );
}
