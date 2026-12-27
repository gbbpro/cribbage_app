import { useSyncExternalStore } from "react";
import { applySavedBack } from "./backs";
import { device } from "./device";
import { trackById } from "./tracks";

// How this phone draws the table. Colors for each board are in globals.css.
export const BOARDS = [
  { id: "maple", name: "Maple" },
  { id: "walnut", name: "Walnut" },
  { id: "white", name: "Whitewash" },
  { id: "slate", name: "Slate" },
];

let track = "winding";
const listeners = new Set<() => void>();

export function applyBoard(id: string) {
  document.documentElement.dataset.board = id;
}

export function applyTrack(id: string) {
  track = id;
  listeners.forEach((l) => l());
}

export function applySavedLook() {
  applySavedBack();
  applyBoard(device.board());
  applyTrack(device.track());
}

export const useTrack = () =>
  trackById(
    useSyncExternalStore(
      (l) => {
        listeners.add(l);
        return () => listeners.delete(l);
      },
      () => track,
      () => "winding",
    ),
  );
