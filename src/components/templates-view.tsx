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
  mapped: { inquiry: string; booking: string; purchase: string; festive: string };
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

function botspaceStatus(row?: HarvestedTemplate) {
  if (row?.body) return "On BotSpace";
  if (row?.failedReason) return "Not found";
  return "Not synced";
}

function roleLabel(row: HindiTemplate) {
  if (row.role === "inquiry") return "First follow-up";
  if (row.role === "booking") return "Booking";
  if (row.role === "purchase") return "Purchase";
  return row.category === "MARKETING" ? "Festive marketing" : "Festive offer";
}

function variableHint(row: HindiTemplate) {
  if (row.variableCount <= 0) return "No variables — body is fixed";
  if (row.variableCount >= 3) {
    return "{{1}} name, {{2}} model, {{3}} cash bonus / HDFC offer";
  }
  return "{{1}} name, {{2}} model";
}

function copyText(value: string, label: string) {
  navigator.clipboard
    .writeText(value)
    .then(() => toast.success(`${label} copied`))
    .catch(() => toast.error("Could not copy"));
}

type FestivePreview = {
  active: boolean;
  templateId: string;
  eligibleCount: number;
  alreadySent: number;
  purchased: number;
  hdfcOffer: string;
  modelOffers: { model: string; cashBonus: number | null; offer: string }[];
};

export function TemplatesView() {
  const [data, setData] = useState<Payload | null>(null);
  const [festive, setFestive] = useState<FestivePreview | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [blasting, setBlasting] = useState(false);

  const load = () => {
    fetch("/api/templates")
      .then((response) => response.json())
      .then(setData)
      .catch(() => toast.error("Could not load templates"));
    fetch("/api/leads/festive-offer")
      .then((response) => response.json())
      .then(setFestive)
      .catch(() => undefined);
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
            often not delivered. Festive is a one-shot blast.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={blasting || !festive?.eligibleCount}
            onClick={async () => {
              setBlasting(true);
              try {
                const response = await fetch("/api/leads/festive-offer", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ limit: 25 }),
                });
                const payload = await response.json();
                if (!response.ok) throw new Error(payload.error || "Send failed");
                toast.success(
                  `Festive sent: ${payload.sent} · failed: ${payload.failed} · left: ${payload.remaining}`,
                );
                load();
              } catch (error) {
                toast.error(
                  error instanceof Error ? error.message : "Festive send failed",
                );
              } finally {
                setBlasting(false);
              }
            }}
          >
            {blasting
              ? "Sending…"
              : `Send festive (${festive?.eligibleCount ?? 0})`}
          </Button>
          <Button onClick={apply} disabled={syncing}>
            {syncing ? "Syncing…" : "Sync to follow-up"}
          </Button>
        </div>
      </div>

      <div className="rounded-3xl bg-card p-5 text-sm text-muted-foreground shadow-sm">
        <p>
          Enquiry <code>{data.mapped.inquiry}</code> · Booking{" "}
          <code>{data.mapped.booking}</code> · Purchase{" "}
          <code>{data.mapped.purchase}</code> · Festive{" "}
          <code>{data.mapped.festive}</code>
        </p>
        {data.remote.error ? <p className="mt-2">{data.remote.error}</p> : null}
        {harvested.length > 0 ? (
          <div className="mt-3 space-y-2">
            {harvested.map((row) => (
              <div
                key={`${row.templateId}-${row.language ?? "na"}`}
                className="rounded-2xl bg-muted/40 px-3 py-2"
              >
                <code className="text-foreground">{row.templateId}</code>
                {row.language ? ` · ${row.language}` : ""}
                {hindiIds.has(row.templateId) ? " · catalog match" : ""}
                {" · "}
                {botspaceStatus(row)}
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
                <code>{row.templateId}</code> · {row.category} · {roleLabel(row)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {row.buttonLabel ? (
                <Badge variant="secondary">{row.buttonLabel}</Badge>
              ) : (
                <Badge variant="secondary">No button</Badge>
              )}
              <Badge
                variant={
                  harvested.find((item) => item.templateId === row.templateId)
                    ?.body
                    ? "default"
                    : "secondary"
                }
              >
                {botspaceStatus(
                  harvested.find((item) => item.templateId === row.templateId),
                )}
              </Badge>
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
              <p className="mt-2 text-xs text-muted-foreground">
                {variableHint(row)}
                {row.buttonLabel ? ` · ${row.buttonLabel}` : ""}
              </p>
            </div>
          </div>
        </div>
      ))}

      {festive ? (
        <div className="rounded-3xl bg-card p-5 shadow-sm">
          <h3 className="text-sm font-semibold">Festive offer by model</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Eligible: {festive.eligibleCount} · already sent: {festive.alreadySent}{" "}
            · sold: {festive.purchased} · ID <code>{festive.templateId}</code>
            {festive.active ? "" : " · offer window closed"}
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="text-xs tracking-wide text-muted-foreground uppercase">
                <tr>
                  <th className="pb-2 pr-3">Model</th>
                  <th className="pb-2">Offer line</th>
                </tr>
              </thead>
              <tbody>
                {festive.modelOffers.map((row) => (
                  <tr key={row.model} className="border-t border-border/70">
                    <td className="py-2 pr-3">{row.model}</td>
                    <td className="py-2 text-xs">{row.offer}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}
