"use client";
import { useEffect, useLayoutEffect } from "react";
import { applySavedBack } from "@/lib/backs";

/** Per-phone setup: the chosen card back, and offline support. */
export default function Offline() {
  useLayoutEffect(applySavedBack, []);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
