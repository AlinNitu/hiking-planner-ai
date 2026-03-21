"use client";

import { useMemo } from "react";

interface ElevationProfileProps {
  routePolyline: number[][];  // [[lon, lat, elevation], ...]
  className?: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface ProfilePoint {
  distance: number;  // km from start
  elevation: number; // meters
}

function getGradeColor(grade: number): string {
  const absGrade = Math.abs(grade);
  if (absGrade < 5) return "#22c55e";   // green — flat/easy
  if (absGrade < 10) return "#eab308";  // yellow — moderate
  if (absGrade < 15) return "#f97316";  // orange — steep
  return "#ef4444";                      // red — very steep
}

export default function ElevationProfile({ routePolyline, className = "" }: ElevationProfileProps) {
  const profileData = useMemo(() => {
    if (!routePolyline || routePolyline.length < 2) return null;

    // Check if elevation data exists (third coordinate)
    const hasElevation = routePolyline[0].length >= 3 && routePolyline[0][2] !== 0;
    if (!hasElevation) return null;

    const points: ProfilePoint[] = [];
    let cumDist = 0;

    for (let i = 0; i < routePolyline.length; i++) {
      const [lon, lat, ele] = routePolyline[i];
      if (i > 0) {
        const [prevLon, prevLat] = routePolyline[i - 1];
        cumDist += haversineKm(prevLat, prevLon, lat, lon);
      }
      points.push({ distance: cumDist, elevation: ele });
    }

    // Downsample for rendering — keep ~200 points max
    const step = Math.max(1, Math.floor(points.length / 200));
    const sampled = points.filter((_, i) => i % step === 0 || i === points.length - 1);

    return sampled;
  }, [routePolyline]);

  if (!profileData || profileData.length < 2) return null;

  const totalDist = profileData[profileData.length - 1].distance;
  const elevations = profileData.map((p) => p.elevation);
  const minEle = Math.min(...elevations);
  const maxEle = Math.max(...elevations);
  const eleRange = maxEle - minEle || 1;

  // Calculate total ascent/descent
  let totalAscent = 0;
  let totalDescent = 0;
  for (let i = 1; i < profileData.length; i++) {
    const diff = profileData[i].elevation - profileData[i - 1].elevation;
    if (diff > 0) totalAscent += diff;
    else totalDescent += Math.abs(diff);
  }

  const width = 800;
  const height = 160;
  const padding = { top: 10, bottom: 25, left: 45, right: 10 };
  const chartW = width - padding.left - padding.right;
  const chartH = height - padding.top - padding.bottom;

  const toX = (dist: number) => padding.left + (dist / totalDist) * chartW;
  const toY = (ele: number) => padding.top + chartH - ((ele - minEle) / eleRange) * chartH;

  // Build colored segments based on gradient
  const segments: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
  for (let i = 1; i < profileData.length; i++) {
    const dx = profileData[i].distance - profileData[i - 1].distance;
    const de = profileData[i].elevation - profileData[i - 1].elevation;
    const grade = dx > 0 ? (de / (dx * 1000)) * 100 : 0;

    segments.push({
      x1: toX(profileData[i - 1].distance),
      y1: toY(profileData[i - 1].elevation),
      x2: toX(profileData[i].distance),
      y2: toY(profileData[i].elevation),
      color: getGradeColor(grade),
    });
  }

  // Fill path for the area under the curve
  const fillPath =
    `M ${toX(profileData[0].distance)} ${toY(profileData[0].elevation)} ` +
    profileData.map((p) => `L ${toX(p.distance)} ${toY(p.elevation)}`).join(" ") +
    ` L ${toX(profileData[profileData.length - 1].distance)} ${padding.top + chartH} L ${toX(profileData[0].distance)} ${padding.top + chartH} Z`;

  // Y-axis labels
  const yLabels: number[] = [];
  const yStep = eleRange > 500 ? 200 : eleRange > 200 ? 100 : 50;
  for (let e = Math.ceil(minEle / yStep) * yStep; e <= maxEle; e += yStep) {
    yLabels.push(e);
  }

  // X-axis labels
  const xLabels: number[] = [];
  const xStep = totalDist > 20 ? 5 : totalDist > 10 ? 2 : 1;
  for (let d = 0; d <= totalDist; d += xStep) {
    xLabels.push(d);
  }

  return (
    <div className={`bg-card rounded-xl shadow-card p-5 ${className}`}>
      <h2 className="font-display text-lg text-foreground mb-3">Elevation profile</h2>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" preserveAspectRatio="xMidYMid meet">
        {/* Fill */}
        <path d={fillPath} fill="currentColor" className="text-primary/10" />

        {/* Grid lines */}
        {yLabels.map((e) => (
          <g key={`y-${e}`}>
            <line x1={padding.left} y1={toY(e)} x2={width - padding.right} y2={toY(e)} stroke="currentColor" className="text-border" strokeWidth="0.5" />
            <text x={padding.left - 5} y={toY(e) + 3} textAnchor="end" className="text-muted-foreground" fontSize="9" fill="currentColor">
              {e}m
            </text>
          </g>
        ))}
        {xLabels.map((d) => (
          <g key={`x-${d}`}>
            <text x={toX(d)} y={height - 5} textAnchor="middle" className="text-muted-foreground" fontSize="9" fill="currentColor">
              {d}km
            </text>
          </g>
        ))}

        {/* Colored line segments */}
        {segments.map((s, i) => (
          <line key={i} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} stroke={s.color} strokeWidth="2.5" strokeLinecap="round" />
        ))}
      </svg>
      <div className="mt-2 text-xs text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>↑ {Math.round(totalAscent)}m ascent</span>
          <span>↓ {Math.round(totalDescent)}m descent</span>
        </div>
        <div className="flex items-center justify-center gap-3 mt-1.5">
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-green-500 rounded" />flat</span>
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-yellow-500 rounded" />moderate</span>
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-orange-500 rounded" />steep</span>
          <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-red-500 rounded" />very steep</span>
        </div>
      </div>
    </div>
  );
}
