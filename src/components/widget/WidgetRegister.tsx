"use client";

import { useEffect } from "react";

/** Registers a widget-scoped service worker so a pinned home-screen icon can reopen the desk. */
export default function WidgetRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/widget-sw.js", { scope: "/widget" }).catch(() => {});
  }, []);
  return null;
}
