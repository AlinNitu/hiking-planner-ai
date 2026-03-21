"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { MapPin, Clock, TrendingUp, Bookmark } from "lucide-react";
import type { Trail } from "@/types";

interface TrailCardProps {
  trail: Trail;
  onSave?: (id: string) => void;
  saved?: boolean;
}

const difficultyBadge: Record<Trail["difficulty"], string> = {
  Easy: "bg-primary/10 text-primary",
  Moderate: "bg-accent/10 text-accent",
  Challenging: "bg-destructive/10 text-destructive",
};

const TrailCard = ({ trail, onSave, saved }: TrailCardProps) => {
  const router = useRouter();

  // Use base64url-safe encoding for IDs that contain slashes/colons
  const urlSafeId = btoa(trail.id).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

  const openDetail = () => {
    sessionStorage.setItem(`trail:${urlSafeId}`, JSON.stringify(trail));
    router.push(`/hikes/${urlSafeId}`);
  };

  return (
    <div className="bg-card rounded-xl overflow-hidden shadow-card hover:shadow-card-hover hover:-translate-y-1 transition-all duration-300 group flex flex-col border border-border/40">
      <div className="relative h-52 overflow-hidden cursor-pointer" onClick={openDetail}>
        <img
          src={trail.image}
          alt={trail.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        {!trail.image_attribution && (
          <div className="absolute bottom-3 left-3 bg-black/50 backdrop-blur-sm rounded px-2 py-1">
            <p className="text-[10px] text-white/70">Illustrative photo</p>
          </div>
        )}
        <div className="absolute top-3 right-3">
          <button
            onClick={(e) => { e.stopPropagation(); onSave?.(trail.id); }}
            className={`p-2 rounded-full backdrop-blur-md transition-colors ${
              saved
                ? "bg-primary text-primary-foreground"
                : "bg-background/70 text-foreground hover:bg-background/90"
            }`}
          >
            <Bookmark className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
          </button>
        </div>
      </div>
      <div className="p-5 flex flex-col flex-1">
        <h3
          className="font-display text-xl text-card-foreground mb-1 cursor-pointer hover:text-primary transition-colors"
          onClick={openDetail}
        >
          {trail.name}
        </h3>
        <div className="flex items-center gap-1 text-muted-foreground text-sm mb-3">
          <MapPin className="h-3.5 w-3.5" />
          <span>{trail.location}</span>
        </div>
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-4">
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {trail.distance}
          </span>
          <span className="flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" /> {trail.elevation}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" /> {trail.duration}
          </span>
          <span className={`font-medium px-2 py-0.5 rounded-full text-xs ${difficultyBadge[trail.difficulty]}`}>
            {trail.difficulty}
          </span>
        </div>
        <p className="text-sm text-muted-foreground italic mb-4 flex-1">"{trail.why_fits}"</p>
        <Button variant="default" size="sm" onClick={() => onSave?.(trail.id)}>
          {saved ? "Saved" : "Save hike"}
        </Button>
      </div>
    </div>
  );
};

export default TrailCard;