"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import TrailCard from "@/components/TrailCard";
import { Button } from "@/components/ui/button";
import { fetchAPI } from "@/lib/api-client";
import { MapPin, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Trail, PlanResponse, LocationSuggestion } from "@/types";

const LOADING_STEPS = [
  "Finding trails for you...",
  "Asking the AI for recommendations...",
  "Mapping routes...",
  "Fetching trail photos...",
  "Almost there...",
];

function LoadingProgress() {
  const [step, setStep] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const advance = () => {
      setStep((prev) => {
        const next = prev + 1;
        if (next < LOADING_STEPS.length) {
          timerRef.current = setTimeout(advance, next === LOADING_STEPS.length - 1 ? 4000 : 2000);
        }
        return Math.min(next, LOADING_STEPS.length - 1);
      });
    };
    timerRef.current = setTimeout(advance, 1500);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-8 pb-16 px-6">
        <div className="container mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <div className="h-10 w-80 bg-muted rounded-lg mx-auto mb-3 animate-pulse" />
            <div className="flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              <p className="text-sm">{LOADING_STEPS[step]}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bg-card rounded-xl overflow-hidden shadow-card border border-border/40">
                <div className="h-52 bg-muted animate-pulse" />
                <div className="p-5 space-y-3">
                  <div className="h-6 w-3/4 bg-muted rounded animate-pulse" />
                  <div className="h-4 w-1/2 bg-muted rounded animate-pulse" />
                  <div className="flex gap-4">
                    <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                    <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                  </div>
                  <div className="h-16 w-full bg-muted rounded animate-pulse" />
                  <div className="h-9 w-24 bg-muted rounded-md animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [trails, setTrails] = useState<Trail[]>([]);
  const [suggestion, setSuggestion] = useState<LocationSuggestion | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const location = searchParams.get("location") ?? "";
  const difficulty = searchParams.get("difficulty") ?? "";
  const duration = searchParams.get("time") ?? "";
  const freeText = searchParams.get("free_text") ?? "";
  const maxDriveKm = searchParams.get("max_drive_km") ?? "";
  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");

  const cacheKey = `results:${location}|${difficulty}|${duration}|${freeText}|${maxDriveKm}`;

  useEffect(() => {
    // Check sessionStorage cache first
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      try {
        const data = JSON.parse(cached) as PlanResponse & { hasMore?: boolean };
        setTrails(data.trails);
        setSuggestion(data.suggestion ?? null);
        setHasMore(data.hasMore ?? true);
        setLoading(false);
        return;
      } catch {
        sessionStorage.removeItem(cacheKey);
      }
    }

    const controller = new AbortController();

    const fetchResults = async () => {
      setLoading(true);
      setError(null);

      const body: Record<string, unknown> = { location, difficulty, duration, free_text: freeText };
      if (maxDriveKm) body.max_drive_km = parseInt(maxDriveKm);
      if (latParam && lonParam) {
        body.lat = parseFloat(latParam);
        body.lon = parseFloat(lonParam);
      }

      try {
        const data = await fetchAPI<PlanResponse>("/hikes/plan", {
          method: "POST",
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setTrails(data.trails);
          setSuggestion(data.suggestion ?? null);
          sessionStorage.setItem(cacheKey, JSON.stringify(data));
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Failed to load recommendations");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchResults();
    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey]);

  useEffect(() => {
    const fetchSaved = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("saved_hikes")
        .select("trail_id");

      setSaved((data ?? []).map((row) => row.trail_id as string));
    };

    fetchSaved();
  }, []);

  const handleSave = async (id: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push("/auth");
      return;
    }

    const isSaved = saved.includes(id);

    if (isSaved) {
      await supabase
        .from("saved_hikes")
        .delete()
        .eq("user_id", user.id)
        .eq("trail_id", id);

      setSaved((prev) => prev.filter((s) => s !== id));
    } else {
      const trail = trails.find((t) => t.id === id);
      if (!trail) return;

      await supabase.from("saved_hikes").insert({
        user_id: user.id,
        trail_id: id,
        trail_data: trail,
      });

      setSaved((prev) => [...prev, id]);
    }
  };

  const handleLoadMore = async () => {
    setLoadingMore(true);

    const excludeNames = trails.map((t) => t.name);
    const body: Record<string, unknown> = {
      location, difficulty, duration,
      free_text: freeText,
      exclude_trails: excludeNames,
    };
    if (maxDriveKm) body.max_drive_km = parseInt(maxDriveKm);
    if (latParam && lonParam) {
      body.lat = parseFloat(latParam);
      body.lon = parseFloat(lonParam);
    }

    try {
      const data = await fetchAPI<PlanResponse>("/hikes/plan", {
        method: "POST",
        body: JSON.stringify(body),
      });

      const combined = [...trails, ...data.trails];
      setTrails(combined);
      setHasMore(false);
      sessionStorage.setItem(cacheKey, JSON.stringify({ trails: combined, hasMore: false }));
    } catch {
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) {
    return <LoadingProgress />;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center text-destructive">
          <p className="text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (trails.length === 0) {
    const handleSuggestionClick = () => {
      if (!suggestion) return;
      const params = new URLSearchParams();
      params.set("location", suggestion.name);
      params.set("time", duration);
      if (difficulty) params.set("difficulty", difficulty);
      if (freeText) params.set("free_text", freeText);
      if (maxDriveKm) params.set("max_drive_km", maxDriveKm);
      params.set("lat", suggestion.lat.toString());
      params.set("lon", suggestion.lon.toString());
      // Clear old cache for this search
      sessionStorage.removeItem(cacheKey);
      window.location.href = `/results?${params.toString()}`;
    };

    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center max-w-md">
          <MapPin className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
          <h2 className="text-xl font-display text-foreground mb-2">No hikes found</h2>
          {suggestion ? (
            <>
              <p className="text-sm text-muted-foreground mb-2">
                We couldn't find hiking trails near your selected location. It looks like you may have selected the wrong "{location.split(",")[0]}".
              </p>
              <p className="text-sm text-muted-foreground mb-6">
                Did you mean:
              </p>
              <button
                onClick={handleSuggestionClick}
                className="inline-flex items-center gap-2 px-5 py-3 bg-card rounded-xl shadow-card hover:shadow-card-hover transition-all mb-4 text-left"
              >
                <MapPin className="h-5 w-5 text-primary shrink-0" />
                <span className="text-sm font-medium text-foreground">{suggestion.name}</span>
              </button>
              <div className="mt-4">
                <Button variant="outline" asChild>
                  <Link href="/plan">Or try a different search</Link>
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground mb-6">
                We couldn't find hiking trails near {location || "that location"}. Try a different location or broaden your search criteria.
              </p>
              <Button asChild>
                <Link href="/plan">Try another search</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-8 pb-16 px-6">
        <div className="container mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-display text-foreground mb-3">
              Your recommended hikes
            </h1>
            <p className="text-muted-foreground font-body">
              {location
                ? `Here are our top ${trails.length} recommendation${trails.length !== 1 ? "s" : ""} near ${location}.`
                : `Here are our top ${trails.length} recommendation${trails.length !== 1 ? "s" : ""} based on your preferences.`}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {trails.map((trail) => (
              <TrailCard
                key={trail.id}
                trail={trail}
                onSave={handleSave}
                saved={saved.includes(trail.id)}
              />
            ))}
          </div>

          {/* Show more button */}
          {hasMore && (
            <div className="text-center mb-12">
              <Button
                variant="outline"
                size="lg"
                disabled={loadingMore}
                onClick={handleLoadMore}
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Finding more trails...
                  </>
                ) : (
                  "Show more recommendations"
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense>
      <ResultsContent />
    </Suspense>
  );
}
