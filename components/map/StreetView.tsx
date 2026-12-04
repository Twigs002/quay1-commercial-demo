"use client";

import { useEffect } from "react";
import type { Building } from "@/lib/types";

/**
 * Street View overlay. Opens at the building's own coordinates, so it lands on
 * the building, not a default nearby spot (the demo bug where it opened at the
 * beach). Uses Google's keyless public embed: no API key, no ZAR cost.
 *
 * cbll is the camera location (the building). cbp heading is left at 0 here;
 * Google picks the nearest panorama and faces toward cbll, so the building is
 * in view. If a specific facing is ever needed, set the heading in cbp.
 */
export function StreetView({ building, onClose }: { building: Building; onClose: () => void }) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const src =
    `https://www.google.com/maps?q=&layer=c&cbll=${building.lat},${building.lng}` +
    `&cbp=11,0,0,0,0&output=svembed`;

  return (
    <div className="fixed inset-0 z-[7000] flex flex-col bg-black">
      <div className="flex h-[60px] flex-none items-center gap-4 border-b-[3px] border-quay-yellow bg-quay-blue px-5 text-white">
        <div className="text-base leading-tight">
          <div className="font-bold uppercase">{building.name}</div>
          <div className="text-xs text-quay-light-blue">
            {[building.address, building.suburb, building.city].filter(Boolean).join(", ")}
          </div>
        </div>
        <div className="flex-1" />
        <button
          onClick={onClose}
          aria-label="Close Street View"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-xl leading-none hover:bg-white/25"
        >
          &times;
        </button>
      </div>
      <div className="relative flex-1">
        <iframe
          title={`Street View, ${building.name}`}
          src={src}
          className="absolute inset-0 h-full w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      </div>
    </div>
  );
}
