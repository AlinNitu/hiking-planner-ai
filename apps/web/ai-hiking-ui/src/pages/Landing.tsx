import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Compass, Map, Bookmark } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import heroImage from "@/assets/hero-landscape.jpg";
import trailAlpineLake from "@/assets/trail-alpine-lake.jpg";
import trailForestWaterfall from "@/assets/trail-forest-waterfall.jpg";
import trailMountainSunset from "@/assets/trail-mountain-sunset.jpg";

const Landing = () => {
  const steps = [
    { icon: Compass, title: "Describe your hike", description: "Tell us your location, available time, and what scenery you love." },
    { icon: Map, title: "AI finds the best trails", description: "Our AI matches you with trails that fit your preferences perfectly." },
    { icon: Bookmark, title: "Save your favorites", description: "Build your personal collection of dream hikes to explore." },
  ];

  const exampleHikes = [
    { name: "Alpine Lake Hike", image: trailAlpineLake, location: "Swiss Alps", difficulty: "Moderate" },
    { name: "Forest Waterfall Trail", image: trailForestWaterfall, location: "Interlaken", difficulty: "Easy" },
    { name: "Mountain Ridge Sunset", image: trailMountainSunset, location: "Lucerne", difficulty: "Challenging" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="relative h-[85vh] min-h-[600px] flex items-center justify-center overflow-hidden">
        <img
          src={heroImage}
          alt="Mountain landscape with alpine lake"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-foreground/40" />
        <div className="relative z-10 text-center px-6 max-w-3xl mx-auto animate-fade-up">
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display text-primary-foreground mb-6 leading-tight">
            Plan your perfect hike with AI
          </h1>
          <p className="text-lg md:text-xl text-primary-foreground/80 mb-10 font-body leading-relaxed">
            Tell us where you want to go and how much time you have. We'll suggest the best hikes for you.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button variant="hero" size="xl" asChild>
              <Link to="/planner">Plan a hike</Link>
            </Button>
            <Button variant="hero-outline" size="xl" className="border-primary-foreground/60 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" asChild>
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

      <Footer />
    </div>
  );
};

export default Landing;
