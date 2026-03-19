"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Clock,
  TrendingUp,
  Bookmark,
  ArrowLeft,
  AlertTriangle,
  Lightbulb,
  ExternalLink,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Trail } from "@/types";

const TrailMap = dynamic(() => import("@/components/TrailMap"), { ssr: false });

const difficultyColor: Record<Trail["difficulty"], string> = {
  Easy: "text-primary",
  Moderate: "text-accent",
  Challenging: "text-destructive",
};

const difficultyBg: Record<Trail["difficulty"], string> = {
  Easy: "bg-primary/10 text-primary",
  Moderate: "bg-accent/10 text-accent",
  Challenging: "bg-destructive/10 text-destructive",
};

export default function HikeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [trail, setTrail] = useState<Trail | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  // Decode the original trail ID from base64url
  const originalId = (() => {
    try {
      const padded = id.replace(/-/g, "+").replace(/_/g, "/");
      return atob(padded);
    } catch {
      return id;
    }
  })();

  useEffect(() => {
    // Load trail data from sessionStorage (keyed by URL-safe id)
    const stored = sessionStorage.getItem(`trail:${id}`);
    if (stored) {
      setTrail(JSON.parse(stored) as Trail);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    const checkSaved = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("saved_hikes")
        .select("trail_id")
        .eq("trail_id", originalId)
        .maybeSingle();

      setSaved(!!data);
    };

    checkSaved();
  }, [id]);

  const handleSave = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push("/auth");
      return;
    }

    if (saved) {
      await supabase
        .from("saved_hikes")
        .delete()
        .eq("user_id", user.id)
        .eq("trail_id", originalId);
      setSaved(false);
    } else if (trail) {
      await supabase.from("saved_hikes").insert({
        user_id: user.id,
        trail_id: originalId,
        trail_data: trail,
      });
      setSaved(true);
    }
  };

  const osmUrl = originalId.startsWith("osm:")
    ? `https://www.openstreetmap.org/${originalId.replace("osm:", "")}`
    : null;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  if (!trail) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <MapPin className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
          <h2 className="text-xl font-display text-foreground mb-2">Trail not found</h2>
          <p className="text-sm text-muted-foreground mb-6">
            This trail isn't available. Try searching for hikes first.
          </p>
          <Button asChild>
            <Link href="/plan">Plan a hike</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero image */}
      <div className="relative h-64 md:h-80 overflow-hidden">
        <img
          src={trail.image}
          alt={trail.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        {trail.image_attribution && (
          <div className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm rounded px-2 py-1">
            <p className="text-[10px] text-white/70">{trail.image_attribution}</p>
          </div>
        )}
        <div className="absolute bottom-6 left-6 right-6">
          <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium mb-3 ${difficultyBg[trail.difficulty]}`}>
            {trail.difficulty}
          </span>
          <h1 className="text-2xl md:text-3xl font-display text-white">{trail.name}</h1>
          <div className="flex items-center gap-1 text-white/80 text-sm mt-1">
            <MapPin className="h-3.5 w-3.5" />
            <span>{trail.location}</span>
          </div>
        </div>
      </div>

      <div className="px-6 py-8">
        <div className="container mx-auto max-w-3xl">
          {/* Back link */}
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to results
          </button>

          {/* Trail map or no-map fallback */}
          {trail.has_map && trail.waypoints && trail.waypoints.length > 0 ? (
            <div className="mb-8">
              <TrailMap waypoints={trail.waypoints} routePolyline={trail.route_polyline} className="h-[350px] shadow-card rounded-t-xl rounded-b-none" />
              <div className="bg-card border border-t-0 border-border rounded-b-xl shadow-card px-5 py-4">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">
                      This route is generated from OpenStreetMap data and may not reflect the actual hiking trail.
                      For accurate directions, verify with a local map or check the route on Google Maps.
                    </p>
                    {trail.waypoints.length >= 2 && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&origin=${trail.waypoints[0].lat},${trail.waypoints[0].lon}&destination=${trail.waypoints[trail.waypoints.length - 1].lat},${trail.waypoints[trail.waypoints.length - 1].lon}&travelmode=walking`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 mt-2 text-sm font-medium text-primary hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open walking directions on Google Maps
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mb-8 bg-card rounded-xl shadow-card p-6">
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="text-sm font-medium text-foreground mb-1">Map not available</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    We couldn't generate a map for this trail. You can check the route on Google Maps for accurate directions.
                  </p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trail.name + " " + trail.location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Search on Google Maps
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-card rounded-xl shadow-card p-4 text-center">
              <MapPin className="h-5 w-5 text-muted-foreground mx-auto mb-1" />
              <p className="text-lg font-display text-foreground">{trail.distance}</p>
              <p className="text-xs text-muted-foreground">Distance</p>
            </div>
            <div className="bg-card rounded-xl shadow-card p-4 text-center">
              <TrendingUp className="h-5 w-5 text-muted-foreground mx-auto mb-1" />
              <p className="text-lg font-display text-foreground">{trail.elevation}</p>
              <p className="text-xs text-muted-foreground">Elevation</p>
            </div>
            <div className="bg-card rounded-xl shadow-card p-4 text-center">
              <Clock className="h-5 w-5 text-muted-foreground mx-auto mb-1" />
              <p className="text-lg font-display text-foreground">{trail.duration}</p>
              <p className="text-xs text-muted-foreground">Duration</p>
            </div>
          </div>

          {/* Description */}
          <div className="bg-card rounded-xl shadow-card p-6 mb-6">
            <h2 className="font-display text-lg text-foreground mb-3">About this trail</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{trail.description}</p>
          </div>

          {/* Why it fits */}
          <div className="bg-primary/5 rounded-xl p-6 mb-6">
            <h2 className="font-display text-lg text-foreground mb-3">Why this trail fits</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{trail.why_fits}</p>
          </div>

          {/* Practical tips */}
          {trail.practical_tips && trail.practical_tips.length > 0 && (
            <div className="bg-card rounded-xl shadow-card p-6 mb-6">
              <h2 className="font-display text-lg text-foreground mb-3 flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-primary" />
                Practical tips
              </h2>
              <ul className="space-y-2">
                {trail.practical_tips.map((tip, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary mt-0.5">•</span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Safety notes */}
          {trail.safety_notes.length > 0 && (
            <div className="bg-card rounded-xl shadow-card p-6 mb-6">
              <h2 className="font-display text-lg text-foreground mb-3 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-accent" />
                Safety notes
              </h2>
              <ul className="space-y-2">
                {trail.safety_notes.map((note, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-accent mt-0.5">•</span>
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-3">
            <Button onClick={handleSave} variant={saved ? "secondary" : "default"}>
              <Bookmark className="h-4 w-4 mr-2" fill={saved ? "currentColor" : "none"} />
              {saved ? "Saved" : "Save hike"}
            </Button>
            {osmUrl && (
              <Button variant="outline" asChild>
                <a href={osmUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View on OpenStreetMap
                </a>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
