"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatWhen } from "@/lib/format";
import {
  fromIstDatetimeLocal,
  toIstDatetimeLocal,
  tomorrowIst,
} from "@/lib/schedule";
import type { Lead } from "@/lib/types";

export function LeadScheduleCard({ lead }: { lead: Lead }) {
  const [value, setValue] = useState(toIstDatetimeLocal(lead.nextFollowupAt));
  const [saving, setSaving] = useState(false);

  const save = async (iso: string) => {
    setSaving(true);
    try {
      const response = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextFollowupAt: iso }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save time");
      window.dispatchEvent(new Event("leads-updated"));
      toast.success("Next follow-up time saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save time");
    } finally {
      setSaving(false);
    }
  };

  if (lead.status === "purchased") {
    return (
      <div className="rounded-3xl bg-card p-5 text-sm text-muted-foreground shadow-sm">
        Sold — auto follow-up is off.
      </div>
    );
  }

  return (
    <div className="rounded-3xl bg-card p-5 shadow-sm">
      <h2 className="text-sm font-semibold">Next message</h2>
      <div className="mt-3 space-y-3">
        <p className="text-sm text-muted-foreground">
          Scheduled: {formatWhen(lead.nextFollowupAt)} · IST
        </p>
        <div className="grid gap-1.5">
          <Label htmlFor="nextAt">Date and time</Label>
          <Input
            id="nextAt"
            type="datetime-local"
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={saving || !value}
            onClick={() => {
              const iso = fromIstDatetimeLocal(value);
              if (iso) void save(iso);
            }}
          >
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() =>
              void save(new Date(Date.now() + 60 * 60 * 1000).toISOString())
            }
          >
            In 1 hour
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={() => void save(tomorrowIst(11, 0).toISOString())}
          >
            Tomorrow 11:00
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={saving}
            onClick={() => void save(new Date().toISOString())}
          >
            Send now
          </Button>
        </div>
      </div>
    </div>
  );
}
