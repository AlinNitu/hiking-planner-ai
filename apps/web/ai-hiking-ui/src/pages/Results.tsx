import { useState } from "react";
import Navbar from "@/components/Navbar";
import TrailCard from "@/components/TrailCard";
import { sampleTrails } from "@/data/trails";
import { MapPin } from "lucide-react";

const Results = () => {
  const [saved, setSaved] = useState<string[]>([]);

  const toggleSave = (id: string) => {
    setSaved((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16 px-6">
        <div className="container mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-display text-foreground mb-3">
              Your recommended hikes
            </h1>
            <p className="text-muted-foreground font-body">
              We found 3 trails that match your preferences near Zurich, Switzerland.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
            {sampleTrails.map((trail) => (
              <TrailCard
                key={trail.id}
                trail={trail}
                onSave={toggleSave}
                saved={saved.includes(trail.id)}
              />
            ))}
          </div>

          {/* Map area */}
          <div className="bg-muted rounded-2xl h-64 flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <MapPin className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Trail overview map</p>
              <p className="text-xs mt-1">All 3 recommended trails shown</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Results;
