"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ImportView } from "@/components/import-view";
import { LeadActions } from "@/components/lead-actions";
import { StatusBadge } from "@/components/status-badge";
import { TemplateSelect } from "@/components/template-picker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HERO_MODELS } from "@/lib/copy";
import { formatWhen } from "@/lib/format";
import { displayPhone } from "@/lib/phones";
import type { Lead, LeadStatus } from "@/lib/types";

const COLUMNS: { id: LeadStatus; label: string; hint: string }[] = [
  { id: "following", label: "Follow-up", hint: "Auto WhatsApp running" },
  { id: "booked", label: "Booked", hint: "Visit confirmed" },
  { id: "purchased", label: "Sold", hint: "Follow-up stopped" },
  { id: "paused", label: "Paused", hint: "Not messaging" },
  { id: "failed", label: "Needs fix", hint: "Send error" },
];

export function LeadsView() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    model: "Splendor Plus",
    templateId: "",
    startFollowup: false,
  });

  const load = useCallback(() => {
    fetch("/api/leads")
      .then((response) => response.json())
      .then((data: { leads: Lead[] }) => setLeads(data.leads ?? []))
      .catch(() => toast.error("Could not load leads"));
  }, []);

  useEffect(() => {
    load();
    const onUpdate = () => load();
    window.addEventListener("leads-updated", onUpdate);
    return () => window.removeEventListener("leads-updated", onUpdate);
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return leads.filter((lead) => {
      if (!needle) return true;
      return (
        lead.name.toLowerCase().includes(needle) ||
        lead.phone.includes(needle) ||
        lead.model.toLowerCase().includes(needle)
      );
    });
  }, [leads, query]);

  const addLead = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          startFollowup: form.startFollowup,
          templateId: form.templateId,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not add lead");
      toast.success(
        form.startFollowup
          ? "Lead saved. Follow-up is queued."
          : "Lead saved. Follow-up is paused until you resume it.",
      );
      setOpen(false);
      setForm({
        name: "",
        mobile: "",
        model: "Splendor Plus",
        templateId: "",
        startFollowup: false,
      });
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add lead");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-3.25rem)] flex-col lg:h-dvh">
      <div className="flex flex-col gap-3 border-b border-border bg-card px-4 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-6">
        <div>
          <h1 className="text-lg font-semibold">Pipeline</h1>
          <p className="text-xs text-muted-foreground">
            Move leads from enquiry to booked visit to sale.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Search pipeline"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-9 w-full rounded-full sm:w-56"
          />
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            Import CSV
          </Button>
          <Button onClick={() => setOpen(true)}>Add lead</Button>
        </div>
      </div>

      <div className="flex-1 overflow-x-auto p-4 pb-24 lg:pb-4">
        <div className="flex min-w-[68rem] gap-3">
          {COLUMNS.map((column) => {
            const items = filtered.filter(
              (lead) =>
                lead.status === column.id ||
                (column.id === "following" && lead.status === "exhausted"),
            );
            return (
              <section
                key={column.id}
                className="flex w-72 shrink-0 flex-col rounded-3xl bg-[#e9edef]/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <h2 className="text-sm font-semibold">{column.label}</h2>
                    <p className="text-[11px] text-muted-foreground">
                      {column.hint}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium shadow-sm">
                    {items.length}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 overflow-y-auto">
                  {items.length === 0 ? (
                    <p className="px-1 py-6 text-center text-xs text-muted-foreground">
                      Empty
                    </p>
                  ) : (
                    items.map((lead) => (
                      <article
                        key={lead.id}
                        className="rounded-2xl bg-card p-3 shadow-sm"
                      >
                        <div className="flex items-start gap-2">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-primary">
                            {lead.name.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/inbox/${lead.id}`}
                              className="block truncate text-sm font-semibold hover:underline"
                            >
                              {lead.name}
                            </Link>
                            <p className="truncate text-xs text-muted-foreground">
                              {lead.model}
                            </p>
                            <p className="truncate text-[11px] text-muted-foreground">
                              {displayPhone(lead.phone)}
                            </p>
                          </div>
                          <StatusBadge status={lead.status} />
                        </div>
                        <p className="mt-2 text-[11px] text-muted-foreground">
                          Next:{" "}
                          {lead.status === "purchased"
                            ? "Stopped"
                            : formatWhen(lead.nextFollowupAt)}
                        </p>
                        {lead.lastError ? (
                          <p className="mt-1 line-clamp-2 text-[11px] text-destructive">
                            {lead.lastError}
                          </p>
                        ) : null}
                        <div className="mt-2">
                          <LeadActions lead={lead} compact />
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add lead</DialogTitle>
            <DialogDescription>
              Walk-in enquiry. Follow-up stays paused unless you tick it.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="mobile">Mobile</Label>
              <Input
                id="mobile"
                value={form.mobile}
                onChange={(event) =>
                  setForm({ ...form, mobile: event.target.value })
                }
                placeholder="9876543210"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="model">Model</Label>
              <select
                id="model"
                className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm"
                value={form.model}
                onChange={(event) =>
                  setForm({ ...form, model: event.target.value })
                }
              >
                {HERO_MODELS.map((model) => (
                  <option key={model}>{model}</option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="addTemplate">Template</Label>
              <TemplateSelect
                id="addTemplate"
                value={form.templateId}
                onChange={(templateId) => setForm({ ...form, templateId })}
                includeNone
                noneLabel="Don’t send a template now"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={form.startFollowup}
                onCheckedChange={(value) =>
                  setForm({ ...form, startFollowup: Boolean(value) })
                }
              />
              Start auto follow-up
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addLead} disabled={saving}>
              {saving ? "Saving…" : "Save lead"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Import leads</DialogTitle>
            <DialogDescription>
              CSV of name, mobile, and model. Follow-up stays off unless you
              tick it.
            </DialogDescription>
          </DialogHeader>
          <ImportView embedded />
        </DialogContent>
      </Dialog>
    </div>
  );
}
