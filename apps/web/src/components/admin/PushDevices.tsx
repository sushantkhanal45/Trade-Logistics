"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Laptop, Send, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { removePushDevice, sendTestPush } from "@/actions/admin/push";
import { AlertsToggle, currentPushEndpoint, switchOffAlertsHere } from "./AdminAlerts";
import { ConfirmDialog } from "./ConfirmDialog";
import { buttonClass } from "./form";
import { cn } from "@/lib/utils";

/** One device, with its dates already written out by the server (Nepal time). */
export type PushDeviceItem = {
  id: string;
  endpoint: string;
  device: string;
  added: string;
  lastAlert: string | null;
  otherKeys: boolean;
};

const PHONE = /Android|iPhone|iPad/;

/**
 * Settings → Order alerts: the devices that get a notification for each new order and payment
 * to verify, even with the admin closed. Devices are added by switching alerts on from that
 * device; this list is for checking they work (test alert) and removing an old phone.
 */
export function PushDevices({ devices, configured }: { devices: PushDeviceItem[]; configured: boolean }) {
  const router = useRouter();
  const [here, setHere] = useState<string | null>(null);
  const [removing, setRemoving] = useState<PushDeviceItem | null>(null);
  const [pending, startTransition] = useTransition();
  const [testing, startTest] = useTransition();

  // The list changes when alerts are switched on or off above it; look again each time.
  useEffect(() => {
    let live = true;
    void currentPushEndpoint().then((endpoint) => live && setHere(endpoint));
    return () => {
      live = false;
    };
  }, [devices]);

  function remove(item: PushDeviceItem) {
    startTransition(async () => {
      if (item.endpoint === here) {
        await switchOffAlertsHere();
      } else {
        const r = await removePushDevice(item.id);
        if (!r.ok) {
          toast.error("Could not remove that device. Please try again.");
          return;
        }
      }
      setRemoving(null);
      toast.success(`${item.device} removed. It gets no more order alerts.`);
      router.refresh();
    });
  }

  function test() {
    startTest(async () => {
      const r = await sendTestPush();
      if (r.status === "off") toast.error("Alerts aren't set up on this server yet.");
      else if (r.status === "none") toast.info("No devices yet. Switch Order alerts on from a phone or computer first.");
      else if (r.sent === 0) toast.error("The test alert didn't reach any device. Switch alerts off and on again on each one.");
      else {
        const missed = r.failed + r.removed;
        toast.success(
          missed
            ? `Test alert sent to ${r.sent} of ${r.sent + missed} devices.`
            : `Test alert sent to ${r.sent === 1 ? "1 device" : `${r.sent} devices`}. It should show in a few seconds.`,
        );
      }
      router.refresh();
    });
  }

  return (
    <>
      <p className="mb-5 text-sm text-muted-foreground">
        Each device below shows a notification for every new order and every payment a buyer reports, even when the admin
        is closed. To add a phone or computer, sign in to the admin on it and switch Order alerts on.
      </p>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-muted px-4 py-3">
        <span className="text-sm font-medium">This device</span>
        <AlertsToggle className="bg-card" />
      </div>

      {!configured && (
        <p role="status" className="mt-4 rounded-md border border-border px-4 py-3 text-sm">
          <span className="font-medium">Alerts with the admin closed aren&apos;t set up yet.</span> The server needs its
          alert keys (VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY). Until then, alerts show only while the admin is open in a tab.
        </p>
      )}

      {devices.length > 0 ? (
        <ul className="mt-5 divide-y divide-border rounded-md border border-border">
          {devices.map((d) => {
            const Icon = PHONE.test(d.device) ? Smartphone : Laptop;
            return (
              <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.5} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {d.device}
                    {d.endpoint === here && (
                      <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary">
                        This device
                      </span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Added {d.added} · {d.lastAlert ? `Last alert ${d.lastAlert}` : "No alert yet"}
                  </p>
                  {d.otherKeys && (
                    <p className="mt-1 text-sm text-destructive">
                      Switched on with older keys: it gets nothing. Switch alerts off and on again on that device.
                    </p>
                  )}
                </div>
                <button type="button" onClick={() => setRemoving(d)} className={cn(buttonClass.ghost, "-mr-2")}>
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">No devices yet.</p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={test} disabled={testing || !configured} className={cn(buttonClass.outline, "disabled:opacity-60")}>
          <Send aria-hidden className="size-4" strokeWidth={1.5} />
          {testing ? "Sending…" : "Send a test alert"}
        </button>
      </div>

      <div className="mt-6 border-t border-border pt-5 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">On an iPhone or iPad</p>
        <p className="mt-1">
          Safari shows these alerts only from the Home Screen: open the admin in Safari, tap Share, then Add to Home
          Screen. Open the admin from the new icon, sign in, and switch Order alerts on there. Needs iOS 16.4 or later.
        </p>
      </div>

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && remove(removing)}
        title={`Remove ${removing?.device ?? "this device"}?`}
        confirmLabel="Remove device"
        pendingLabel="Removing…"
        cancelLabel="Keep it"
        pending={pending}
      >
        It stops getting order alerts. If that device opens the admin again with Order alerts on, it is added back.
      </ConfirmDialog>
    </>
  );
}
