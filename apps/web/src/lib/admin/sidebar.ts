/**
 * On desktop the admin sidebar can shrink to a rail of icons (SidebarToggle). The choice is
 * kept in this browser's localStorage and marked on <html> as data-sidebar="collapsed",
 * which the `sidebar-collapsed:` variant in globals.css reads. Phones keep their top bar.
 */
export const SIDEBAR_KEY = "pitl-admin-sidebar";

/** Sent on window after a change in this tab, so every toggle on the page updates. */
export const SIDEBAR_EVENT = "pitl-admin-sidebar";

/**
 * Runs in the admin's <head> before the first paint, so a collapsed sidebar doesn't open and
 * then close on each page load. Storage can be blocked: then the sidebar simply stays open.
 */
export const SIDEBAR_SCRIPT = `try{if(localStorage.getItem(${JSON.stringify(SIDEBAR_KEY)})==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`;
