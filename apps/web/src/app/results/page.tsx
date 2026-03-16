"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import TrailCard from "@/components/TrailCard";
import { sampleTrails } from "@/data/trails";
import { MapPin } from "lucide-react";
import { supabase } from "@/lib/supabase";

function ResultsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [saved, setSaved] = useState<string[]>([]);

  const location = searchParams.get("location");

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
      const trail = sampleTrails.find((t) => t.id === id);
      if (!trail) return;

      await supabase.from("saved_hikes").insert({
        user_id: user.id,
        trail_id: id,
        trail_data: trail,
      });

      setSaved((prev) => [...prev, id]);
    }
  };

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
                ? `We found ${sampleTrails.length} trails that match your preferences near ${location}.`
                : `We found ${sampleTrails.length} trails that match your preferences.`}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
            {sampleTrails.map((trail) => (
              <TrailCard
                key={trail.id}
                trail={trail}
                onSave={handleSave}
                saved={saved.includes(trail.id)}
              />
            ))}
          </div>

          {/* Map placeholder */}
          <div className="bg-muted rounded-2xl h-64 flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <MapPin className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Trail overview map</p>
              <p className="text-xs mt-1">All {sampleTrails.length} recommended trails shown</p>
            </div>
          </div>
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