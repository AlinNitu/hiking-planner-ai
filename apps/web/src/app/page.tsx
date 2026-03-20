import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Compass, Map, Bookmark } from "lucide-react";

const steps = [
  { icon: Compass, title: "Describe your ideal hike", description: "Pick a location, set your available time, and describe what you're looking for in your own words." },
  { icon: Map, title: "AI recommends the best trails", description: "Our AI finds real trails that match your preferences, with maps, elevation profiles, and practical tips." },
  { icon: Bookmark, title: "Save and explore", description: "Save your favorite recommendations and ask follow-up questions about any trail." },
];

const exampleHikes = [
  { name: "Alpine Lake Hike", image: "/images/trail-alpine-lake.jpg", location: "Swiss Alps", difficulty: "Moderate" },
  { name: "Forest Waterfall Trail", image: "/images/trail-forest-waterfall.jpg", location: "Interlaken", difficulty: "Easy" },
  { name: "Mountain Ridge Sunset", image: "/images/trail-mountain-sunset.jpg", location: "Lucerne", difficulty: "Challenging" },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <section className="relative h-[85vh] min-h-[600px] flex items-center justify-center overflow-hidden">
        <img
          src="/images/hero-landscape.jpg"
          alt="Mountain landscape with alpine lake"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-foreground/40" />
        <div className="relative z-10 text-center px-6 max-w-3xl mx-auto animate-fade-up">
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display text-primary-foreground mb-6 leading-tight">
            Plan your perfect hike with AI
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/80 mb-10 font-body leading-relaxed">
            No more scrolling through endless trail lists. Just describe what you want, and let AI do the searching.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button variant="hero" size="xl" asChild>
              <Link href="/plan">Plan a hike</Link>
            </Button>
            <Button
              variant="hero-outline"
              size="xl"
              className="border-primary-foreground/60 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"
              asChild
            >
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-24 px-6">
        <div className="container mx-auto max-w-4xl">
          <h2 className="text-3xl md:text-4xl font-display text-center text-foreground mb-16">
            How it works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {steps.map((step, i) => (
              <div key={i} className="text-center">
                <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-5">
                  <step.icon className="h-7 w-7 text-primary" />
                </div>
                <h3 className="font-display text-xl text-foreground mb-2">{step.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Example hikes */}
      <section className="py-24 px-6 bg-muted/30">
        <div className="container mx-auto max-w-5xl">
          <h2 className="text-3xl md:text-4xl font-display text-center text-foreground mb-16">
            Example hikes
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {exampleHikes.map((hike) => (
              <div key={hike.name} className="bg-card rounded-xl overflow-hidden shadow-card hover:shadow-card-hover transition-all duration-300 group">
                <div className="h-56 overflow-hidden">
                  <img
                    src={hike.image}
                    alt={hike.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                </div>
                <div className="p-5">
                  <h3 className="font-display text-lg text-card-foreground mb-1">{hike.name}</h3>
                  <p className="text-sm text-muted-foreground">{hike.location} · {hike.difficulty}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
