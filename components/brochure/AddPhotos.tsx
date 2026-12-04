"use client";

import { useRef, useState } from "react";
import { useStore } from "@/components/store";

/**
 * Add photos control. Brokers pick as many image files as they like; each file
 * is read as a data URL (FileReader) and stored against the building (and the
 * unit, when a unitId is given). The current photos show as a thumbnail grid.
 *
 * Production note: for the demo these data URLs live in the client store only.
 * In DATA_MODE=live the files upload to Supabase Storage and the store keeps the
 * returned object paths instead of data URLs (see store.tsx addPhotos).
 */
export function AddPhotos({
  buildingId,
  unitId = null,
  onClose,
}: {
  buildingId: string;
  unitId?: string | null;
  onClose: () => void;
}) {
  const { buildings, addPhotos } = useStore();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);

  const building = buildings.find((b) => b.id === buildingId);
  // Show the photos for this scope: a unit's photos when a unit is given,
  // otherwise the building-level photos.
  const photos = (building?.photos ?? []).filter((p) =>
    unitId ? p.unitId === unitId : !p.unitId,
  );

  function readFile(file: File): Promise<{ url: string; name: string }> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ url: String(reader.result), name: file.name });
      reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
      reader.readAsDataURL(file);
    });
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;
    setBusy(true);
    try {
      const read = await Promise.all(files.map(readFile));
      addPhotos(buildingId, unitId, read);
    } finally {
      setBusy(false);
      // allow re-picking the same file name again
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="fixed inset-0 z-[7200] flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl2 bg-surface shadow-xl">
        {/* Header band, on brand */}
        <div className="flex flex-none items-center justify-between border-b-[3px] border-quay-yellow bg-quay-blue px-5 py-4 text-white">
          <div>
            <h2 className="text-base font-bold uppercase tracking-tight">Add photos</h2>
            <p className="text-xs text-quay-light-blue">
              {unitId ? "This unit" : "This building"}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-xl leading-none hover:bg-white/25"
          >
            &times;
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={onPick}
            className="hidden"
          />
          <button
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="btn btn-primary !py-2 !text-sm disabled:opacity-60"
          >
            {busy ? "Reading files..." : "Choose photos"}
          </button>
          <p className="mt-2 text-xs text-muted">
            Upload as many as you like. Choose which ones appear on the brochure in the
            brochure builder.
          </p>

          <div className="mt-5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Current photos ({photos.length})
            </div>
            {photos.length === 0 ? (
              <div className="mt-2 rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted">
                No photos yet.
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-4">
                {photos.map((p) => (
                  <div
                    key={p.id}
                    className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-surface-2"
                    title={p.name}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.url}
                      alt={p.name}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    {p.showOnBrochure && (
                      <span className="absolute left-1 top-1 rounded bg-quay-yellow px-1.5 py-0.5 text-[9px] font-bold uppercase text-quay-navy">
                        On brochure
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-none justify-end border-t border-line px-5 py-3">
          <button onClick={onClose} className="btn btn-ghost !py-1.5 !text-xs">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
