from app.models.hike import Trail

TRAIL_CATALOG: list[Trail] = [
    Trail(
        id="lake-serene",
        name="Lake Serene Trail",
        location="Zurich, Switzerland",
        distance="9.8 km",
        elevation="720 m",
        duration="4 hours",
        difficulty="Moderate",
        image="/images/trail-alpine-lake.jpg",
        description=(
            "A stunning alpine lake surrounded by towering peaks, with "
            "crystal-clear turquoise waters and wildflower meadows along the trail."
        ),
        why_fits="Beautiful alpine lake views with moderate difficulty.",
        safety_notes=[
            "Check weather conditions before departure — afternoon thunderstorms are common in summer.",
            "Recommended start before 9 AM to ensure enough daylight for return.",
            "Trail sections near the lake can be slippery after rain.",
        ],
    ),
    Trail(
        id="emerald-falls",
        name="Emerald Falls Path",
        location="Interlaken, Switzerland",
        distance="6.2 km",
        elevation="380 m",
        duration="2.5 hours",
        difficulty="Easy",
        image="/images/trail-forest-waterfall.jpg",
        description=(
            "A peaceful forest walk leading to a cascading waterfall hidden "
            "among mossy rocks and ancient ferns."
        ),
        why_fits="A shorter, easier option with a stunning waterfall as the reward.",
        safety_notes=[
            "Trail is well-maintained and suitable for most fitness levels.",
            "Bring waterproof shoes — the path near the falls can be wet.",
            "Best visited in late morning when sunlight filters through the canopy.",
        ],
    ),
    Trail(
        id="sunset-ridge",
        name="Sunset Ridge Traverse",
        location="Lucerne, Switzerland",
        distance="14.5 km",
        elevation="1,120 m",
        duration="6 hours",
        difficulty="Challenging",
        image="/images/trail-mountain-sunset.jpg",
        description=(
            "An epic ridge walk offering 360-degree panoramic views, best "
            "experienced during golden hour for unforgettable sunset views."
        ),
        why_fits="A full-day challenge with the most dramatic mountain views in the region.",
        safety_notes=[
            "This is an exposed ridge — avoid in windy or stormy conditions.",
            "Start early to reach the summit before afternoon weather changes.",
            "Carry at least 2 liters of water and sun protection.",
        ],
    ),
    Trail(
        id="alpine-meadow",
        name="Alpine Meadow Loop",
        location="Grindelwald, Switzerland",
        distance="5.0 km",
        elevation="210 m",
        duration="2 hours",
        difficulty="Easy",
        image="/images/trail-alpine-lake.jpg",
        description=(
            "A gentle loop through wildflower meadows with views of the Eiger "
            "north face. Great for families and casual hikers."
        ),
        why_fits="An easy, short hike with stunning mountain views and minimal elevation gain.",
        safety_notes=[
            "Trail is suitable for all ages and fitness levels.",
            "Wear sun protection — the meadow is fully exposed.",
            "Cows graze in the area — keep a respectful distance.",
        ],
    ),
    Trail(
        id="gorge-trail",
        name="Aare Gorge Walk",
        location="Meiringen, Switzerland",
        distance="3.5 km",
        elevation="90 m",
        duration="1.5 hours",
        difficulty="Easy",
        image="/images/trail-forest-waterfall.jpg",
        description=(
            "Walk through a narrow limestone gorge carved over thousands of years, "
            "with turquoise water rushing below wooden walkways."
        ),
        why_fits="A short, easy walk with dramatic gorge scenery and waterfalls.",
        safety_notes=[
            "Walkways can be slippery when wet — wear grippy shoes.",
            "The gorge is shaded and cooler than outside temperatures.",
            "Not accessible in winter months (typically open May–October).",
        ],
    ),
    Trail(
        id="peak-ascent",
        name="Pilatus Summit Ascent",
        location="Lucerne, Switzerland",
        distance="11.0 km",
        elevation="1,400 m",
        duration="6 hours",
        difficulty="Challenging",
        image="/images/trail-mountain-sunset.jpg",
        description=(
            "A demanding climb to the top of Mount Pilatus with exposed sections, "
            "chains, and breathtaking views over Lake Lucerne."
        ),
        why_fits="The ultimate challenge for experienced hikers seeking panoramic summit views.",
        safety_notes=[
            "Exposed sections with chains — not suitable for those with vertigo.",
            "Check conditions: snow can linger on the upper trail into June.",
            "Bring layers — summit temperatures are significantly cooler.",
        ],
    ),
]

# Tag each trail with scenery keywords for filtering
TRAIL_SCENERY: dict[str, list[str]] = {
    "lake-serene": ["Lakes", "Mountain views", "Wildlife"],
    "emerald-falls": ["Waterfalls", "Forest"],
    "sunset-ridge": ["Mountain views"],
    "alpine-meadow": ["Mountain views", "Wildlife"],
    "gorge-trail": ["Waterfalls", "Forest"],
    "peak-ascent": ["Mountain views"],
}
