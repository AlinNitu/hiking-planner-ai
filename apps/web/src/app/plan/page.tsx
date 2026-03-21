"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin, Loader2 } from "lucide-react";
import { useLocationSearch, type LocationSuggestion } from "@/hooks/use-location-search";

const TrailMap = dynamic(() => import("@/components/TrailMap"), { ssr: false });

export default function Planner() {
  const router = useRouter();
  const [location, setLocation] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lon: number }>({ lat: 45.4444, lon: 25.5693 }); // Azuga default
  const [maxDrive, setMaxDrive] = useState("");
  const [time, setTime] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [freeText, setFreeText] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showSuggestions, setShowSuggestions] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const { suggestions, loading: searchLoading } = useLocationSearch(location);

  // Get user's location for the map preview
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setMapCenter({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        () => {} // silently fall back to Bucharest
      );
    }
  }, []);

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
    setCoords(null);
    setShowSuggestions(true);
    setErrors((prev) => { const { location: _, ...rest } = prev; return rest; });
  };

  const handleSubmit = () => {
    const newErrors: Record<string, string> = {};
    if (!location.trim()) newErrors.location = "Please enter a location.";
    if (!time) newErrors.time = "Please select how much time you have.";

    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    const params = new URLSearchParams();
    params.set("location", location.trim());
    params.set("time", time);
    if (difficulty) params.set("difficulty", difficulty);
    if (maxDrive) params.set("max_drive_km", maxDrive);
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
              Tell us where you want to go, how much time you have, and describe your ideal hike. The more details you share, the better our recommendations.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
            {/* Form */}
            <div className="lg:col-span-3 order-1">
              <div className="bg-card rounded-2xl shadow-card p-6 sm:p-8 space-y-6">
                {/* Location */}
                <div className="space-y-2">
                  <Label htmlFor="location" className="text-sm font-medium text-foreground">
                    Where do you want to hike?
                  </Label>
                  <div className="relative" ref={wrapperRef}>
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground z-10" />
                    <Input
                      id="location"
                      placeholder="Azuga, Romania"
                      value={location}
                      onChange={(e) => handleLocationChange(e.target.value)}
                      onFocus={() => { if (suggestions.length) setShowSuggestions(true); }}
                      autoComplete="off"
                      className={`pl-10 ${errors.location ? "border-destructive" : ""}`}
                    />
                    {searchLoading && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground animate-spin" />
                    )}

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

                {/* Max drive distance */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">
                    Max drive from location <span className="text-muted-foreground font-normal">(optional)</span>
                  </Label>
                  <Select value={maxDrive} onValueChange={setMaxDrive}>
                    <SelectTrigger>
                      <SelectValue placeholder="Hike starts from this location" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">Within 10 km</SelectItem>
                      <SelectItem value="20">Within 20 km</SelectItem>
                      <SelectItem value="30">Within 30 km</SelectItem>
                      <SelectItem value="50">Within 50 km</SelectItem>
                      <SelectItem value="100">Within 100 km</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Available time */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">How much time do you have?</Label>
                  <Select value={time} onValueChange={(v) => { setTime(v); setErrors((prev) => { const { time: _, ...rest } = prev; return rest; }); }}>
                    <SelectTrigger className={errors.time ? "border-destructive" : ""}>
                      <SelectValue placeholder="Select duration" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2h">Up to 2 hours</SelectItem>
                      <SelectItem value="4h">Up to 4 hours</SelectItem>
                      <SelectItem value="6h">Up to 6 hours</SelectItem>
                      <SelectItem value="full">Full day</SelectItem>
                    </SelectContent>
                  </Select>
                  {errors.time && <p className="text-sm text-destructive">{errors.time}</p>}
                </div>

                {/* Describe your ideal hike — the main input */}
                <div className="space-y-2">
                  <Label htmlFor="free-text" className="text-sm font-medium text-foreground">
                    Describe your ideal hike <span className="text-muted-foreground font-normal">(write in your preferred language and we'll reply in it)</span>
                  </Label>
                  <textarea
                    id="free-text"
                    placeholder="e.g. I want a moderate hike to a peak with great views, starting and ending in Azuga. I'd prefer a trail that's not too exposed. What's the best option?"
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  />
                </div>

                {/* Difficulty — optional */}
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">
                    Difficulty <span className="text-muted-foreground font-normal">(optional)</span>
                  </Label>
                  <div className="flex gap-3">
                    {["Easy", "Moderate", "Challenging"].map((d) => (
                      <button
                        key={d}
                        onClick={() => setDifficulty(difficulty === d ? "" : d)}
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
                </div>

                <Button size="lg" className="w-full" onClick={handleSubmit}>
                  Find my hike
                </Button>
              </div>
            </div>

            {/* Map preview */}
            <div className="lg:col-span-2 order-3 lg:order-2">
              <div className="rounded-2xl overflow-hidden h-[300px] lg:h-full lg:min-h-[400px] shadow-card">
                <TrailMap
                  waypoints={[{
                    name: coords ? location : "Your location",
                    lat: coords ? coords.lat : mapCenter.lat,
                    lon: coords ? coords.lon : mapCenter.lon,
                  }]}
                  className="h-full"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
