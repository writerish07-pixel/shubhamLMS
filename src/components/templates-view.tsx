"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { HarvestedTemplate } from "@/lib/botspace";
import type { HindiTemplate } from "@/lib/hindi-templates";
import type { SequenceStep } from "@/lib/types";

type Payload = {
  language: string;
  mapped: { inquiry: string; booking: string; purchase: string };
  sequences: { inquiry: SequenceStep[]; booking: SequenceStep[] };
  usedTemplateIds: string[];
  recommended: HindiTemplate[];
  remote: {
    listed: boolean;
    hasListEndpoint: boolean;
    docsUrl?: string;
    publicPaths?: string[];
    error?: string;
    harvested?: HarvestedTemplate[];
    harvestedFromMessages?: number;
  };
};

function copyText(value: string, label: string) {
  navigator.clipboard
    .writeText(value)
    .then(() => toast.success(`${label} copied`))
    .catch(() => toast.error("Could not copy"));
}

export function TemplatesView() {
  const [data, setData] = useState<Payload | null>(null);
  const [syncing, setSyncing] = useState(false);

  const load = () => {
    fetch("/api/templates")
      .then((response) => response.json())
      .then(setData)
      .catch(() => toast.error("Could not load templates"));
  };

  useEffect(() => {
    load();
  }, []);

  const apply = async () => {
    setSyncing(true);
    try {
      const response = await fetch("/api/templates", { method: "POST" });
      if (!response.ok) throw new Error("Sync failed");
      toast.success("Templates linked to follow-up");
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sync failed");
    } finally {
      setSyncing(false);
    }
  };

  if (!data) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const harvested = data.remote.harvested ?? [];
  const hindiIds = new Set(data.recommended.map((row) => row.templateId));

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">WhatsApp templates</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Use UTILITY templates for auto follow-up. Marketing templates are
            often not delivered.
          </p>
        </div>
        <Button onClick={apply} disabled={syncing}>
          {syncing ? "Syncing…" : "Sync to follow-up"}
        </Button>
      </div>

      <div className="space-y-4">
        <div className="rounded-3xl bg-card p-5 text-sm text-muted-foreground shadow-sm">
            <p>
              Enquiry <code>{data.mapped.inquiry}</code> · Booking{" "}
              <code>{data.mapped.booking}</code> · Purchase{" "}
              <code>{data.mapped.purchase}</code>
            </p>
            {data.remote.error ? <p>{data.remote.error}</p> : null}
            {harvested.length > 0 ? (
              <div className="space-y-2">
                {harvested.map((row) => (
                  <div
                    key={`${row.templateId}-${row.language ?? "na"}`}
                    className="rounded-2xl bg-muted/40 px-3 py-2"
                  >
                    <code className="text-foreground">{row.templateId}</code>
                    {row.language ? ` · ${row.language}` : ""}
                    {hindiIds.has(row.templateId) ? " · catalog match" : ""}
                  </div>
                ))}
              </div>
            ) : null}
        </div>

        {data.recommended.map((row) => (
          <div key={row.stepId} className="rounded-3xl bg-card p-5 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-medium">{row.nameHi}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  <code>{row.templateId}</code> · {row.category}
                </p>
              </div>
              <div className="flex gap-2">
                {row.templateId === "shubham_lead_followup_hi" ? (
                  <Badge>Create this first</Badge>
                ) : null}
                {row.buttonLabel ? (
                  <Badge variant="secondary">{row.buttonLabel}</Badge>
                ) : (
                  <Badge variant="secondary">No button</Badge>
                )}
              </div>
            </div>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <div>
                <p className="mb-1 text-xs text-muted-foreground">Desk / session</p>
                <pre className="whitespace-pre-wrap rounded-lg bg-muted/50 p-3 text-xs">
                  {row.sessionBody}
                </pre>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">Meta body</p>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => copyText(row.metaBody, "Meta body")}
                  >
                    <Copy className="size-3" />
                    Copy
                  </Button>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-xs">
                  {row.metaBody}
                </pre>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
