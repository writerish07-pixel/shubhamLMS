"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Inbox,
  Kanban,
  LayoutDashboard,
  Settings2,
  Workflow,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/leads", label: "Pipeline", icon: Kanban },
  { href: "/sequence", label: "Automation", icon: Workflow },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bleed =
    pathname.startsWith("/inbox") || pathname === "/leads";
  const [unread, setUnread] = useState(0);
  const [live, setLive] = useState<boolean | null>(null);

  useEffect(() => {
    const load = () => {
      fetch("/api/inbox")
        .then((response) => response.json())
        .then((data: { unread?: number }) => setUnread(data.unread ?? 0))
        .catch(() => undefined);
      fetch("/api/sending")
        .then((response) => response.json())
        .then((data: { liveWhatsApp?: boolean }) =>
          setLive(Boolean(data.liveWhatsApp)),
        )
        .catch(() => undefined);
    };
    load();
    const onUpdate = () => load();
    window.addEventListener("leads-updated", onUpdate);
    const timer = window.setInterval(load, 10000);
    return () => {
      window.removeEventListener("leads-updated", onUpdate);
      window.clearInterval(timer);
    };
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <div className="min-h-screen bg-background lg:flex">
      <aside className="hidden w-[232px] shrink-0 flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <Link href="/" className="flex items-center gap-3 px-5 py-6">
          <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-white">
            S
          </span>
          <span>
            <span className="block text-sm font-semibold tracking-tight">
              Shubham Motors
            </span>
            <span className="mt-0.5 block text-[11px] text-sidebar-foreground/55">
              WhatsApp follow-up
            </span>
          </span>
        </Link>

        <div className="mx-4 mb-4 rounded-2xl bg-sidebar-accent px-3 py-3">
          <p className="text-[11px] uppercase tracking-wide text-sidebar-foreground/50">
            Channel
          </p>
          <p className="mt-1 flex items-center gap-2 text-sm">
            <span
              className={cn(
                "size-2 rounded-full",
                live ? "bg-primary" : "bg-amber-400",
              )}
            />
            {live ? "Live sending" : "Sending paused"}
          </p>
        </div>

        <nav className="flex flex-1 flex-col gap-1 px-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors",
                  active
                    ? "bg-primary text-white"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-white",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.href === "/inbox" && unread > 0 ? (
                  <span
                    className={cn(
                      "ml-auto rounded-full px-1.5 text-[10px] font-semibold",
                      active ? "bg-white/20" : "bg-primary text-white",
                    )}
                  >
                    {unread}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
        <p className="px-5 py-4 text-[11px] text-sidebar-foreground/40">
          Hero Motocorp · Jaipur
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between bg-wa-dark px-4 py-3 text-white lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-primary text-sm font-bold">
              S
            </span>
            <span className="text-sm font-semibold">Shubham</span>
          </Link>
          <span className="flex items-center gap-1.5 text-xs text-white/80">
            <span
              className={cn(
                "size-1.5 rounded-full",
                live ? "bg-primary" : "bg-amber-300",
              )}
            />
            {live ? "Live" : "Paused"}
          </span>
        </header>
        <main
          className={cn(
            "mx-auto w-full flex-1",
            bleed
              ? "max-w-none px-0 py-0"
              : "max-w-6xl px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-8",
          )}
        >
          {children}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card lg:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex flex-col items-center gap-1 py-2.5 text-[10px]",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.href === "/inbox" && unread > 0 ? (
                  <span className="absolute top-1.5 right-[calc(50%-16px)] size-1.5 rounded-full bg-primary" />
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
