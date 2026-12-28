"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import { getPushKey, removePushSubscription, savePushSubscription } from "@/actions/admin/push";
import { buttonClass } from "@/components/admin/form";
import { LOGO_SRC } from "@/components/layout/Logo";
import { noticesFor, type AdminAlertsResponse, type AlertNotice } from "@/lib/admin/alert-text";
import { useAdminAlerts } from "@/store/admin-alerts";
import { cn } from "@/lib/utils";

// Order alerts (FR-10 says the owner hears about new orders, and email is off).
// - Switched on with AlertsToggle, a browser also subscribes to push (lib/push.ts), when the
//   server has push keys and the browser can: new website orders and reported payments then
//   arrive as notifications even with no admin page open.
// - While the admin is open, AdminAlerts asks the server every 30 seconds. The "Needs action"
//   count goes to the Orders badge and the tab title. New orders and payments become browser
//   notifications where alerts are on but push isn't, and toasts where alerts are off.

const POLL_MS = 30_000;
/** "on" or "off", per browser: each member of staff decides on their own computer. */
const PREF_KEY = "pitl-admin-alerts";
const PREF_EVENT = "pitl-admin-alerts-change";
/** public/admin-alerts-sw.js: shows notifications where the page can't (Chrome on Android). */
const WORKER_URL = "/admin-alerts-sw.js";
/** Covers /admin itself as well as the pages under it. */
const WORKER_SCOPE = "/admin";

/** "pending" is the server's answer, before the browser can say. */
type AlertMode = "pending" | "unsupported" | "on" | "off" | "blocked";

function readPref(): string | null {
  try {
    return localStorage.getItem(PREF_KEY);
  } catch {
    return null; // storage switched off
  }
}

function setPref(value: "on" | "off") {
  try {
    localStorage.setItem(PREF_KEY, value);
  } catch {
    // Storage switched off: the choice lasts until the page reloads.
  }
  window.dispatchEvent(new Event(PREF_EVENT));
}

function readMode(): AlertMode {
  if (!("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  // Off until staff switch it on here, even if the site already has permission.
  return readPref() === "on" && Notification.permission === "granted" ? "on" : "off";
}

function subscribeMode(onChange: () => void) {
  window.addEventListener("storage", onChange); // other tabs
  window.addEventListener(PREF_EVENT, onChange);
  // Permission changed in the browser's site settings while the admin is open.
  let status: PermissionStatus | null = null;
  navigator.permissions
    ?.query({ name: "notifications" })
    .then((s) => {
      status = s;
      s.addEventListener("change", onChange);
    })
    .catch(() => {});
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PREF_EVENT, onChange);
    status?.removeEventListener("change", onChange);
  };
}

function useAlertMode(): AlertMode {
  return useSyncExternalStore(subscribeMode, readMode, () => "pending");
}

async function registerWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    await navigator.serviceWorker.register(WORKER_URL, { scope: WORKER_SCOPE });
    // Resolves once the worker is active; it skips waiting, so this is quick.
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
    ]);
  } catch {
    return null;
  }
}

async function showNotice(n: AlertNotice, open: (href: string) => void) {
  const options: NotificationOptions = { body: n.body, tag: n.key, icon: LOGO_SRC, data: { href: n.href } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration(WORKER_SCOPE);
    if (reg?.active) {
      await reg.showNotification(n.title, options);
      return;
    }
  } catch {
    // Fall back to a page notification.
  }
  try {
    const note = new Notification(n.title, options);
    note.onclick = () => {
      window.focus();
      note.close();
      open(n.href);
    };
  } catch {
    // This browser shows notifications only from a service worker, and it isn't ready.
  }
}

/** The VAPID key, as the browser wants it. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(base64url.length / 4) * 4, "=");
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a || a.byteLength !== b.length) return false;
  const view = new Uint8Array(a);
  return view.every((x, i) => x === b[i]);
}

/** A browser that never answers (no push service reachable) counts as one without push. */
const PUSH_WAIT_MS = 10_000;

/** The switch and the page both ask when alerts go on; they share one try. */
let pushInFlight: Promise<boolean> | null = null;

