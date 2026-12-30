"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Settings } from "@/lib/types";

export function SettingsView() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [testPhone, setTestPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [halting, setHalting] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((response) => response.json())
      .then((data) => setSettings(data.raw ?? data.settings))
      .catch(() => toast.error("Could not load settings"));
  }, []);

  if (!settings) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!response.ok) throw new Error("Save failed");
      toast.success("Settings saved");
      window.dispatchEvent(new Event("leads-updated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const halt = async () => {
    setHalting(true);
    try {
      const response = await fetch("/api/sending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ halt: true }),
      });
      if (!response.ok) throw new Error("Could not stop sending");
      setSettings({ ...settings, liveWhatsApp: false });
      toast.success("All WhatsApp follow-ups stopped");
      window.dispatchEvent(new Event("leads-updated"));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not stop sending");
    } finally {
      setHalting(false);
    }
  };

  const test = async () => {
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone: testPhone,
        name: "Test",
        model: "Splendor Plus",
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      toast.error(data.error || "Test WhatsApp failed");
      return;
    }
    toast.success(
      data.simulated ? "Simulated (live WhatsApp is off)" : "Test WhatsApp sent",
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Channel, templates, and the live WhatsApp switch.
          </p>
        </div>
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>

      <section className="rounded-3xl bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold">Sending</h2>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <Checkbox
            checked={settings.liveWhatsApp}
            onCheckedChange={(value) =>
              setSettings({ ...settings, liveWhatsApp: Boolean(value) })
            }
          />
          Send live WhatsApp through BotSpace
        </label>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <Checkbox
            checked={settings.festiveAutoSend !== false}
            onCheckedChange={(value) =>
              setSettings({ ...settings, festiveAutoSend: Boolean(value) })
            }
          />
          Auto-send festive WhatsApp when the template is approved
        </label>
        <p className="mt-2 text-sm text-muted-foreground">
          Off means nothing goes to customer numbers. Auto follow-up, send now,
          and test messages stay local.
        </p>
        <Button
          className="mt-4"
          variant="outline"
          disabled={halting}
          onClick={() => void halt()}
        >
          {halting ? "Stopping…" : "Stop all follow-ups now"}
        </Button>
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold">Showroom</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field
            label="Business name"
            value={settings.businessName}
            onChange={(businessName) => setSettings({ ...settings, businessName })}
          />
          <Field
            label="City"
            value={settings.city}
            onChange={(city) => setSettings({ ...settings, city })}
          />
          <Field
            label="Showroom address"
            value={settings.showroomAddress}
            onChange={(showroomAddress) =>
              setSettings({ ...settings, showroomAddress })
            }
          />
          <Field
            label="WhatsApp number"
            value={settings.channelPhone}
            onChange={(channelPhone) =>
              setSettings({ ...settings, channelPhone })
            }
          />
        </div>
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold">BotSpace</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field
            label="API key"
            value={settings.apiKey}
            onChange={(apiKey) => setSettings({ ...settings, apiKey })}
          />
          <Field
            label="Channel ID"
            value={settings.channelId}
            onChange={(channelId) => setSettings({ ...settings, channelId })}
          />
          <Field
            label="Enquiry template"
            value={settings.inquiryTemplateId}
            onChange={(inquiryTemplateId) =>
              setSettings({ ...settings, inquiryTemplateId })
            }
          />
          <Field
            label="Booking template"
            value={settings.bookingTemplateId}
            onChange={(bookingTemplateId) =>
              setSettings({ ...settings, bookingTemplateId })
            }
          />
          <Field
            label="Purchase template"
            value={settings.purchaseTemplateId}
            onChange={(purchaseTemplateId) =>
              setSettings({ ...settings, purchaseTemplateId })
            }
          />
          <Field
            label="Festive template"
            value={settings.festiveTemplateId ?? ""}
            onChange={(festiveTemplateId) =>
              setSettings({ ...settings, festiveTemplateId })
            }
          />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Enquiry follow-up must be a UTILITY template. Festive default is{" "}
          <code>herofestiveoffer</code>. Copy lives on Automation.
        </p>
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold">Inbox webhook</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Point BotSpace incoming messages here so chats land in Inbox.
        </p>
        <code className="mt-3 block rounded-2xl bg-muted px-3 py-2 text-sm">
          /api/webhooks/botspace
        </code>
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold">Test message</h2>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="grid flex-1 gap-1.5">
            <Label htmlFor="testPhone">Mobile</Label>
            <Input
              id="testPhone"
              value={testPhone}
              placeholder="9876543210"
              onChange={(event) => setTestPhone(event.target.value)}
            />
          </div>
          <Button onClick={test} disabled={!testPhone}>
            Send test
          </Button>
        </div>
      </section>

      <section className="rounded-3xl bg-card p-5 shadow-sm">
        <h2 className="text-sm font-semibold">Install on phone</h2>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>Open this desk in Chrome on Android.</li>
          <li>Tap the menu, then Add to Home screen.</li>
          <li>iPhone: Share → Add to Home Screen.</li>
        </ol>
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
