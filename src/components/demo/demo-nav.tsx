"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Blocks, Inbox, LayoutGrid, Send, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The demo's navigation (#169). The same look as the app's `WorkspaceNav`, but
 * flattened: the demo has one workspace and puts the screens worth seeing one
 * click away instead of behind the endpoint list.
 */
const DEMO_NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/demo", label: "Overview", icon: LayoutGrid },
  { href: "/demo/submissions", label: "Submissions", icon: Inbox },
  { href: "/demo/builder", label: "Form builder", icon: Blocks },
  { href: "/demo/destinations", label: "Destinations", icon: Send },
  { href: "/demo/analytics", label: "Analytics", icon: BarChart3 },
];

function isActive(pathname: string, href: string) {
  return href === "/demo" ? pathname === href : pathname.startsWith(href);
}

export function DemoNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Demo workspace">
      {/* Phones: one scrolling row of tabs, the way the marketing header does it. */}
      <ul className="-mx-1 flex gap-1 overflow-x-auto pb-1 lg:hidden">
        {DEMO_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "workspace-link inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm whitespace-nowrap motion-safe:transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "border-border-control bg-muted font-medium text-foreground"
                    : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Desktop: the app's sidebar list. */}
      <ul className="hidden space-y-0.5 lg:block">
        {DEMO_NAV.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "workspace-link relative flex items-center gap-3 rounded-md px-2.5 py-2 text-sm motion-safe:transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                  active
                    ? "bg-muted font-medium text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-foreground"
                  />
                ) : null}
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
