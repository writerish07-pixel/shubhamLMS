"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MessageCircle, Search } from "lucide-react";
import { LeadActions } from "@/components/lead-actions";
import { ReplyComposer } from "@/components/reply-composer";
import { StatusBadge } from "@/components/status-badge";
import { formatWhen } from "@/lib/format";
import { displayPhone } from "@/lib/phones";
import { cn } from "@/lib/utils";
import type { Lead, MessageLog } from "@/lib/types";

type Thread = {
  lead: Lead;
  lastMessage: MessageLog | null;
};

export function InboxView({ leadId }: { leadId?: string }) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<MessageLog[]>([]);
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadList = useCallback(() => {
    fetch("/api/inbox")
      .then((response) => response.json())
      .then((data: { threads: Thread[] }) => setThreads(data.threads ?? []))
      .finally(() => setLoading(false));
  }, []);

  const loadChat = useCallback(() => {
    if (!leadId) return;
    fetch(`/api/leads/${leadId}`)
      .then((response) => response.json())
      .then((data: { lead: Lead; messages: MessageLog[] }) => {
        setLead(data.lead);
        setMessages([...(data.messages ?? [])].reverse());
      });
    fetch(`/api/leads/${leadId}/read`, { method: "POST" }).catch(() => undefined);
  }, [leadId]);

  useEffect(() => {
    loadList();
    loadChat();
    const onUpdate = () => {
      loadList();
      loadChat();
    };
    window.addEventListener("leads-updated", onUpdate);
    const timer = window.setInterval(onUpdate, 5000);
    return () => {
      window.removeEventListener("leads-updated", onUpdate);
      window.clearInterval(timer);
    };
  }, [loadChat, loadList]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, leadId]);

  const selected = useMemo(
    () => threads.find((thread) => thread.lead.id === leadId)?.lead ?? lead,
    [lead, leadId, threads],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return threads;
    return threads.filter(
      (thread) =>
        thread.lead.name.toLowerCase().includes(needle) ||
        thread.lead.phone.includes(needle) ||
        thread.lead.model.toLowerCase().includes(needle),
    );
  }, [query, threads]);

  return (
    <div className="flex h-[calc(100dvh-3.25rem)] min-h-[32rem] overflow-hidden bg-card lg:h-dvh">
      <aside
        className={cn(
          "w-full flex-col border-r border-border bg-[#ffffff] lg:flex lg:w-[22rem]",
          leadId ? "hidden" : "flex",
        )}
      >
        <div className="bg-wa-dark px-4 py-4 text-white">
          <h1 className="text-base font-semibold">Inbox</h1>
          <p className="mt-0.5 text-xs text-white/70">
            Reply here — it sends on the showroom WhatsApp
          </p>
        </div>
        <div className="border-b border-border px-3 py-2">
          <label className="flex items-center gap-2 rounded-full bg-muted px-3 py-2 text-sm">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search chats"
              className="w-full bg-transparent text-sm outline-none"
            />
          </label>
        </div>
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <p className="p-4 text-sm text-muted-foreground">Loading chats…</p>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              No chats yet. Add a lead from Pipeline, or wait for a customer
              message.
            </div>
          ) : (
            <ul>
              {filtered.map((thread) => {
                const active = thread.lead.id === leadId;
                return (
                  <li key={thread.lead.id}>
                    <Link
                      href={`/inbox/${thread.lead.id}`}
                      className={cn(
                        "flex items-start gap-3 px-4 py-3",
                        active ? "bg-[#f0f2f5]" : "hover:bg-[#f5f6f6]",
                      )}
                    >
                      <span className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
                        {thread.lead.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold">
                            {thread.lead.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatWhen(
                              thread.lastMessage?.createdAt ?? thread.lead.updatedAt,
                            )}
                          </span>
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-2">
                          <span className="block truncate text-xs text-muted-foreground">
                            {thread.lastMessage?.body ||
                              displayPhone(thread.lead.phone)}
                          </span>
                          {thread.lead.unreadCount > 0 ? (
                            <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-white">
                              {thread.lead.unreadCount}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      <section
        className={cn(
          "min-w-0 flex-1 flex-col",
          leadId ? "flex" : "hidden lg:flex",
        )}
      >
        {!selected ? (
          <div className="wa-chat-bg flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-muted-foreground">
            <span className="flex size-16 items-center justify-center rounded-full bg-wa-dark text-white">
              <MessageCircle className="size-7" />
            </span>
            <p className="text-sm font-medium text-foreground">
              Select a chat to follow up
            </p>
            <p className="max-w-xs text-xs">
              Auto messages, booked, and purchased all stay on this thread.
            </p>
          </div>
        ) : (
          <>
            <header className="flex items-start justify-between gap-3 bg-wa-dark px-4 py-3 text-white">
              <div className="min-w-0">
                <Link href="/inbox" className="text-xs text-white/70 lg:hidden">
                  ← Inbox
                </Link>
                <p className="truncate text-sm font-semibold">{selected.name}</p>
                <p className="truncate text-xs text-white/70">
                  {displayPhone(selected.phone)} · {selected.model}
                </p>
              </div>
              <StatusBadge status={selected.status} />
            </header>
            <div className="flex items-center justify-end border-b border-border bg-card px-4 py-2">
              <LeadActions lead={selected} compact />
            </div>
            <div className="wa-chat-bg flex-1 space-y-2 overflow-y-auto px-4 py-4">
              {messages.length === 0 ? (
                <p className="text-center text-sm text-muted-foreground">
                  No messages yet. Send the first reply below.
                </p>
              ) : (
                messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      "max-w-[85%] rounded-lg px-3 py-2 text-sm shadow-sm",
                      message.direction === "out"
                        ? "ml-auto rounded-tr-sm bg-bubble text-foreground"
                        : "rounded-tl-sm bg-white text-foreground",
                    )}
                  >
                    <p className="whitespace-pre-wrap">{message.body}</p>
                    <p className="mt-1 text-right text-[10px] text-muted-foreground">
                      {formatWhen(message.createdAt)}
                      {message.status === "failed" ? " · failed" : ""}
                      {message.status === "simulated" ? " · local" : ""}
                    </p>
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>
            <ReplyComposer leadId={selected.id} />
          </>
        )}
      </section>
    </div>
  );
}
