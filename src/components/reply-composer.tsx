"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Send } from "lucide-react";

const QUICK = [
  "Ji, Shubham Motors Jaipur se baat ho rahi hai. Kaise madad karein?",
  "Showroom aa jaiye — test ride taiyar hai.",
  "On-road price aur EMI bataate hain, model confirm kijiye.",
];

export function ReplyComposer({
  leadId,
  compact = false,
}: {
  leadId: string;
  compact?: boolean;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const send = async (value = text) => {
    const body = value.trim();
    if (!body) return;
    setSending(true);
    try {
      const response = await fetch(`/api/leads/${leadId}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: body }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || data.result?.error || "Reply failed");
      }
      setText("");
      window.dispatchEvent(new Event("leads-updated"));
      toast.success(
        data.result?.simulated
          ? "Saved locally (WhatsApp sending is off)"
          : "Reply sent",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Reply failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-2 bg-[#f0f2f5] p-3">
      {!compact ? (
        <div className="flex flex-wrap gap-1.5">
          {QUICK.map((item) => (
            <button
              key={item}
              type="button"
              className="rounded-full bg-white px-2.5 py-1 text-left text-xs text-muted-foreground shadow-sm hover:bg-secondary hover:text-foreground"
              onClick={() => setText(item)}
            >
              {item}
            </button>
          ))}
        </div>
      ) : null}
      <div className="flex items-end gap-2">
        <textarea
          rows={compact ? 2 : 2}
          value={text}
          placeholder="Type a message"
          className="min-h-11 flex-1 resize-none rounded-2xl border-0 bg-white px-4 py-2.5 text-sm shadow-sm outline-none ring-0"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
        />
        <button
          type="button"
          aria-label="Send"
          disabled={sending || !text.trim()}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-sm disabled:opacity-40"
          onClick={() => void send()}
        >
          <Send className="size-4" />
        </button>
      </div>
    </div>
  );
}
