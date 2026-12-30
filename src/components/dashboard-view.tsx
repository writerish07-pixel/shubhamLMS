"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatWhen } from "@/lib/format";
import { displayPhone } from "@/lib/phones";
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
      <Card>
        <CardHeader>
          <CardTitle>Could not load</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{error}</p>
          <Button className="mt-4" onClick={load}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const stats = [
    { label: "Following", value: data.stats.following },
    { label: "Booked", value: data.stats.booked },
    { label: "Purchased", value: data.stats.purchased },
    { label: "Paused", value: data.stats.paused },
  ];

  return (
    <div>
      <PageHeader
        title="Home"
        description="Bring enquiry leads in, follow them on WhatsApp until they visit the showroom or buy, then stop."
        actions={
          <>
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link href="/inbox" />}
            >
              Inbox{data.stats.unread ? ` · ${data.stats.unread}` : ""}
            </Button>
            <Button nativeButton={false} render={<Link href="/import" />}>
              Add leads
            </Button>
          </>
        }
      />

      <Card className="mb-8">
        <CardContent className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">
              {data.stats.liveWhatsApp ? "WhatsApp is on" : "WhatsApp is off"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.stats.liveWhatsApp
                ? `${data.stats.following} leads in auto follow-up. ${data.stats.dueNow} due now.`
                : data.stats.paused > 0
                  ? "No numbers get messages. Turn sending on, then resume a lead or all paused leads."
                  : "No numbers will receive messages until you turn sending on."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {data.stats.liveWhatsApp ? (
              <Button
                variant="outline"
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
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() =>
                    void runSending({ liveWhatsApp: true }, "Live WhatsApp turned on")
                  }
                >
                  Turn sending on
                </Button>
                {data.stats.paused > 0 ? (
                  <Button
                    disabled={busy !== null}
                    onClick={() =>
                      void runSending(
                        { resumeAll: true },
                        "Paused leads queued for follow-up",
                      )
                    }
                  >
                    Resume paused leads
                  </Button>
                ) : null}
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="py-5">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight">
                {stat.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {data.stats.total === 0 ? (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle>No leads yet</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Add a walk-in or upload a CSV of name, mobile, and the Hero model
              they asked about.
            </p>
            <Button nativeButton={false} render={<Link href="/import" />}>
              Import CSV
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Next follow-ups</CardTitle>
            </CardHeader>
            <CardContent>
              {data.dueSoon.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nothing queued. Resume a lead or import new enquiries.
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.dueSoon.map((lead) => (
                    <li
                      key={lead.id}
                      className="flex items-start justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0"
                    >
                      <div>
                        <Link
                          href={`/leads/${lead.id}`}
                          className="text-sm font-medium hover:underline"
                        >
                          {lead.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {lead.model} · {displayPhone(lead.phone)}
                        </p>
                      </div>
                      <div className="text-right">
                        <StatusBadge status={lead.status} />
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatWhen(lead.nextFollowupAt)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Recent messages</CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentMessages.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Message log is empty.
                </p>
              ) : (
                <ul className="space-y-3">
                  {data.recentMessages.slice(0, 7).map((message) => (
                    <li
                      key={message.id}
                      className="border-b border-border pb-3 last:border-0 last:pb-0"
                    >
                      <p className="text-xs text-muted-foreground">
                        {message.direction === "out" ? "Sent" : "Received"} ·{" "}
                        {message.status} · {formatWhen(message.createdAt)}
                      </p>
                      <p className="mt-1 line-clamp-2 text-sm">{message.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
