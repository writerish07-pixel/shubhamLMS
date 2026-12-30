"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LeadActions } from "@/components/lead-actions";
import { LeadScheduleCard } from "@/components/lead-schedule-card";
import { ReplyComposer } from "@/components/reply-composer";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { formatWhen } from "@/lib/format";
import { displayPhone } from "@/lib/phones";
import { cn } from "@/lib/utils";
import type { Lead, MessageLog } from "@/lib/types";

export function LeadDetailView({ id }: { id: string }) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [messages, setMessages] = useState<MessageLog[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch(`/api/leads/${id}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Lead not found");
        setLead(data.lead);
        setMessages(data.messages ?? []);
        setError(null);
      })
      .catch((err: Error) => setError(err.message));
  }, [id]);

  useEffect(() => {
    load();
    const onUpdate = () => load();
    window.addEventListener("leads-updated", onUpdate);
    return () => window.removeEventListener("leads-updated", onUpdate);
  }, [load]);

  if (error) {
    return (
      <div className="rounded-3xl bg-card p-6 shadow-sm">
        <p className="font-medium">{error}</p>
        <Button
          className="mt-4"
          variant="outline"
          nativeButton={false}
          render={<Link href="/leads" />}
        >
          Back to pipeline
        </Button>
      </div>
    );
  }

  if (!lead) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  return (
    <div className="space-y-4">
      <Button variant="ghost" nativeButton={false} render={<Link href="/leads" />}>
        ← Pipeline
      </Button>
      <div className="rounded-3xl bg-wa-dark p-5 text-white shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary text-lg font-bold">
              {lead.name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight">{lead.name}</h1>
                <StatusBadge status={lead.status} />
              </div>
              <p className="mt-1 text-sm text-white/70">
                {displayPhone(lead.phone)} · {lead.model}
              </p>
              {lead.status === "purchased" ? (
                <p className="mt-2 text-sm text-white/70">
                  Sold. Auto follow-up has stopped.
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <div className="rounded-3xl bg-card p-4 shadow-sm">
        <LeadActions lead={lead} />
      </div>

      <div className="overflow-hidden rounded-3xl bg-card shadow-sm">
        <ReplyComposer leadId={lead.id} compact />
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Meta label="Next message" value={formatWhen(lead.nextFollowupAt)} />
        <Meta label="Booked" value={formatWhen(lead.bookedAt)} />
        <Meta label="Sold" value={formatWhen(lead.purchasedAt)} />
        <Meta label="Festive sent" value={formatWhen(lead.festiveOfferSentAt)} />
      </div>

      <LeadScheduleCard key={`${lead.id}-${lead.nextFollowupAt}`} lead={lead} />

      {lead.lastError ? (
        <div className="rounded-3xl bg-card p-5 text-sm text-destructive shadow-sm">
          <p className="font-medium">Last send error</p>
          <p className="mt-1">{lead.lastError}</p>
        </div>
      ) : null}

      <div className="rounded-3xl bg-card p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Conversation</h2>
          <Link href={`/inbox/${lead.id}`} className="text-xs font-medium text-primary">
            Open in Inbox
          </Link>
        </div>
        {messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">No messages yet.</p>
        ) : (
          <ol className="space-y-3">
            {[...messages].reverse().map((message) => (
              <li
                key={message.id}
                className={cn(
                  "max-w-[90%] rounded-2xl px-3 py-2 text-sm",
                  message.direction === "out"
                    ? "ml-auto bg-bubble"
                    : "bg-muted",
                )}
              >
                <p className="text-[11px] text-muted-foreground">
                  {message.direction === "out" ? "Sent" : "Received"} ·{" "}
                  {message.status} · {formatWhen(message.createdAt)}
                </p>
                <p className="mt-1 whitespace-pre-wrap">{message.body}</p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-card p-4 shadow-sm">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
