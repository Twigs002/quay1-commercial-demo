"use client";

import { createContext, useContext, useMemo, useState, useCallback } from "react";
import type { Building, Dataset, Note, Photo, Unit } from "@/lib/types";

/**
 * Client data store. Starts from the dataset the server loaded and holds
 * in-session edits: building and unit edits, add unit, append-only notes,
 * and per-field brochure visibility.
 *
 * DATA_MODE=fictional has no database, so these mutations live in memory for
 * the session. The same methods become Supabase writes when DATA_MODE=live is
 * wired. Notes are append only: there is no edit or delete method for them.
 */

export type BrochureFieldKey = "amps" | "yardSqm" | "rollerShutters" | "security";

// internal fields are off the brochure by default (item 12). amps removed now.
const DEFAULT_FIELD_VISIBILITY: Record<BrochureFieldKey, boolean> = {
  amps: false,
  yardSqm: false,
  rollerShutters: false,
  security: false,
};

interface StoreValue {
  data: Dataset;
  buildings: Building[];
  // quick-add on the road: a building captured at the broker's GPS position
  addBuilding: (b: Omit<Building, "id" | "photos" | "notes" | "units"> & Partial<Pick<Building, "units" | "notes" | "photos">>) => string;
  // per unit, which internal fields show on the brochure
  fieldVisibility: Record<string, Record<BrochureFieldKey, boolean>>;
  updateBuilding: (id: string, patch: Partial<Building>) => void;
  updateUnit: (buildingId: string, unitId: string, patch: Partial<Unit>) => void;
  addUnit: (buildingId: string, unit: Omit<Unit, "id" | "buildingId">) => string;
  addNote: (buildingId: string, author: string, text: string) => void;
  setFieldVisibility: (unitId: string, field: BrochureFieldKey, show: boolean) => void;
  // photos: brokers upload many per building or unit, then choose which show on the brochure
  addPhotos: (buildingId: string, unitId: string | null, files: { url: string; name: string }[]) => void;
  setPhotoOnBrochure: (buildingId: string, photoId: string, show: boolean) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function useStore(): StoreValue {
  const s = useContext(StoreContext);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}_new_${seq}`;
}

export function StoreProvider({ data, children }: { data: Dataset; children: React.ReactNode }) {
  const [buildings, setBuildings] = useState<Building[]>(() =>
    // deep enough copy to mutate safely without touching the frozen seed
    data.buildings.map((b) => ({
      ...b,
      notes: [...b.notes],
      units: b.units.map((u) => ({ ...u })),
      photos: [...b.photos],
    })),
  );

  const [fieldVisibility, setFV] = useState<Record<string, Record<BrochureFieldKey, boolean>>>({});

  const updateBuilding = useCallback((id: string, patch: Partial<Building>) => {
    setBuildings((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  const updateUnit = useCallback((buildingId: string, unitId: string, patch: Partial<Unit>) => {
    setBuildings((prev) =>
      prev.map((b) =>
        b.id === buildingId
          ? { ...b, units: b.units.map((u) => (u.id === unitId ? { ...u, ...patch } : u)) }
          : b,
      ),
    );
  }, []);

  const addUnit = useCallback((buildingId: string, unit: Omit<Unit, "id" | "buildingId">) => {
    const id = nextId("u");
    setBuildings((prev) =>
      prev.map((b) =>
        b.id === buildingId ? { ...b, units: [...b.units, { ...unit, id, buildingId }] } : b,
      ),
    );
    return id;
  }, []);

  const addBuilding = useCallback(
    (b: Omit<Building, "id" | "photos" | "notes" | "units"> & Partial<Pick<Building, "units" | "notes" | "photos">>) => {
      const id = nextId("b");
      const building: Building = {
        ...b,
        id,
        photos: b.photos ?? [],
        notes: b.notes ?? [],
        units: b.units ?? [],
      };
      setBuildings((prev) => [...prev, building]);
      return id;
    },
    [],
  );

  // append only: author and timestamp set here, never edited afterwards
  const addNote = useCallback((buildingId: string, author: string, text: string) => {
    const note: Note = {
      id: nextId("n"),
      buildingId,
      author,
      date: new Date().toISOString(),
      text,
    };
    setBuildings((prev) =>
      prev.map((b) => (b.id === buildingId ? { ...b, notes: [note, ...b.notes] } : b)),
    );
  }, []);

  const addPhotos = useCallback(
    (buildingId: string, unitId: string | null, files: { url: string; name: string }[]) => {
      const photos: Photo[] = files.map((f) => ({
        id: nextId("ph"),
        buildingId,
        unitId: unitId,
        url: f.url,
        name: f.name,
        showOnBrochure: false, // brokers choose which go on the brochure
      }));
      setBuildings((prev) =>
        prev.map((b) => (b.id === buildingId ? { ...b, photos: [...b.photos, ...photos] } : b)),
      );
    },
    [],
  );

  const setPhotoOnBrochure = useCallback((buildingId: string, photoId: string, show: boolean) => {
    setBuildings((prev) =>
      prev.map((b) =>
        b.id === buildingId
          ? { ...b, photos: b.photos.map((p) => (p.id === photoId ? { ...p, showOnBrochure: show } : p)) }
          : b,
      ),
    );
  }, []);

  const setFieldVisibility = useCallback((unitId: string, field: BrochureFieldKey, show: boolean) => {
    setFV((prev) => {
      const current = prev[unitId] ?? { ...DEFAULT_FIELD_VISIBILITY };
      return { ...prev, [unitId]: { ...current, [field]: show } };
    });
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      data,
      buildings,
      fieldVisibility,
      updateBuilding,
      updateUnit,
      addUnit,
      addBuilding,
      addNote,
      setFieldVisibility,
      addPhotos,
      setPhotoOnBrochure,
    }),
    [data, buildings, fieldVisibility, updateBuilding, updateUnit, addUnit, addBuilding, addNote, setFieldVisibility, addPhotos, setPhotoOnBrochure],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function fieldVisibilityFor(
  map: Record<string, Record<BrochureFieldKey, boolean>>,
  unitId: string,
): Record<BrochureFieldKey, boolean> {
  return map[unitId] ?? { ...DEFAULT_FIELD_VISIBILITY };
}
