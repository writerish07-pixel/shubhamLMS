"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type InstallEvent = Event & { prompt: () => Promise<void> };

export function InstallView() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [standalone, setStandalone] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    setStandalone(
      media.matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true,
    );
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    setDeferred(null);
  };

  return (
    <div>
      <PageHeader
        title="Install"
        description="Add this desk to the phone home screen. Inbox, leads, and replies open like an app."
      />

      {standalone ? (
        <Card>
          <CardContent className="py-6 text-sm">
            Already installed on this device.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="size-4" />
              Chrome on Android
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {deferred ? (
              <Button onClick={() => void install()}>
                <Download className="size-4" />
                Install
              </Button>
            ) : (
              <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
                <li>Open this link in Chrome on the phone.</li>
                <li>Tap the menu (⋮).</li>
                <li>Choose Add to Home screen / Install app.</li>
              </ol>
            )}
            <p className="text-muted-foreground">
              iPhone: Share → Add to Home Screen.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
