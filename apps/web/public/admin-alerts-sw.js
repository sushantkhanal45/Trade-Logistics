// Service worker for the admin's order alerts (components/admin/AdminAlerts.tsx).
// Some browsers (Chrome on Android) show notifications only through a service worker.
// This one only shows them and opens the order when one is clicked: it handles no
// requests and caches nothing.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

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
