"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Loader2 } from "lucide-react";
import { useLocationSearch, type LocationSuggestion } from "@/hooks/use-location-search";

const sceneryOptions = ["Lakes", "Waterfalls", "Forest", "Mountain views", "Wildlife"];

export default function Planner() {
  const router = useRouter();
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [time, setTime] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [scenery, setScenery] = useState<string[]>([]);
  const [freeText, setFreeText] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const { suggestions, loading: searchLoading } = useLocationSearch(location);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const selectSuggestion = (s: LocationSuggestion) => {
    setLocation(s.label);
    setCoords({ lat: s.lat, lon: s.lon });
    setShowSuggestions(false);
    setErrors((prev) => { const { location: _, ...rest } = prev; return rest; });
  };

  const handleLocationChange = (value: string) => {
    setLocation(value);
    setCoords(null); // clear coords when user edits manually
    setShowSuggestions(true);
    setErrors((prev) => { const { location: _, ...rest } = prev; return rest; });
  };

  const toggleScenery = (item: string) => {
    setScenery((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  };

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!location.trim()) newErrors.location = "Please enter a location.";
    if (!time) newErrors.time = "Please select a duration.";
    if (!difficulty) newErrors.difficulty = "Please choose a difficulty.";
    if (!scenery.length) newErrors.scenery = "Please pick at least one scenery preference.";

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    const params = new URLSearchParams();
    params.set("location", location.trim());
    params.set("time", time);
    params.set("difficulty", difficulty);
    params.set("scenery", scenery.join(","));
    if (freeText.trim()) params.set("free_text", freeText.trim());
    if (coords) {
      params.set("lat", coords.lat.toString());
      params.set("lon", coords.lon.toString());
    }
    router.push(`/results?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="pt-8 pb-16 px-6">
        <div className="container mx-auto max-w-5xl">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-4xl font-display text-foreground mb-3">
              Plan your hike
            </h1>
            <p className="text-muted-foreground font-body">
              Tell us what you're looking for and we'll find the perfect trail.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* Form */}
            <div className="lg:col-span-3">
              <div className="bg-card rounded-2xl shadow-card p-8 space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium text-foreground">Location</Label>
                  <div className="relative" ref={wrapperRef}>
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                    <Input
                      id="location"
                      placeholder="Zurich, Switzerland"
                      value={location}
                      onChange={(e) => handleLocationChange(e.target.value)}
                      onFocus={() => { if (suggestions.length) setShowSuggestions(true); }}
                      autoComplete="off"
                      className={`pl-10 ${errors.location ? "border-destructive" : ""}`}
                    />
                    {searchLoading && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground animate-spin" />
                    )}

                    {/* Suggestions dropdown */}
                    {showSuggestions && suggestions.length > 0 && (
                      <ul className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border border-border rounded-lg shadow-lg overflow-hidden">
                        {suggestions.map((s, i) => (
                          <li key={i}>
                            <button
                              type="button"
                              className="w-full text-left px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors flex items-center gap-2"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => selectSuggestion(s)}
                            >
                              <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                              {s.label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  {errors.location && <p className="text-sm text-destructive">{errors.location}</p>}
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Available time</Label>
                  <Select value={time} onValueChange={(v) => { setTime(v); setErrors((prev) => { const { time: _, ...rest } = prev; return rest; }); }}>
                    <SelectTrigger className={errors.time ? "border-destructive" : ""}>
                      <SelectValue placeholder="Select duration" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2h">2 hours</SelectItem>
                      <SelectItem value="4h">4 hours</SelectItem>
                      <SelectItem value="6h">6 hours</SelectItem>
                      <SelectItem value="full">Full day</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.time && <p className="text-sm text-destructive">{errors.time}</p>}
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Difficulty</Label>
                  <div className="flex gap-3">
                    {["Easy", "Moderate", "Challenging"].map((d) => (
                      <button
                        key={d}
                        onClick={() => { setDifficulty(d); setErrors((prev) => { const { difficulty: _, ...rest } = prev; return rest; }); }}
                        className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 border ${
                          difficulty === d
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border hover:border-primary/40"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                  {errors.difficulty && <p className="text-sm text-destructive">{errors.difficulty}</p>}
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Scenery preferences</Label>
                  <div className="flex flex-wrap gap-2">
                    {sceneryOptions.map((item) => (
                      <button
                        key={item}
                        onClick={() => { toggleScenery(item); setErrors((prev) => { const { scenery: _, ...rest } = prev; return rest; }); }}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 border ${
                          scenery.includes(item)
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border hover:border-primary/40"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  {errors.scenery && <p className="text-sm text-destructive">{errors.scenery}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="free-text" className="text-sm font-medium text-foreground">
                    Anything else? <span className="text-muted-foreground font-normal">(optional)</span>
                  </Label>
                  <textarea
                    id="free-text"
                    placeholder="e.g. I want a photogenic trail with a great viewpoint, not too exposed..."
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    rows={3}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  />
                </div>

                <Button size="lg" className="w-full" onClick={handleSubmit}>
                  Plan my hike
                </Button>
              </div>
            </div>

            {/* Map placeholder */}
            <div className="lg:col-span-2 hidden lg:block">
              <div className="bg-muted rounded-2xl h-full min-h-[400px] flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <MapPin className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="text-sm">Map preview</p>
                  <p className="text-xs mt-1">Enter a location to see the area</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}