"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  MessageCircle,
  ShoppingBag,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatWhen } from "@/lib/format";
import { displayPhone } from "@/lib/phones";
import { cn } from "@/lib/utils";
import type { Lead, MessageLog } from "@/lib/types";

type DashboardData = {
  stats: {
    total: number;
    following: number;
    booked: number;
    purchased: number;
    paused: number;
    failed: number;
    dueNow: number;
    liveWhatsApp: boolean;
    unread: number;
  };
  dueSoon: Lead[];
  recentLeads: Lead[];
  recentMessages: MessageLog[];
  settings: {
    businessName: string;
    city: string;
    channelPhone: string;
    liveWhatsApp: boolean;
  };
};

export function DashboardView() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/dashboard")
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load dashboard");
        setData(await response.json());
        setError(null);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    load();
    const onUpdate = () => load();
    window.addEventListener("leads-updated", onUpdate);
    const timer = window.setInterval(load, 20000);
    return () => {
      window.removeEventListener("leads-updated", onUpdate);
      window.clearInterval(timer);
    };
  }, [load]);

  const runSending = async (body: Record<string, unknown>, success: string) => {
    setBusy(success);
    try {
      const response = await fetch("/api/sending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not update sending");
      toast.success(success);
      window.dispatchEvent(new Event("leads-updated"));
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update sending");
    } finally {
      setBusy(null);
    }
  };

  if (error) {
    return (
      <div className="rounded-3xl bg-card p-6 shadow-sm">
        <p className="font-medium">Could not load</p>
        <p className="mt-1 text-sm text-muted-foreground">{error}</p>
        <Button className="mt-4" onClick={load}>
          Retry
        </Button>
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const maxFunnel = Math.max(data.stats.total, 1);
  const funnel = [
    { label: "Enquiries", value: data.stats.total, color: "bg-[#8696a0]" },
    { label: "Follow-up", value: data.stats.following, color: "bg-primary" },
    { label: "Booked visit", value: data.stats.booked, color: "bg-[#53bdeb]" },
    { label: "Sold", value: data.stats.purchased, color: "bg-[#075e54]" },
  ];

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-wa-dark p-6 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-white/60">
              {data.settings.city} showroom
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              WhatsApp follow-up
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/75">
              Import enquiries, auto-message until they visit, mark booked, then
              stop when they buy.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data.stats.liveWhatsApp ? (
              <Button
                variant="secondary"
                disabled={busy !== null}
                onClick={() =>
                  void runSending({ halt: true }, "All WhatsApp follow-ups stopped")
                }
              >
                {busy ? "Stopping…" : "Stop all sending"}
              </Button>
            ) : (
              <>
                <Button
                  disabled={busy !== null}
                  onClick={() =>
                    void runSending({ liveWhatsApp: true }, "Live WhatsApp turned on")
                  }
                >
                  Go live
                </Button>
                {data.stats.paused > 0 ? (
                  <Button
                    variant="secondary"
                    disabled={busy !== null}
                    onClick={() =>
                      void runSending(
                        { resumeAll: true },
                        "Paused leads queued for follow-up",
                      )
                    }
                  >
                    Resume paused
                  </Button>
                ) : null}
              </>
            )}
            <Button
              variant="secondary"
              nativeButton={false}
              render={<Link href="/leads" />}
            >
              Open pipeline
            </Button>
          </div>
        </div>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs">
          <span
            className={cn(
              "size-2 rounded-full",
              data.stats.liveWhatsApp ? "bg-primary" : "bg-amber-300",
            )}
          />
          {data.stats.liveWhatsApp
            ? `${data.stats.following} in auto follow-up · ${data.stats.dueNow} due now`
            : "Sending is off. No customer numbers get messages."}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Open chats", value: data.stats.unread, icon: MessageCircle },
          { label: "Due now", value: data.stats.dueNow, icon: CalendarClock },
          { label: "In pipeline", value: data.stats.total - data.stats.purchased, icon: Users },
          { label: "Sold", value: data.stats.purchased, icon: ShoppingBag },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-3xl bg-card p-4 shadow-sm">
              <Icon className="size-4 text-primary" />
              <p className="mt-3 text-2xl font-semibold tracking-tight">
                {item.value}
              </p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-3xl bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold">Sales funnel</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Enquiry → follow-up → showroom visit → purchase
        </p>
        <div className="mt-5 space-y-3">
          {funnel.map((row) => (
            <div key={row.label} className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-3">
              <p className="text-xs text-muted-foreground">{row.label}</p>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full", row.color)}
                  style={{
                    width:
                      row.value === 0
                        ? "0%"
                        : `${Math.max(8, (row.value / maxFunnel) * 100)}%`,
                  }}
                />
              </div>
              <p className="text-right text-sm font-medium">{row.value}</p>
            </div>
          ))}
        </div>
      </div>

      {data.stats.total === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-card p-8 text-center shadow-sm">
          <p className="font-medium">No leads in the pipeline</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add a walk-in or upload a CSV of name, mobile, and model.
          </p>
          <Button className="mt-4" nativeButton={false} render={<Link href="/leads" />}>
            Add leads
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Next follow-ups</h2>
              <Link href="/leads" className="text-xs font-medium text-primary">
                Pipeline
              </Link>
            </div>
            {data.dueSoon.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nothing queued. Resume a paused lead to start.
              </p>
            ) : (
              <ul className="space-y-3">
                {data.dueSoon.map((lead) => (
                  <li key={lead.id} className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-primary">
                        {lead.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <Link
                          href={`/inbox/${lead.id}`}
                          className="truncate text-sm font-medium hover:underline"
                        >
                          {lead.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {lead.model} · {displayPhone(lead.phone)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <StatusBadge status={lead.status} />
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {formatWhen(lead.nextFollowupAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="rounded-3xl bg-card p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Recent WhatsApp</h2>
              <Link href="/inbox" className="text-xs font-medium text-primary">
                Inbox
              </Link>
            </div>
            {data.recentMessages.length === 0 ? (
              <p className="text-sm text-muted-foreground">No messages yet.</p>
            ) : (
              <ul className="space-y-3">
                {data.recentMessages.slice(0, 7).map((message) => (
                  <li key={message.id}>
                    <p className="text-[11px] text-muted-foreground">
                      {message.direction === "out" ? "Sent" : "Received"} ·{" "}
                      {message.status} · {formatWhen(message.createdAt)}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-sm">{message.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
