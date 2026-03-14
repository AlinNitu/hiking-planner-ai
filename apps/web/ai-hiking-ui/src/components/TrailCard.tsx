import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MapPin, Clock, TrendingUp, Bookmark } from "lucide-react";
import type { Trail } from "@/data/trails";

interface TrailCardProps {
  trail: Trail;
  onSave?: (id: string) => void;
  saved?: boolean;
}

const TrailCard = ({ trail, onSave, saved }: TrailCardProps) => {
  const difficultyColor = {
    Easy: "text-primary",
    Moderate: "text-accent",
    Challenging: "text-destructive",
  };

  return (
    <div className="bg-card rounded-xl overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-300 group">
      <div className="relative h-52 overflow-hidden">
        <img
          src={trail.image}
          alt={trail.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute top-3 right-3">
          <button
            onClick={() => onSave?.(trail.id)}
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
      <div className="p-5">
        <h3 className="font-display text-xl text-card-foreground mb-1">{trail.name}</h3>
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
          <span className={`font-medium ${difficultyColor[trail.difficulty]}`}>
            {trail.difficulty}
          </span>
        </div>
        <p className="text-sm text-muted-foreground italic mb-4">"{trail.whyFits}"</p>
        <div className="flex gap-2">
          <Button variant="default" size="sm" onClick={() => onSave?.(trail.id)}>
            {saved ? "Saved" : "Save hike"}
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link to={`/hike/${trail.id}`}>View details</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TrailCard;
