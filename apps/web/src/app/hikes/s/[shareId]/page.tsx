"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import TrailDetail from "@/components/TrailDetail";
import { MapPin, Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Trail } from "@/types";

export default function SharedHikePage() {
  const params = useParams();
  const shareId = params.shareId as string;

  const [trail, setTrail] = useState<Trail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const fetchShared = async () => {
      const { data, error } = await supabase
        .from("shared_hikes")
        .select("trail_data")
        .eq("id", shareId)
        .maybeSingle();

      if (error || !data) {
        setNotFound(true);
      } else {
        const trailData = data.trail_data as Trail;
        setTrail(trailData);
      }
      setLoading(false);
    };

    fetchShared();
  }, [shareId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-3" />
          <p className="text-sm">Loading shared hike...</p>
        </div>
      </div>
    );
  }

  if (notFound || !trail) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-6">
        <div className="text-center">
          <MapPin className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
          <h2 className="text-xl font-display text-foreground mb-2">Hike not found</h2>
          <p className="text-sm text-muted-foreground mb-6">
            This shared link is no longer available or may have expired.
          </p>
          <Button asChild>
            <Link href="/plan">Plan a hike</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <TrailDetail trail={trail} trailId={trail.id} />;
}
