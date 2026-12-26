import { device } from "./device";

const stripes = (a: string, b: string, w: number) => `repeating-linear-gradient(45deg, ${a} 0 ${w}px, ${b} ${w}px ${w * 2}px)`;

export const COLORS = [
  { id: "red", name: "Red", a: "#8f2f35", b: "#a8434a" },
  { id: "blue", name: "Blue", a: "#1d5a9c", b: "#3a76b8" },
  { id: "green", name: "Green", a: "#1f6146", b: "#37795d" },
  { id: "purple", name: "Purple", a: "#5b3f86", b: "#7559a1" },
  { id: "black", name: "Black", a: "#22252b", b: "#3d424c" },
];

export const DOG = "dog";
export const PHOTO = "photo";

/** CSS image for a card back. Anything unknown gets the dog, the house default. */
export function backImage(id: string, photo: string | null): string {
  const color = COLORS.find((c) => c.id === id);
  if (color) return stripes(color.a, color.b, 4);
  return id === PHOTO && photo ? `url("${photo}")` : 'url("/backs/dog.jpg")';
}

export function applyBack(id: string, photo: string | null) {
  const style = document.documentElement.style;
  const color = COLORS.find((c) => c.id === id);
  const image = backImage(id, photo);
  style.setProperty("--back", image);
  // The big "tap to see your cards" cover. Pictures are darkened so its text stays readable.
  style.setProperty("--cover", color ? stripes(color.a, color.b, 10) : `linear-gradient(rgb(0 0 0 / 0.5), rgb(0 0 0 / 0.5)), ${image}`);
}

export const applySavedBack = () => applyBack(device.back(), device.photo());
