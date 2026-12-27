"use client";
import { useEffect, useLayoutEffect } from "react";
import { applySavedLook } from "@/lib/look";

/** Per-phone setup: the chosen board and card back, and offline support. */
export default function Offline() {
  useLayoutEffect(applySavedLook, []);
  useEffect(() => {
    if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
