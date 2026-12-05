"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
export default function LiveUpdates() {
  const path = usePathname();
  useEffect(() => {
    let source: EventSource | undefined, cancelled = false;
    fetch("/api/auth/me").then(r => r.json()).then(d => {
      if (!d.user || cancelled) return;
      source = new EventSource("/api/events");
      source.onmessage = () => window.dispatchEvent(new Event("acad:update"));
    }).catch(() => {});
    return () => { cancelled = true; source?.close(); };
  }, [path]);
  return null;
}
