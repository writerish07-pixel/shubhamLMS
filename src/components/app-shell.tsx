"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Inbox,
  LayoutDashboard,
  MessageSquare,
  Settings2,
  Users,
} from "lucide-react";
import { SendingBanner } from "@/components/sending-banner";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/inbox", label: "Inbox", icon: Inbox },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/sequence", label: "Follow-up", icon: MessageSquare },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const inbox = pathname.startsWith("/inbox");
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const load = () => {
      fetch("/api/inbox")
        .then((response) => response.json())
        .then((data: { unread?: number }) => setUnread(data.unread ?? 0))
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
      <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <Link href="/" className="px-5 py-6">
          <span className="block text-sm font-semibold tracking-tight">
            Shubham Motors
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            Jaipur
          </span>
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5 px-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.href === "/inbox" && unread > 0 ? (
                  <span
                    className={cn(
                      "ml-auto rounded-full px-1.5 text-[10px] font-medium",
                      active ? "bg-background/20" : "bg-foreground text-background",
                    )}
                  >
                    {unread}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Link href="/" className="text-sm font-semibold tracking-tight">
              Shubham Motors
            </Link>
            {unread > 0 ? (
              <Link href="/inbox" className="text-xs text-muted-foreground">
                {unread} unread
              </Link>
            ) : null}
          </div>
          <SendingBanner />
        </header>
        <div className="hidden lg:block">
          <SendingBanner />
        </div>
        <main
          className={cn(
            "mx-auto w-full flex-1",
            inbox
              ? "max-w-none px-0 py-0 lg:p-4"
              : "max-w-5xl px-4 py-8 pb-24 sm:px-6 lg:px-10 lg:pb-10",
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
                  "relative flex flex-col items-center gap-1 py-2.5 text-[11px]",
                  active ? "text-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className="size-4" />
                {item.label}
                {item.href === "/inbox" && unread > 0 ? (
                  <span className="absolute top-1.5 right-[calc(50%-18px)] size-1.5 rounded-full bg-foreground" />
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
