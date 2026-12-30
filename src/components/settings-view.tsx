"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <div>
      <PageHeader
        title="Settings"
        description="Channel, templates, and the master switch for live WhatsApp."
        actions={
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        }
      />

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Sending</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={settings.liveWhatsApp}
                onCheckedChange={(value) =>
                  setSettings({ ...settings, liveWhatsApp: Boolean(value) })
                }
              />
              Send live WhatsApp through BotSpace
            </label>
            <p className="text-sm text-muted-foreground">
              Off means nothing goes to customer numbers. Auto follow-up, send
              now, and test messages stay local.
            </p>
            <Button
              variant="outline"
              disabled={halting}
              onClick={() => void halt()}
            >
              {halting ? "Stopping…" : "Stop all follow-ups now"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Showroom</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>BotSpace</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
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
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Enquiry follow-up must be a UTILITY template. Marketing templates
              are often dropped by WhatsApp.{" "}
              <Link className="underline" href="/templates">
                Open templates
              </Link>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Webhook</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              Point BotSpace incoming messages here so customer chats land in
              Inbox.
            </p>
            <code className="block rounded-lg bg-muted px-3 py-2 text-foreground">
              /api/webhooks/botspace
            </code>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Test message</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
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
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <Link className="underline" href="/activity">
            Activity log
          </Link>
          <Link className="underline" href="/install">
            Install on phone
          </Link>
          <Link className="underline" href="/templates">
            Templates
          </Link>
        </div>
      </div>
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
