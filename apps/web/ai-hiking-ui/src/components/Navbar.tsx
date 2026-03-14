import { Link } from "react-router-dom";
import { Mountain } from "lucide-react";

const Navbar = () => {
  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-border">
      <div className="container mx-auto px-6 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <Mountain className="h-6 w-6 text-primary" />
          <span className="font-display text-xl text-foreground">AI Hike Planner</span>
        </Link>
        <div className="hidden md:flex items-center gap-8">
          <Link to="/planner" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
            Plan a Hike
          </Link>
          <Link to="/saved" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors">
            Saved Hikes
          </Link>
        </div>
        <div className="md:hidden">
          <Link to="/planner" className="text-sm font-medium text-primary">
            Plan a Hike
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
