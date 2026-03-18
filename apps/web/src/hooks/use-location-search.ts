import { useState, useEffect, useRef } from "react";

const PHOTON_URL = "https://photon.komoot.io/api";
const DEBOUNCE_MS = 300;

export interface LocationSuggestion {
  label: string;
  lat: number;
  lon: number;
}

function formatLabel(props: Record<string, string>): string {
  const parts: string[] = [];
  if (props.name) parts.push(props.name);
  if (props.city && props.city !== props.name) parts.push(props.city);
  if (props.state) parts.push(props.state);
  if (props.country) parts.push(props.country);
  return parts.join(", ");
}

export function useLocationSearch(query: string) {
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const params = new URLSearchParams({ q: trimmed, limit: "5" });
        const resp = await fetch(`${PHOTON_URL}?${params}`, {
          signal: controller.signal,
        });
        if (!resp.ok) {
          setSuggestions([]);
          return;
        }
        const data = await resp.json();
        const features = data.features ?? [];

        const results: LocationSuggestion[] = [];
        const seen = new Set<string>();

        for (const f of features) {
          const props = f.properties ?? {};
          const coords = f.geometry?.coordinates;
          if (!coords) continue;

          const label = formatLabel(props);
          if (!label || seen.has(label)) continue;
          seen.add(label);

          results.push({
            label,
            lat: coords[1],
            lon: coords[0],
          });
        }

        if (!controller.signal.aborted) {
          setSuggestions(results);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query]);

  return { suggestions, loading };
}