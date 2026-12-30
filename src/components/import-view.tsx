"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TemplateSelect } from "@/components/template-picker";
import { parseLeadCsv, type ParsedLeadRow } from "@/lib/csv";
import { downloadLeadTemplate } from "@/lib/download-template";

export function ImportView({ embedded = false }: { embedded?: boolean }) {
  const [rows, setRows] = useState<ParsedLeadRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [startFollowup, setStartFollowup] = useState(false);
  const [templateId, setTemplateId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const validCount = useMemo(
    () => rows.filter((row) => !row.error).length,
    [rows],
  );

  const onFile = async (file: File) => {
    setResult(null);
    setFileName(file.name);
    const text = await file.text();
    const parsed = parseLeadCsv(text);
    setRows(parsed.rows);
    if (parsed.errors.length) {
      toast.error(parsed.errors[0]);
    }
  };

  const importRows = async () => {
    if (!fileName) return;
    const valid = rows.filter((row) => !row.error);
    if (!valid.length) {
      toast.error("Fix the highlighted rows before importing.");
      return;
    }
    setBusy(true);
    try {
      const csv = [
        "name,mobile,model",
        ...valid.map(
          (row) =>
            `${JSON.stringify(row.name)},${JSON.stringify(row.mobile)},${JSON.stringify(row.model)}`,
        ),
      ].join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const form = new FormData();
      form.set("file", blob, fileName);
      form.set("startFollowup", startFollowup ? "true" : "false");
      form.set("templateId", templateId);
      const response = await fetch("/api/leads/import", {
        method: "POST",
        body: form,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Import failed");
      const skipped = data.skipped?.length ?? 0;
      const campaign = data.campaign as
        | { sent?: number; failed?: number }
        | undefined;
      setResult(
        `Imported ${data.created} lead${data.created === 1 ? "" : "s"}${
          skipped ? `, skipped ${skipped} duplicate${skipped === 1 ? "" : "s"}` : ""
        }${
          campaign
            ? `. WhatsApp: ${campaign.sent ?? 0} sent, ${campaign.failed ?? 0} failed`
            : ""
        }.`,
      );
      toast.success("Leads imported");
      window.dispatchEvent(new Event("leads-updated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Import</h1>
          <Button variant="outline" onClick={() => void downloadLeadTemplate()}>
            Download template
          </Button>
        </div>
      ) : (
        <Button variant="outline" size="sm" onClick={() => void downloadLeadTemplate()}>
          Download CSV template
        </Button>
      )}

      <p className="text-sm text-muted-foreground">
        Columns: name, mobile, model. 10-digit numbers are stored as +91.
      </p>
      <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/40 px-4 py-8 text-center">
        <span className="text-sm font-medium">Drop CSV or browse</span>
        <span className="mt-1 text-sm text-muted-foreground">
          {fileName ?? ".csv with name, mobile, model"}
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void onFile(file);
          }}
        />
      </label>
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">Template for these leads</span>
        <TemplateSelect
          id="importTemplate"
          value={templateId}
          onChange={setTemplateId}
          includeNone
          noneLabel="Don’t send a template now"
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={startFollowup}
          onCheckedChange={(value) => setStartFollowup(Boolean(value))}
        />
        Start auto follow-up on import
      </label>
      <Button onClick={importRows} disabled={busy || validCount === 0}>
        {busy ? "Importing…" : `Import ${validCount || ""} leads`}
      </Button>
      {result ? <p className="text-sm text-muted-foreground">{result}</p> : null}

      {rows.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Row</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead>Model</TableHead>
                <TableHead>Check</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={`${row.row}-${row.mobile}`}>
                  <TableCell>{row.row}</TableCell>
                  <TableCell>{row.name || "—"}</TableCell>
                  <TableCell>{row.phone || row.mobile || "—"}</TableCell>
                  <TableCell>{row.model || "—"}</TableCell>
                  <TableCell
                    className={
                      row.error ? "text-destructive" : "text-muted-foreground"
                    }
                  >
                    {row.error ?? "Ready"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}
