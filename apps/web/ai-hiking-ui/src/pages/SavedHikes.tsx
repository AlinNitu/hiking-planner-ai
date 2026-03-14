import { useState } from "react";
import Navbar from "@/components/Navbar";
import TrailCard from "@/components/TrailCard";
import { sampleTrails } from "@/data/trails";
import { Bookmark } from "lucide-react";

const SavedHikes = () => {
  const [saved, setSaved] = useState<string[]>(sampleTrails.map((t) => t.id));

  const toggleSave = (id: string) => {
    setSaved((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  };

  const savedTrails = sampleTrails.filter((t) => saved.includes(t.id));

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16 px-6">
        <div className="container mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-display text-foreground mb-3">
              Saved hikes
            </h1>
            <p className="text-muted-foreground font-body">
              Your personal collection of hiking trails.
            </p>
          </div>

          {savedTrails.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedTrails.map((trail) => (
                <TrailCard
                  key={trail.id}
                  trail={trail}
                  onSave={toggleSave}
                  saved={saved.includes(trail.id)}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-20">
              <Bookmark className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
              <p className="text-muted-foreground">No saved hikes yet. Start planning to discover trails!</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SavedHikes;
