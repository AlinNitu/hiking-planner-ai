import { Link } from "react-router-dom";
import { Mountain } from "lucide-react";

const Footer = () => {
  return (
    <footer className="border-t border-border bg-muted/30 mt-24">
      <div className="container mx-auto px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Mountain className="h-5 w-5 text-primary" />
              <span className="font-display text-lg text-foreground">AI Hike Planner</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Your personal AI hiking assistant. Discover trails tailored to your preferences.
            </p>
          </div>
          <div>
            <h4 className="font-body font-semibold text-sm text-foreground mb-4">Explore</h4>
            <div className="flex flex-col gap-2">
              <Link to="/planner" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Plan a Hike</Link>
              <Link to="/results" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Browse Trails</Link>
              <Link to="/saved" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Saved Hikes</Link>
            </div>
          </div>
          <div>
            <h4 className="font-body font-semibold text-sm text-foreground mb-4">About</h4>
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted-foreground">How it works</span>
              <span className="text-sm text-muted-foreground">Privacy</span>
              <span className="text-sm text-muted-foreground">Terms</span>
            </div>
          </div>
        </div>
        <div className="mt-10 pt-6 border-t border-border text-center">
          <p className="text-xs text-muted-foreground">© 2026 AI Hike Planner. Built with love for the trails.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
