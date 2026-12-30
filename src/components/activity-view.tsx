"use client";

import { useCallback, useEffect, useState } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { formatWhen } from "@/lib/format";
import type { MessageLog } from "@/lib/types";

export function ActivityView() {
  const [messages, setMessages] = useState<MessageLog[]>([]);

  const load = useCallback(() => {
    fetch("/api/messages")
      .then((response) => response.json())
      .then((data: { messages: MessageLog[] }) => setMessages(data.messages ?? []));
  }, []);

  useEffect(() => {
    load();
    const onUpdate = () => load();
    window.addEventListener("leads-updated", onUpdate);
    return () => window.removeEventListener("leads-updated", onUpdate);
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Activity"
        description="Every auto WhatsApp, booked tap, and purchase tap."
      />
      <Card>
        <CardContent className="py-5">
          {messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages yet.</p>
          ) : (
            <ol className="space-y-4">
              {messages.map((message) => (
                <li
                  key={message.id}
                  className="border-b border-border pb-4 last:border-0 last:pb-0"
                >
                  <p className="text-xs text-muted-foreground">
                    {message.direction === "out" ? "Outbound" : "Inbound"} ·{" "}
                    {message.kind} · {message.status} · {formatWhen(message.createdAt)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{message.body}</p>
                  {message.error ? (
                    <p className="mt-1 text-xs text-destructive">{message.error}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
