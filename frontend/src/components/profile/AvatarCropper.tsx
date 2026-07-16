"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Button from "@/components/ui/Button";

const VIEW_SIZE = 260; // px, the square crop viewport shown on screen
const OUTPUT_SIZE = 512; // px, the exported square image resolution

type Point = { x: number; y: number };

// A lightweight, dependency-free crop modal: drag to reposition, slider to
// zoom, "cover"-style bounds so the image can never be dragged to reveal
// empty space. Exports a square Blob via canvas — no cropper library, same
// hand-rolled approach as the rest of this app's custom UI (bars, toggles).
export default function AvatarCropper({
  file,
  onCancel,
  onCropped,
}: {
  file: File;
  onCancel: () => void;
  onCropped: (blob: Blob) => void;
}) {
  const t = useTranslations("profile");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const dragState = useRef<{ start: Point; startOffset: Point } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    // Object URLs are an external browser resource that must be explicitly
    // revoked — there's no pure "adjust state during render" equivalent for
    // this one (unlike the reset below), so this genuinely needs an effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Reset zoom/position for a newly selected image — pure state derived from
  // a prop change, so adjust during render (see Header's activeHref for the
  // same pattern) instead of an effect.
  const [prevImageUrl, setPrevImageUrl] = useState<string | null>(null);
  if (imageUrl !== prevImageUrl) {
    setPrevImageUrl(imageUrl);
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }

  function baseScaleFor(width: number, height: number) {
    return VIEW_SIZE / Math.min(width, height);
  }

  function clampOffset(next: Point, currentScale: number) {
    if (!naturalSize) return next;
    const effectiveScale = baseScaleFor(naturalSize.width, naturalSize.height) * currentScale;
    const maxX = Math.max(0, (naturalSize.width * effectiveScale - VIEW_SIZE) / 2);
    const maxY = Math.max(0, (naturalSize.height * effectiveScale - VIEW_SIZE) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    };
  }

  function handlePointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragState.current = { start: { x: e.clientX, y: e.clientY }, startOffset: offset };
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!dragState.current) return;
    const dx = e.clientX - dragState.current.start.x;
    const dy = e.clientY - dragState.current.start.y;
    setOffset(clampOffset({ x: dragState.current.startOffset.x + dx, y: dragState.current.startOffset.y + dy }, scale));
  }

  function handlePointerUp() {
    dragState.current = null;
  }

  function handleZoomChange(next: number) {
    setScale(next);
    setOffset((prev) => clampOffset(prev, next));
  }

  function handleSave() {
    if (!naturalSize || !imgRef.current) return;
    const effectiveScale = baseScaleFor(naturalSize.width, naturalSize.height) * scale;

    // Top-left corner of the (scaled) image in viewport coordinate space,
    // then invert to find what natural-pixel region the viewport is showing.
    const displayedTopLeftX = VIEW_SIZE / 2 - (naturalSize.width * effectiveScale) / 2 + offset.x;
    const displayedTopLeftY = VIEW_SIZE / 2 - (naturalSize.height * effectiveScale) / 2 + offset.y;

    const cropXNatural = -displayedTopLeftX / effectiveScale;
    const cropYNatural = -displayedTopLeftY / effectiveScale;
    const cropSizeNatural = VIEW_SIZE / effectiveScale;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(
      imgRef.current,
      cropXNatural,
      cropYNatural,
      cropSizeNatural,
      cropSizeNatural,
      0,
      0,
      OUTPUT_SIZE,
      OUTPUT_SIZE
    );
    canvas.toBlob(
      (blob) => {
        if (blob) onCropped(blob);
      },
      "image/jpeg",
      0.92
    );
  }

  if (!imageUrl) return null;

  const effectiveScale = naturalSize ? baseScaleFor(naturalSize.width, naturalSize.height) * scale : 1;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-primary/80 p-6 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-xl border border-secondary/10 bg-primary p-6 shadow-2xl">
        <h2 className="font-heading text-lg font-semibold">{t("cropHeading")}</h2>
        <p className="mt-1 text-xs text-secondary/50">{t("cropHint")}</p>

        <div
          className="relative mx-auto mt-4 touch-none overflow-hidden rounded-full border-2 border-accent-gold/40 bg-secondary/5"
          style={{ width: VIEW_SIZE, height: VIEW_SIZE }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageUrl}
            alt=""
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
            }}
            className="absolute left-1/2 top-1/2 max-w-none cursor-move select-none"
            style={
              naturalSize
                ? {
                    width: naturalSize.width * effectiveScale,
                    height: naturalSize.height * effectiveScale,
                    transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                  }
                : undefined
            }
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <span className="text-xs text-secondary/50" aria-hidden>
            −
          </span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={scale}
            onChange={(e) => handleZoomChange(Number(e.target.value))}
            className="w-full accent-accent-gold"
            aria-label={t("zoom")}
          />
          <span className="text-xs text-secondary/50" aria-hidden>
            +
          </span>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            {t("cropCancel")}
          </Button>
          <Button type="button" size="sm" onClick={handleSave} disabled={!naturalSize}>
            {t("cropSave")}
          </Button>
        </div>
      </div>
    </div>
  );
}
