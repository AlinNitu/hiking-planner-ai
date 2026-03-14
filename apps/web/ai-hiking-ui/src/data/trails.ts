import trailAlpineLake from "@/assets/trail-alpine-lake.jpg";
import trailForestWaterfall from "@/assets/trail-forest-waterfall.jpg";
import trailMountainSunset from "@/assets/trail-mountain-sunset.jpg";

export interface Trail {
  id: string;
  name: string;
  location: string;
  distance: string;
  elevation: string;
  duration: string;
  difficulty: "Easy" | "Moderate" | "Challenging";
  image: string;
  description: string;
  whyFits: string;
  safetyNotes: string[];
}

export const sampleTrails: Trail[] = [
  {
    id: "lake-serene",
    name: "Lake Serene Trail",
    location: "Zurich, Switzerland",
    distance: "9.8 km",
    elevation: "720 m",
    duration: "4 hours",
    difficulty: "Moderate",
    image: trailAlpineLake,
    description: "A stunning alpine lake surrounded by towering peaks, with crystal-clear turquoise waters and wildflower meadows along the trail.",
    whyFits: "This trail matches your requested duration and offers beautiful alpine lake views with moderate difficulty.",
    safetyNotes: [
      "Check weather conditions before departure — afternoon thunderstorms are common in summer.",
      "Recommended start before 9 AM to ensure enough daylight for return.",
      "Trail sections near the lake can be slippery after rain.",
    ],
  },
  {
    id: "emerald-falls",
    name: "Emerald Falls Path",
    location: "Interlaken, Switzerland",
    distance: "6.2 km",
    elevation: "380 m",
    duration: "2.5 hours",
    difficulty: "Easy",
    image: trailForestWaterfall,
    description: "A peaceful forest walk leading to a cascading waterfall hidden among mossy rocks and ancient ferns.",
    whyFits: "A shorter, easier option that still delivers breathtaking scenery with a stunning waterfall as the reward.",
    safetyNotes: [
      "Trail is well-maintained and suitable for most fitness levels.",
      "Bring waterproof shoes — the path near the falls can be wet.",
      "Best visited in late morning when sunlight filters through the canopy.",
    ],
  },
  {
    id: "sunset-ridge",
    name: "Sunset Ridge Traverse",
    location: "Lucerne, Switzerland",
    distance: "14.5 km",
    elevation: "1,120 m",
    duration: "6 hours",
    difficulty: "Challenging",
    image: trailMountainSunset,
    description: "An epic ridge walk offering 360-degree panoramic views, best experienced during golden hour for unforgettable sunset views.",
    whyFits: "For the adventurous hiker seeking a full-day challenge with the most dramatic mountain views in the region.",
    safetyNotes: [
      "This is an exposed ridge — avoid in windy or stormy conditions.",
      "Start early to reach the summit before afternoon weather changes.",
      "Carry at least 2 liters of water and sun protection.",
    ],
  },
];
