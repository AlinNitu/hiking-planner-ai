"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import type { Waypoint } from "@/types";

// Fix Leaflet default marker icons (broken in webpack/Next.js by default)
const defaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const startIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [30, 49],
  iconAnchor: [15, 49],
  popupAnchor: [1, -40],
  shadowSize: [49, 49],
  className: "hue-rotate-start",
});

interface TrailMapProps {
  waypoints: Waypoint[];
  routePolyline?: number[][];  // [[lon, lat], ...] from OSRM
  className?: string;
}

function FitBounds({ positions }: { positions: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (positions.length === 0) return;
    if (positions.length === 1) {
      map.setView(positions[0], 13);
      return;
    }
    const bounds = L.latLngBounds(positions);
    map.fitBounds(bounds, { padding: [40, 40] });
  }, [map, positions]);

  return null;
}

export default function TrailMap({ waypoints, routePolyline, className = "" }: TrailMapProps) {
  if (waypoints.length === 0) return null;

  const center: [number, number] = [waypoints[0].lat, waypoints[0].lon];

  // Use detailed route polyline if available, otherwise straight lines between waypoints
  const hasRoute = routePolyline && routePolyline.length > 0;
  const routePositions: [number, number][] = hasRoute
    ? routePolyline.map(([lon, lat]) => [lat, lon])  // GeoJSON [lon,lat] → Leaflet [lat,lon]
    : waypoints.map((wp) => [wp.lat, wp.lon]);

  return (
    <div className={`rounded-xl overflow-hidden relative z-0 ${className}`}>
      <link
        rel="stylesheet"
        href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        crossOrigin=""
      />
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={false}
        dragging={typeof window !== "undefined" && !("ontouchstart" in window)}
        style={{ height: "100%", width: "100%", minHeight: "300px" }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds positions={routePositions} />

        {/* Route line — detailed polyline or straight-line fallback */}
        <Polyline
          positions={routePositions}
          pathOptions={{
            color: "#16a34a",
            weight: hasRoute ? 4 : 3,
            opacity: 0.85,
          }}
        />

        {/* Waypoint markers — named landmarks */}
        {waypoints.map((wp, i) => (
          <Marker
            key={i}
            position={[wp.lat, wp.lon]}
            icon={i === 0 ? startIcon : defaultIcon}
          >
            <Popup>
              <span className="text-sm font-medium">{wp.name}</span>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