/**
 * Subscribes this browser to push and tells the server, or refreshes what the server has.
 * False when the server has no push keys or the browser can't (iPhone Safari outside a
 * Home Screen app, a browser without a push service): alerts then come only while the admin
 * is open.
 */
function enablePush(reg: ServiceWorkerRegistration | null): Promise<boolean> {
  pushInFlight ??= subscribePush(reg).finally(() => {
    pushInFlight = null;
  });
  return pushInFlight;
}

async function subscribePush(reg: ServiceWorkerRegistration | null): Promise<boolean> {
  if (!reg || !("pushManager" in reg)) return false;
  const attempt = async () => {
    const key = await getPushKey();
    if (!key) return false;
    const bytes = keyBytes(key);
    let sub = await reg.pushManager.getSubscription();
    // Made with keys the server no longer has: it would never get anything.
    if (sub && !sameKey(sub.options.applicationServerKey, bytes)) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes });
    return (await savePushSubscription(sub.toJSON())).ok;
  };
  try {
    return await Promise.race([attempt(), new Promise<false>((resolve) => setTimeout(() => resolve(false), PUSH_WAIT_MS))]);
  } catch {
    return false;
  }
}

/** Settings → Order alerts: "Remove" on this browser's own row is the same as switching alerts off here. */
export async function switchOffAlertsHere() {
  setPref("off");
  await disablePush();
}

/** This browser's push address, to mark it in the Settings list; null without one. */
export async function currentPushEndpoint(): Promise<string | null> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration(WORKER_SCOPE);
    return (await reg?.pushManager?.getSubscription())?.endpoint ?? null;
  } catch {
    return null;
  }
}

/** Alerts switched off here: no more pushes to this browser. */
async function disablePush() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration(WORKER_SCOPE);
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await removePushSubscription(sub.endpoint);
    await sub.unsubscribe();
  } catch {
    // Offline: the server drops the device itself once its push service stops accepting.
  } finally {
    useAdminAlerts.setState({ push: false });
  }
}

/** Puts "(3) " before the tab title while orders need action. */
function useTitleCount(count: number | null) {
  useEffect(() => {
    const apply = () => {
      const base = document.title.replace(/^\(\d+\+?\) /, "");
      const next = count ? `(${count > 99 ? "99+" : count}) ${base}` : base;
      if (document.title !== next) document.title = next;
    };
    apply();
    // Each page sets its own title as staff move around; put the count back on it.
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      document.title = document.title.replace(/^\(\d+\+?\) /, "");
    };
  }, [count]);
}

/**
 * Asks for new orders and payments while the admin is open: on load, on every page change,
 * every 30 seconds (browsers slow this down in background tabs) and when the tab comes back.
 * Renders nothing; reads the URL, so render it inside <Suspense>.
 */
