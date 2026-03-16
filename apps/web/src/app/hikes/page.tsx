"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import TrailCard from "@/components/TrailCard";
import { Bookmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import type { Trail } from "@/types";

export default function SavedHikes() {
  const [trails, setTrails] = useState<Trail[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSaved = async () => {
      const { data } = await supabase
        .from("saved_hikes")
        .select("trail_id, trail_data")
        .order("created_at", { ascending: false });

      setTrails((data ?? []).map((row) => row.trail_data as Trail));
      setLoading(false);
    };

    fetchSaved();
  }, []);

  const handleUnsave = async (id: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from("saved_hikes")
      .delete()
      .eq("user_id", user.id)
      .eq("trail_id", id);

    setTrails((prev) => prev.filter((t) => t.id !== id));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading your hikes…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-8 pb-16 px-6">
        <div className="container mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-display text-foreground mb-3">
              Saved hikes
            </h1>
            <p className="text-muted-foreground font-body">
              Your personal collection of hiking trails.
            </p>
          </div>

          {trails.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trails.map((trail) => (
                <TrailCard
                  key={trail.id}
                  trail={trail}
                  onSave={handleUnsave}
                  saved={true}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-20">
              <Bookmark className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground mb-6">
                No saved hikes yet. Start planning to discover trails!
              </p>
              <Button asChild>
                <Link href="/plan">Plan a hike</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}