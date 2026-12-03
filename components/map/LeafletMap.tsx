"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Building, BuildingStatus } from "@/lib/types";

/** Pin colours, per the brief. */
const STATUS_COLOUR: Record<BuildingStatus, string> = {
  available: "#2F8F63",
  let: "#D20A03",
  for_sale: "#FDC503",
};

const STATUS_LABEL: Record<BuildingStatus, string> = {
  available: "Available",
  let: "Let",
  for_sale: "For sale",
};

interface LeafletMapProps {
  buildings: Building[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  focusId: string | null;
  satellite: boolean;
}

/** Fits the map to all markers once, then pans to focusId whenever it changes. */
function MapController({ buildings, focusId }: { buildings: Building[]; focusId: string | null }) {
  const map = useMap();

  // Fit to all markers on first load (and when the marker set changes substantially).
  useEffect(() => {
    if (buildings.length === 0) return;
    if (buildings.length === 1) {
      map.setView([buildings[0].lat, buildings[0].lng], 14);
      return;
    }
    const bounds: LatLngBoundsExpression = buildings.map((b) => [b.lat, b.lng]);
    map.fitBounds(bounds, { padding: [60, 60], maxZoom: 15 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildings.length]);

  // Pan to the focused building.
  useEffect(() => {
    if (!focusId) return;
    const b = buildings.find((x) => x.id === focusId);
    if (b) map.flyTo([b.lat, b.lng], Math.max(map.getZoom(), 15), { duration: 0.6 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusId]);

  return null;
}

export default function LeafletMap({ buildings, selectedId, onSelect, focusId, satellite }: LeafletMapProps) {
  return (
    <MapContainer
      center={[-33.86, 18.52]}
      zoom={11}
      className="h-full w-full"
      style={{ background: "#dfe6ef" }}
      scrollWheelZoom
    >
      {satellite ? (
        <TileLayer
          attribution="Tiles &copy; Esri"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        />
      ) : (
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
      )}

      {buildings.map((b) => {
        const colour = STATUS_COLOUR[b.status];
        const isSelected = b.id === selectedId;
        return (
          <CircleMarker
            key={b.id}
            center={[b.lat, b.lng]}
            radius={isSelected ? 12 : 9}
            pathOptions={{
              color: isSelected ? "#1B2A4A" : "#ffffff",
              weight: isSelected ? 3 : 2,
              fillColor: colour,
              fillOpacity: 0.95,
            }}
            eventHandlers={{ click: () => onSelect(b.id) }}
          >
            <Popup>
              <div className="min-w-[180px] space-y-2">
                <div className="text-sm font-bold uppercase tracking-tight text-quay-blue">{b.name}</div>
                <div className="text-xs text-muted">{b.suburb}</div>
                <span className={`pill pill-${b.status}`}>{STATUS_LABEL[b.status]}</span>
                <button
                  onClick={() => onSelect(b.id)}
                  className="btn btn-primary mt-1 w-full !py-1 text-xs"
                >
                  Open details
                </button>
              </div>
            </Popup>
          </CircleMarker>
        );
      })}

      <MapController buildings={buildings} focusId={focusId} />
    </MapContainer>
  );
}
