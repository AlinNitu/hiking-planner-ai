"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import TrailDetail from "@/components/TrailDetail";
import { MapPin } from "lucide-react";
import type { Trail } from "@/types";

export default function HikeDetailPage() {
  const params = useParams();
  const id = params.id as string;

  const [trail, setTrail] = useState<Trail | null>(null);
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
    const stored = sessionStorage.getItem(`trail:${id}`);
    if (stored) {
      setTrail(JSON.parse(stored) as Trail);
    }
    setLoading(false);
  }, [id]);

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
            This trail isn&apos;t available. Try searching for hikes first.
          </p>
          <Button asChild>
            <Link href="/plan">Plan a hike</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <TrailDetail trail={trail} trailId={originalId} />;
}
