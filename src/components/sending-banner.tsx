"use client";

import { useCallback, useEffect, useState } from "react";

type Snapshot = {
  liveWhatsApp: boolean;
  following: number;
  paused: number;
};

export function SendingBanner() {
  const [data, setData] = useState<Snapshot | null>(null);

  const load = useCallback(() => {
    fetch("/api/sending")
      .then((response) => response.json())
      .then(setData)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    const onUpdate = () => load();
    window.addEventListener("leads-updated", onUpdate);
    return () => window.removeEventListener("leads-updated", onUpdate);
  }, [load]);

  if (!data || data.liveWhatsApp) return null;

  return (
    <div className="border-b border-border bg-muted px-4 py-2 text-center text-sm text-muted-foreground">
      WhatsApp sending is off. No follow-ups will go out until you turn it on in
      Settings.
    </div>
  );
}