export function AdminAlerts() {
  const pathname = usePathname();
  const router = useRouter();
  const mode = useAlertMode();
  const needsAction = useAdminAlerts((s) => s.needsAction);
  const check = useRef<() => void>(() => {});
  const modeRef = useRef(mode);
  const routerRef = useRef(router);

  useEffect(() => {
    modeRef.current = mode;
    routerRef.current = router;
  }, [mode, router]);

  useEffect(() => {
    let since: string | null = null;
    let busy = false;
    let stopped = false;
    const seen = new Set<string>();
    const controller = new AbortController();
    const open = (href: string) => routerRef.current.push(href);

    async function run() {
      if (busy || stopped) return;
      busy = true;
      try {
        const query = since ? `?since=${encodeURIComponent(since)}` : "";
        const res = await fetch(`/admin/api/alerts${query}`, {
          cache: "no-store",
          // Signed out, proxy.ts answers with a redirect to the login page: don't follow it.
          redirect: "manual",
          signal: controller.signal,
        });
        if (res.status === 401 || res.type === "opaqueredirect") {
          // Signed out (here or in another tab): stop until the next sign-in loads the admin again.
          stopped = true;
          useAdminAlerts.setState({ needsAction: null });
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as AdminAlertsResponse;
        useAdminAlerts.setState({ needsAction: data.needsAction });
        const first = since === null;
        since = data.now;
        const fresh = data.alerts.filter((a) => !seen.has(a.key));
        for (const a of fresh) seen.add(a.key);
        // The first answer is what was already there when the admin opened: not news.
        // With push, this browser has had (or will have) each alert from the service worker.
        if (!first && fresh.length > 0 && !useAdminAlerts.getState().push) {
          for (const n of noticesFor(fresh)) {
            if (modeRef.current === "on") await showNotice(n, open);
            // No browser notifications here: say it on the page instead. The time waits while the tab is hidden.
            else {
              toast.info(n.title, {
                id: n.key,
                description: n.body,
                duration: 15_000,
                action: { label: "Open", onClick: () => open(n.href) },
              });
            }
          }
        }
      } catch {
        // Offline, or the page is closing: the next check catches up.
      } finally {
        busy = false;
      }
    }

    check.current = () => void run();
    void run();
    const timer = setInterval(() => void run(), POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // A page change is often the result of an action (payment verified, order confirmed): refresh the count.
  useEffect(() => {
    check.current();
  }, [pathname]);

  // A notification clicked while this tab is open: the worker asks the tab to go there.
  useEffect(() => {
    const container = navigator.serviceWorker;
    if (!container) return;
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; href?: unknown } | null;
      if (data?.type === "open-alert" && typeof data.href === "string" && data.href.startsWith("/admin")) {
        routerRef.current.push(data.href);
      }
    };
    container.addEventListener("message", onMessage);
    container.startMessages();
    return () => container.removeEventListener("message", onMessage);
  }, []);

  // Alerts on: keep the push subscription in step with the server on every visit.
  useEffect(() => {
    if (mode !== "on") {
      useAdminAlerts.setState({ push: false });
      return;
    }
    let live = true;
    void registerWorker()
      .then(enablePush)
      .then((push) => live && useAdminAlerts.setState({ push }));
    return () => {
      live = false;
    };
  }, [mode]);

  useTitleCount(needsAction);
  return null;
}

/**
 * Switches this browser's order notifications on or off, from the Orders page header. The
 * browser asks for permission the first time; if the owner blocks it there, only the browser's
 * site settings can undo that. With push, alerts arrive even when the admin is closed;
 * without it, on every admin page while one is open (AdminAlerts).
 */
export function AlertsToggle({ className }: { className?: string }) {
  const mode = useAlertMode();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  // Same height as the switch, so the header doesn't move when the browser answers.
  if (mode === "pending") return <div aria-hidden className={cn("h-11", className)} />;
  if (mode === "unsupported") return null;

  if (mode === "blocked") {
    return (
      <div className={cn("flex max-w-xs gap-2 text-sm text-muted-foreground", className)}>
        <BellOff aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
        <p>
          <span className="font-medium text-foreground">Order alerts blocked.</span> Allow notifications for this
          site in the browser&apos;s settings.
        </p>
      </div>
    );
  }

  const on = mode === "on";

  async function toggle() {
    if (on) {
      setPref("off");
      await disablePush();
      return;
    }
    setBusy(true);
    try {
      const permission =
        Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        // Blocked, or the browser's question was closed: show whichever it is now.
        window.dispatchEvent(new Event(PREF_EVENT));
        return;
      }
      setPref("on");
      const push = await enablePush(await registerWorker());
      useAdminAlerts.setState({ push });
      await showNotice(
        {
          key: "alerts-on",
          title: "Order alerts are on",
          body: push
            ? "New orders and payments to verify will show on this device, even when the admin is closed."
            : "New orders and payments to verify will show here while the admin is open in a tab.",
          href: "/admin/orders",
        },
        (href) => router.push(href),
      );
    } finally {
      setBusy(false);
    }
  }

  const Icon = on ? BellRing : Bell;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={toggle}
      disabled={busy}
      className={cn(buttonClass.outline, "px-4 disabled:opacity-60", className)}
    >
      <Icon aria-hidden className={cn("size-4", on && "text-primary")} strokeWidth={1.5} />
      Order alerts
      <span
        aria-hidden
        className={cn("text-xs font-semibold uppercase tracking-wide", on ? "text-primary" : "text-muted-foreground")}
      >
        {on ? "On" : "Off"}
      </span>
    </button>
  );
}
