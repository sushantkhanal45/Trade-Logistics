// Service worker for the admin's order alerts (components/admin/AdminAlerts.tsx).
// Some browsers (Chrome on Android) show notifications only through a service worker, and
// alerts sent by push (lib/push.ts) arrive here even when no admin page is open.
// It only shows notifications and opens the order when one is clicked: it handles no
// requests and caches nothing.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

const text = (value, fallback) => (typeof value === "string" && value ? value : fallback);

// A push alert: { title, body, tag, href }. The tag is the alert's key, so an alert the open
// admin has shown already replaces it quietly instead of showing twice.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = (event.data && event.data.json()) || {};
  } catch {
    data = {};
  }
  const href = text(data.href, "");
  event.waitUntil(
    // Every push must show a notification (the browser requires it), even one it can't read.
    self.registration.showNotification(text(data.title, "Pawan Trade admin"), {
      body: text(data.body, "Open the admin to see what is new."),
      tag: text(data.tag, undefined),
      icon: "/brand/logo.png",
      data: { href: href.startsWith("/admin") ? href : "/admin/orders" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = event.notification.data && event.notification.data.href;
  const path = typeof href === "string" && href.startsWith("/admin") ? href : "/admin/orders";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const admin = windows.find((w) => new URL(w.url).pathname.startsWith("/admin"));
      if (admin) {
        await admin.focus();
        // The page opens it with its own router, so the admin doesn't reload.
        admin.postMessage({ type: "open-alert", href: path });
        return;
      }
      await self.clients.openWindow(path);
    })(),
  );
});
