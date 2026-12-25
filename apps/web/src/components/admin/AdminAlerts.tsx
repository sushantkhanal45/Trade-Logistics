"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import { buttonClass } from "@/components/admin/form";
import { LOGO_SRC } from "@/components/layout/Logo";
import { noticesFor, type AdminAlertsResponse, type AlertNotice } from "@/lib/admin/alert-text";
import { useAdminAlerts } from "@/store/admin-alerts";
import { cn } from "@/lib/utils";

// New-order alerts while the admin is open (FR-10 says the owner hears about new orders,
// and email is off). AdminAlerts asks the server every 30 seconds; the "Needs action" count
// goes to the Orders badge and the tab title, and new website orders and reported payments
// become browser notifications for staff who turned them on with AlertsToggle, and toasts for
// everyone else.
// Nothing arrives while no admin tab is open: that needs email or push, not this.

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
        if (!first && fresh.length > 0) {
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

  useEffect(() => {
    if (mode === "on") void registerWorker();
  }, [mode]);

  useTitleCount(needsAction);
  return null;
}

/**
 * Switches this browser's order notifications on or off. The browser asks for permission the
 * first time; if staff block it there, only the browser's site settings can undo that.
 * Desktop only: phones pause background tabs, so the Orders badge does the job there.
 */
export function AlertsToggle({ className }: { className?: string }) {
  const mode = useAlertMode();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  // Same height as the switch, so the sidebar doesn't move when the browser answers.
  if (mode === "pending") return <div aria-hidden className={cn("h-11", className)} />;
  if (mode === "unsupported") return null;

  if (mode === "blocked") {
    return (
      <div className={cn("flex gap-3 px-3 py-2 text-sm text-muted-foreground", className)}>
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
      await registerWorker();
      await showNotice(
        {
          key: "alerts-on",
          title: "Order alerts are on",
          body: "New orders and payments to verify will show here while the admin is open in a tab.",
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
      className={cn(buttonClass.ghost, "justify-start disabled:opacity-60", className)}
    >
      <Icon aria-hidden className={cn("size-4", on && "text-primary")} strokeWidth={1.5} />
      Order alerts
      <span
        aria-hidden
        className={cn("ml-auto text-xs font-semibold uppercase tracking-wide", on ? "text-primary" : "text-muted-foreground")}
      >
        {on ? "On" : "Off"}
      </span>
    </button>
  );
}
