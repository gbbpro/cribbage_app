import { PEG_COLORS, type PegColor } from "./engine";

/** `ring` keeps a peg visible on any board. */
const LOOK: Record<PegColor, { name: string; fill: string; ring: string }> = {
  red: { name: "Red", fill: "#c3272b", ring: "#fff" },
  blue: { name: "Blue", fill: "#17325f", ring: "#fff" },
  green: { name: "Green", fill: "#1d7a4c", ring: "#fff" },
  gold: { name: "Gold", fill: "#f0b41c", ring: "#33250a" },
  orange: { name: "Orange", fill: "#e0641a", ring: "#fff" },
  purple: { name: "Purple", fill: "#74429f", ring: "#fff" },
  white: { name: "White", fill: "#f7f6f1", ring: "#2b2b2f" },
  black: { name: "Black", fill: "#17181b", ring: "#fff" },
};

export const PEGS = PEG_COLORS.map((id) => ({ id, ...LOOK[id] }));
export const pegLook = (id: PegColor) => LOOK[id];
