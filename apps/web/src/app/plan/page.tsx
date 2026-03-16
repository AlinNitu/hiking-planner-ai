"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MapPin } from "lucide-react";

const sceneryOptions = ["Lakes", "Waterfalls", "Forest", "Mountain views", "Wildlife"];

export default function Planner() {
  const router = useRouter();
  const [location, setLocation] = useState("");
  const [time, setTime] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [scenery, setScenery] = useState<string[]>([]);

  const toggleScenery = (item: string) => {
    setScenery((prev) =>
      prev.includes(item) ? prev.filter((s) => s !== item) : [...prev, item]
    );
  };

  const handleSubmit = () => {
    const params = new URLSearchParams();
    if (location) params.set("location", location);
    if (time) params.set("time", time);
    if (difficulty) params.set("difficulty", difficulty);
    if (scenery.length) params.set("scenery", scenery.join(","));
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
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      id="location"
                      placeholder="Zurich, Switzerland"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Available time</Label>
                  <Select value={time} onValueChange={setTime}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select duration" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="2h">2 hours</SelectItem>
                      <SelectItem value="4h">4 hours</SelectItem>
                      <SelectItem value="6h">6 hours</SelectItem>
                      <SelectItem value="full">Full day</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Difficulty</Label>
                  <div className="flex gap-3">
                    {["Easy", "Moderate", "Challenging"].map((d) => (
                      <button
                        key={d}
                        onClick={() => setDifficulty(d)}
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

                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground">Scenery preferences</Label>
                  <div className="flex flex-wrap gap-2">
                    {sceneryOptions.map((item) => (
                      <button
                        key={item}
                        onClick={() => toggleScenery(item)}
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
