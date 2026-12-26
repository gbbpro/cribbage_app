"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { applyBack, backImage, COLORS, DOG, PHOTO } from "@/lib/backs";
import { device } from "@/lib/device";

const FRAME = { w: 180, h: 252 };
const SAVE_SCALE = 2.5;

export default function Settings({ className }: { className?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [back, setBack] = useState(DOG);
  const [photo, setPhoto] = useState<string | null>(null);
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = () => {
    setBack(device.back());
    setPhoto(device.photo());
    setPicture(null);
    setError(null);
    dialog.current?.showModal();
  };

  const choose = (id: string, image = photo) => {
    setBack(id);
    applyBack(id, image);
    return device.setBack(id);
  };

  const load = (f: File | undefined) => {
    if (!f) return;
    setError(null);
    const img = new Image();
    const url = URL.createObjectURL(f);
    img.onload = () => setPicture(img);
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Couldn’t open that file. Try a JPEG or PNG picture.");
    };
    img.src = url;
  };

  const closeCrop = () => {
    if (picture) URL.revokeObjectURL(picture.src);
    setPicture(null);
  };

  const useCrop = (image: string) => {
    const saved = device.setPhoto(image);
    setPhoto(image);
    if (!choose(PHOTO, image) || !saved) setError("This phone is out of storage, so the picture will only last until you reload.");
    closeCrop();
  };

  const options = [
    { id: DOG, name: "Dog" },
    ...COLORS,
    ...(photo ? [{ id: PHOTO, name: "Your picture" }] : []),
  ];

  return (
    <>
      <button type="button" className={className} onClick={open}>
        Settings
      </button>
      <dialog ref={dialog} className="settings" aria-label="Settings" onClose={closeCrop}>
        {picture ? (
          <Crop picture={picture} onUse={useCrop} onCancel={closeCrop} />
        ) : (
          <>
            <h2>Card back</h2>
            <div className="backs">
              {options.map((o) => (
                <button key={o.id} type="button" aria-pressed={back === o.id} onClick={() => choose(o.id)}>
                  <span className="card back" style={{ "--back": backImage(o.id, photo) } as CSSProperties} />
                  {o.name}
                </button>
              ))}
            </div>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              aria-label="Picture file"
              onChange={(e) => {
                load(e.target.files?.[0]);
                e.target.value = ""; // so the same file can be picked again
              }}
            />
            <button type="button" className="secondary" onClick={() => file.current?.click()}>
              {photo ? "Change your picture" : "Use your own picture"}
            </button>
            <p>Only this phone changes. Your picture stays on it and isn’t uploaded.</p>
            {error && <p className="error" role="alert">{error}</p>}
            <button type="button" className="primary" onClick={() => dialog.current?.close()}>Done</button>
          </>
        )}
      </dialog>
    </>
  );
}

/** Drag and zoom a picture behind a card-shaped frame. */
function Crop({ picture, onUse, onCancel }: { picture: HTMLImageElement; onUse: (image: string) => void; onCancel: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const from = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  const fit = Math.max(FRAME.w / picture.naturalWidth, FRAME.h / picture.naturalHeight);
  const w = picture.naturalWidth * fit * zoom;
  const h = picture.naturalHeight * fit * zoom;
  // Keep the frame filled, whatever the drag or zoom.
  const clamp = (v: number, room: number) => Math.max(-room / 2, Math.min(room / 2, v));
  const x = clamp(at.x, w - FRAME.w);
  const y = clamp(at.y, h - FRAME.h);

  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    ctx.setTransform(SAVE_SCALE, 0, 0, SAVE_SCALE, 0, 0);
    ctx.fillStyle = "#fff"; // behind see-through pictures
    ctx.fillRect(0, 0, FRAME.w, FRAME.h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(picture, (FRAME.w - w) / 2 + x, (FRAME.h - h) / 2 + y, w, h);
  }, [picture, w, h, x, y]);

  const down = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    from.current = { px: e.clientX, py: e.clientY, x, y };
  };
  const move = (e: PointerEvent) => {
    const f = from.current;
    if (f && e.isPrimary) setAt({ x: f.x + e.clientX - f.px, y: f.y + e.clientY - f.py });
  };
  const up = () => (from.current = null);

  return (
    <>
      <h2>Position your picture</h2>
      <canvas
        ref={canvas}
        className="crop"
        width={FRAME.w * SAVE_SCALE}
        height={FRAME.h * SAVE_SCALE}
        style={{ width: FRAME.w, height: FRAME.h }}
        aria-label="Card back preview. Drag to move the picture."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <label>
        Zoom
        <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
      </label>
      <button type="button" className="primary" onClick={() => onUse(canvas.current!.toDataURL("image/jpeg", 0.85))}>Use picture</button>
      <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
    </>
  );
}
