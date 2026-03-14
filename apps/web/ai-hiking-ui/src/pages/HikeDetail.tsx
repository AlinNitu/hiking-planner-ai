import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MapPin, TrendingUp, Clock, Shield, Sun, Bookmark, ArrowLeft } from "lucide-react";
import Navbar from "@/components/Navbar";
import { sampleTrails } from "@/data/trails";

const HikeDetail = () => {
  const { id } = useParams();
  const trail = sampleTrails.find((t) => t.id === id);

  if (!trail) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="pt-24 text-center">
          <p className="text-muted-foreground">Trail not found.</p>
          <Button variant="outline" className="mt-4" asChild>
            <Link to="/results">Back to results</Link>
          </Button>
        </div>
      </div>
    );
  }

  const difficultyColor = {
    Easy: "text-primary",
    Moderate: "text-accent",
    Challenging: "text-destructive",
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero image */}
      <div className="relative h-[50vh] min-h-[350px]">
        <img src={trail.image} alt={trail.name} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 to-transparent" />
        <div className="absolute bottom-8 left-6 right-6">
          <div className="container mx-auto max-w-4xl">
            <Link to="/results" className="inline-flex items-center gap-1 text-sm text-primary-foreground/80 hover:text-primary-foreground mb-3 transition-colors">
              <ArrowLeft className="h-4 w-4" /> Back to results
            </Link>
            <h1 className="text-3xl md:text-5xl font-display text-primary-foreground">{trail.name}</h1>
            <p className="text-primary-foreground/70 mt-1 flex items-center gap-1">
              <MapPin className="h-4 w-4" /> {trail.location}
            </p>
          </div>
        </div>
      </div>

      <div className="px-6 py-12">
        <div className="container mx-auto max-w-4xl">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-12">
            {[
              { icon: MapPin, label: "Distance", value: trail.distance },
              { icon: TrendingUp, label: "Elevation", value: trail.elevation },
              { icon: Clock, label: "Duration", value: trail.duration },
              { icon: Shield, label: "Difficulty", value: trail.difficulty, color: difficultyColor[trail.difficulty] },
            ].map((stat) => (
              <div key={stat.label} className="bg-card rounded-xl p-5 shadow-card text-center">
                <stat.icon className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
                <p className="text-xs text-muted-foreground mb-1">{stat.label}</p>
                <p className={`font-semibold text-lg ${stat.color || "text-card-foreground"}`}>{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Map placeholder */}
          <div className="bg-muted rounded-2xl h-64 flex items-center justify-center mb-12">
            <div className="text-center text-muted-foreground">
              <MapPin className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm">Trail route map</p>
            </div>
          </div>

          {/* AI explanation */}
          <div className="bg-primary/5 border border-primary/10 rounded-2xl p-8 mb-8">
            <h2 className="font-display text-2xl text-foreground mb-4">Why this hike fits your request</h2>
            <p className="text-muted-foreground leading-relaxed">{trail.whyFits}</p>
            <p className="text-muted-foreground leading-relaxed mt-3">{trail.description}</p>
          </div>

          {/* Safety notes */}
          <div className="bg-card rounded-2xl shadow-card p-8 mb-8">
            <h2 className="font-display text-2xl text-foreground mb-4 flex items-center gap-2">
              <Sun className="h-5 w-5 text-accent" /> Safety notes
            </h2>
            <ul className="space-y-3">
              {trail.safetyNotes.map((note, i) => (
                <li key={i} className="flex gap-3 text-muted-foreground text-sm leading-relaxed">
                  <span className="text-accent mt-0.5">•</span>
                  {note}
                </li>
              ))}
            </ul>
          </div>

          <Button size="lg" className="w-full md:w-auto">
            <Bookmark className="h-4 w-4 mr-2" /> Save this hike
          </Button>
        </div>
      </div>
    </div>
  );
};

export default HikeDetail;
