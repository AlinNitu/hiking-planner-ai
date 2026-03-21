import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Compass, Map, Bookmark, MessageCircle } from "lucide-react";

const steps = [
  { icon: Compass, title: "Describe your ideal hike", description: "Pick a location, set your available time, and describe what you're looking for in your own words." },
  { icon: Map, title: "AI recommends the best trails", description: "Our AI finds real trails that match your preferences, with maps, elevation profiles, and practical tips." },
  { icon: Bookmark, title: "Save and explore", description: "Save your favorite recommendations and ask follow-up questions about any trail." },
];

const exampleQueries = [
  {
    query: "Easy family hike near Sinaia, max 3 hours, kid-friendly with a waterfall",
    trailName: "Sinaia – Cascada Urlătoarea",
    difficulty: "Easy",
    distance: "~5 km",
    duration: "~2 hours",
    description: "A gentle forest walk leading to one of Romania's most accessible waterfalls, perfect for families with children.",
  },
  {
    query: "I want a hike with great views from Azuga. What is the most accessible peak where I can see the Bucegi Mountains?",
    trailName: "Azuga – Clăbucetul Taurului – Azuga",
    difficulty: "Moderate",
    distance: "~10 km",
    duration: "~5 hours",
    description: "One of the most accessible summits from Azuga, offering a stunning panorama over the Bucegi massif, the Prahova Valley, and the surrounding ridges.",
  },
  {
    query: "A scenic day hike in the Dolomites with dramatic rock formations and alpine views, starting from a rifugio",
    trailName: "Rifugio Auronzo – Tre Cime di Lavaredo Loop",
    difficulty: "Moderate",
    distance: "~10 km",
    duration: "~4 hours",
    description: "One of the most iconic hikes in the Alps. The loop around the Tre Cime offers jaw-dropping views of towering limestone spires and vast alpine meadows.",
  },
];

const difficultyColor: Record<string, string> = {
  Easy: "text-primary",
  Moderate: "text-accent",
  Challenging: "text-destructive",
};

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

      {/* Example queries */}
      <section className="py-24 px-6 bg-muted/30">
        <div className="container mx-auto max-w-3xl">
          <h2 className="text-3xl md:text-4xl font-display text-center text-foreground mb-4">
            See what our AI can do
          </h2>
          <p className="text-center text-muted-foreground mb-16">
            Real examples of what you can ask — and what you get back.
          </p>
          <div className="space-y-6">
            {exampleQueries.map((example, i) => (
              <div key={i} className="bg-card rounded-xl shadow-card overflow-hidden">
                {/* Query */}
                <div className="px-6 pt-5 pb-4 border-b border-border">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                      <MessageCircle className="h-4 w-4 text-primary" />
                    </div>
                    <p className="text-sm text-foreground italic leading-relaxed">"{example.query}"</p>
                  </div>
                </div>
                {/* Result */}
                <div className="px-6 py-5">
                  <h3 className="font-display text-lg text-foreground mb-1">{example.trailName}</h3>
                  <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mb-3">
                    <span className={`font-medium ${difficultyColor[example.difficulty]}`}>{example.difficulty}</span>
                    <span>{example.distance}</span>
                    <span>{example.duration}</span>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">{example.description}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-12">
            <Button size="lg" asChild>
              <Link href="/plan">Try it yourself</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}