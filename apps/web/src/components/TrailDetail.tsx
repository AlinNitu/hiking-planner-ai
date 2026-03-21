"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import ElevationProfile from "@/components/ElevationProfile";
import WeatherForecast from "@/components/WeatherForecast";
import { Input } from "@/components/ui/input";
import {
  MapPin,
  Clock,
  TrendingUp,
  Bookmark,
  ArrowLeft,
  AlertTriangle,
  Lightbulb,
  ExternalLink,
  MessageCircle,
  Send,
  Loader2,
  Share2,
  Check,
  Route,
  CableCar,
  Plus,
  Flag,
} from "lucide-react";
import { nanoid } from "nanoid";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/lib/supabase";
import { fetchAPI } from "@/lib/api-client";
import type { Trail, QAEntry, TrailAskResponse } from "@/types";

const TrailMap = dynamic(() => import("@/components/TrailMap"), { ssr: false });

const difficultyBg: Record<Trail["difficulty"], string> = {
  Easy: "bg-primary/10 text-primary",
  Moderate: "bg-accent/10 text-accent",
  Challenging: "bg-destructive/10 text-destructive",
};

interface TrailDetailProps {
  trail: Trail;
  trailId: string; // original trail ID for save/unsave
}

export default function TrailDetail({ trail, trailId }: TrailDetailProps) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [shareState, setShareState] = useState<"idle" | "sharing" | "copied">("idle");
  const [reportMapIssue, setReportMapIssue] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  // Check if already saved
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("saved_hikes")
        .select("trail_id")
        .eq("trail_id", trailId)
        .maybeSingle();
      setSaved(!!data);
    })();
  }, [trailId]);

  const handleSave = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push("/auth");
      return;
    }

    if (saved) {
      await supabase
        .from("saved_hikes")
        .delete()
        .eq("user_id", user.id)
        .eq("trail_id", trailId);
      setSaved(false);
    } else {
      await supabase.from("saved_hikes").insert({
        user_id: user.id,
        trail_id: trailId,
        trail_data: trail,
      });
      setSaved(true);
    }
  };

  const handleShare = async () => {
    setShareState("sharing");
    try {
      const shareId = nanoid(8);
      const { data: { user } } = await supabase.auth.getUser();

      const { error } = await supabase.from("shared_hikes").insert({
        id: shareId,
        trail_data: trail,
        created_by: user?.id ?? null,
      });

      if (error) throw error;

      const url = `${window.location.origin}/hikes/s/${shareId}`;

      if (navigator.share) {
        await navigator.share({
          title: trail.name,
          text: `Check out this hike: ${trail.name} (${trail.distance}, ${trail.difficulty})`,
          url,
        });
        setShareState("idle");
      } else {
        await navigator.clipboard.writeText(url);
        setShareState("copied");
        setTimeout(() => setShareState("idle"), 3000);
      }
    } catch {
      setShareState("idle");
    }
  };

  const osmUrl = trailId.startsWith("osm:")
    ? `https://www.openstreetmap.org/${trailId.replace("osm:", "")}`
    : null;

  return (
    <div className="min-h-screen bg-background">
      {/* Hero image */}
      <div className="relative h-64 md:h-80 overflow-hidden bg-muted">
        <img
          src={trail.image}
          alt={trail.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute top-3 left-3 bg-black/50 backdrop-blur-sm rounded px-2 py-1">
          <p className="text-[10px] text-white/70">
            {trail.image_attribution || "Illustrative photo — not from this trail"}
          </p>
        </div>
        <div className="absolute bottom-6 left-6 right-6">
          <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium mb-3 ${difficultyBg[trail.difficulty]}`}>
            {trail.difficulty}
          </span>
          <h1 className="text-2xl md:text-3xl font-display text-white">{trail.name}</h1>
          <div className="flex items-center gap-1 text-white/80 text-sm mt-1">
            <MapPin className="h-3.5 w-3.5" />
            <span>{trail.location}</span>
          </div>
        </div>
      </div>

      <div className="px-6 py-8">
        <div className="container mx-auto max-w-3xl">
          {/* Back link */}
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to results
          </button>

          {/* Trail map or no-map fallback */}
          {trail.has_map && trail.waypoints && trail.waypoints.length > 0 ? (
            <div className="mb-8">
              <TrailMap waypoints={trail.waypoints} routePolyline={trail.route_polyline} className="h-[350px] shadow-card rounded-t-xl rounded-b-none" />
              <div className="bg-card border border-t-0 border-border rounded-b-xl shadow-card px-5 py-4 space-y-2">
                <p className="text-sm text-muted-foreground flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-accent shrink-0 mt-0.5" />
                  This route is approximate. For accurate directions, verify with a local map or check the route on Google Maps.
                </p>
                <div className="flex flex-col sm:flex-row sm:flex-wrap gap-y-1 gap-x-4">
                  {trail.waypoints.length >= 2 && (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&origin=${trail.waypoints[0].lat},${trail.waypoints[0].lon}&destination=${trail.waypoints[trail.waypoints.length - 1].lat},${trail.waypoints[trail.waypoints.length - 1].lon}&travelmode=walking`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open walking directions on Google Maps
                    </a>
                  )}
                  <button
                    onClick={() => {
                      setReportMapIssue(true);
                      setTimeout(() => reportRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report inaccurate map
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mb-8 bg-card rounded-xl shadow-card p-6">
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="text-sm font-medium text-foreground mb-1">Map not available</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    We couldn&apos;t generate a map for this trail. You can check the route on Google Maps instead.
                  </p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trail.name + " " + trail.location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Search on Google Maps
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Elevation profile */}
          {trail.route_polyline && trail.route_polyline.length > 0 && (
            <ElevationProfile routePolyline={trail.route_polyline} className="mb-8" />
          )}

          {/* Weather forecast */}
          {trail.waypoints && trail.waypoints.length > 0 && (
            <WeatherForecast
              lat={trail.waypoints[trail.waypoints.length - 1].lat}
              lon={trail.waypoints[trail.waypoints.length - 1].lon}
              locationName={trail.waypoints[trail.waypoints.length - 1].name}
              className="mb-8"
            />
          )}

          {/* Stats row */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-8">
            <div className="bg-card rounded-xl shadow-card p-3 sm:p-4 text-center border-t-2 border-primary/40">
              <MapPin className="h-4 w-4 sm:h-5 sm:w-5 text-primary/60 mx-auto mb-1" />
              <p className="text-base sm:text-lg font-display text-foreground">{trail.distance}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Distance</p>
            </div>
            <div className="bg-card rounded-xl shadow-card p-3 sm:p-4 text-center border-t-2 border-accent/40">
              <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-accent/60 mx-auto mb-1" />
              <p className="text-base sm:text-lg font-display text-foreground">{trail.elevation}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Elevation</p>
            </div>
            <div className="bg-card rounded-xl shadow-card p-3 sm:p-4 text-center border-t-2 border-blue-400/40">
              <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-blue-400/60 mx-auto mb-1" />
              <p className="text-base sm:text-lg font-display text-foreground">{trail.duration}</p>
              <p className="text-[10px] sm:text-xs text-muted-foreground">Duration</p>
            </div>
          </div>

{/* Route overview (segments) */}
          {trail.segments && trail.segments.length > 0 && (
            <div className="bg-card rounded-xl shadow-card p-6 mb-6">
              <h2 className="font-display text-lg text-foreground mb-4 flex items-center gap-2">
                <Route className="h-5 w-5 text-primary" />
                Route overview
              </h2>
              <div className="space-y-0">
                {trail.segments.map((seg, i) => (
                  <div key={i} className="flex gap-4">
                    {/* Timeline */}
                    <div className="flex flex-col items-center">
                      <div className="w-3 h-3 rounded-full bg-primary shrink-0 mt-1" />
                      {i < trail.segments.length - 1 && (
                        <div className="w-0.5 flex-1 bg-border my-1" />
                      )}
                    </div>
                    {/* Content */}
                    <div className="pb-5">
                      <div className="flex items-baseline gap-2">
                        <p className="text-sm font-medium text-foreground">{seg.name}</p>
                        <span className="text-xs text-muted-foreground">{seg.duration}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{seg.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Description */}
          <div className="bg-card rounded-xl shadow-card p-6 mb-6">
            <h2 className="font-display text-lg text-foreground mb-3 section-accent">About this trail</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{trail.description}</p>
          </div>

          {/* Why it fits */}
          <div className="bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl p-6 mb-6 border border-primary/10">
            <h2 className="font-display text-lg text-foreground mb-3">Why this trail fits</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{trail.why_fits}</p>
          </div>

          {/* Practical tips */}
          {trail.practical_tips && trail.practical_tips.length > 0 && (
            <div className="bg-card rounded-xl shadow-card p-6 mb-6">
              <h2 className="font-display text-lg text-foreground mb-3 flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-primary" />
                Practical tips
              </h2>
              <ul className="space-y-2">
                {trail.practical_tips.map((tip, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary mt-0.5">&bull;</span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Transport options */}
          {trail.transport_options && trail.transport_options.length > 0 && (
            <div className="bg-card rounded-xl shadow-card p-6 mb-6">
              <h2 className="font-display text-lg text-foreground mb-3 flex items-center gap-2">
                <CableCar className="h-5 w-5 text-primary" />
                Transport shortcuts
              </h2>
              <ul className="space-y-2">
                {trail.transport_options.map((option, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary mt-0.5">&bull;</span>
                    {option}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Safety notes */}
          {trail.safety_notes.length > 0 && (
            <div className="bg-card rounded-xl shadow-card p-6 mb-6">
              <h2 className="font-display text-lg text-foreground mb-3 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-accent" />
                Safety notes
              </h2>
              <ul className="space-y-2">
                {trail.safety_notes.map((note, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-accent mt-0.5">&bull;</span>
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Extensions */}
          {trail.extensions && trail.extensions.length > 0 && (
            <div className="bg-card rounded-xl shadow-card p-6 mb-6">
              <h2 className="font-display text-lg text-foreground mb-3 flex items-center gap-2">
                <Plus className="h-5 w-5 text-primary" />
                Want more?
              </h2>
              <ul className="space-y-2">
                {trail.extensions.map((ext, i) => (
                  <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                    <span className="text-primary mt-0.5">&bull;</span>
                    {ext}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={handleSave} variant={saved ? "secondary" : "default"}>
              <Bookmark className="h-4 w-4 mr-2" fill={saved ? "currentColor" : "none"} />
              {saved ? "Saved" : "Save hike"}
            </Button>
            <Button onClick={handleShare} variant="outline" disabled={shareState === "sharing"}>
              {shareState === "copied" ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Link copied!
                </>
              ) : shareState === "sharing" ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Sharing...
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4 mr-2" />
                  Share
                </>
              )}
            </Button>
            {osmUrl && (
              <Button variant="outline" asChild>
                <a href={osmUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View on OpenStreetMap
                </a>
              </Button>
            )}
          </div>

          {/* Ask about this trail */}
          <TrailQA trail={trail} />

          {/* Report an issue */}
          <div ref={reportRef}>
            <TrailReport trail={trail} trailId={trailId} defaultIssueType={reportMapIssue ? "wrong_map" : undefined} />
          </div>
        </div>
      </div>
    </div>
  );
}

const ISSUE_TYPES = [
  { value: "wrong_map", label: "Wrong map or route" },
  { value: "wrong_info", label: "Incorrect trail information" },
  { value: "trail_not_exist", label: "Trail doesn't exist" },
  { value: "wrong_photo", label: "Photo doesn't match the trail" },
  { value: "other", label: "Other" },
];

function TrailReport({ trail, trailId, defaultIssueType }: { trail: Trail; trailId: string; defaultIssueType?: string }) {
  const [open, setOpen] = useState(!!defaultIssueType);
  const [issueType, setIssueType] = useState(defaultIssueType || "");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (defaultIssueType) {
      setOpen(true);
      setIssueType(defaultIssueType);
    }
  }, [defaultIssueType]);
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!issueType || submitting) return;
    setSubmitting(true);

    try {
      await supabase.from("trail_reports").insert({
        trail_id: trailId,
        trail_name: trail.name,
        trail_data: trail,
        issue_type: issueType,
        description: description.trim(),
        reporter_email: email.trim() || null,
      });
      setSubmitted(true);
    } catch {
      // silently fail
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="mt-6 bg-primary/5 rounded-xl p-5 text-center">
        <p className="text-sm text-foreground font-medium">Thanks for your feedback!</p>
        <p className="text-xs text-muted-foreground mt-1">We&apos;ll review this and improve the trail data.</p>
      </div>
    );
  }

  return (
    <div className="mt-6">
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <Flag className="h-3.5 w-3.5" />
          Report an issue with this trail
        </button>
      ) : (
        <div className="bg-card rounded-xl shadow-card p-6">
          <h3 className="font-display text-lg text-foreground mb-4 flex items-center gap-2">
            <Flag className="h-5 w-5 text-muted-foreground" />
            Report an issue
          </h3>

          <div className="space-y-4">
            {/* Issue type */}
            <div className="space-y-2">
              {ISSUE_TYPES.map((type) => (
                <label
                  key={type.value}
                  className="flex items-center gap-3 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="issue_type"
                    value={type.value}
                    checked={issueType === type.value}
                    onChange={() => setIssueType(type.value)}
                    className="accent-primary"
                  />
                  <span className="text-sm text-foreground">{type.label}</span>
                </label>
              ))}
            </div>

            {/* Description */}
            <textarea
              placeholder="Tell us what's wrong..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            />

            {/* Email */}
            <Input
              type="email"
              placeholder="Your email (optional — for follow-up)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="text-xs placeholder:text-xs"
            />

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                size="sm"
                onClick={handleSubmit}
                disabled={!issueType || submitting}
              >
                {submitting ? "Submitting..." : "Submit report"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TrailQA({ trail }: { trail: Trail }) {
  const [history, setHistory] = useState<QAEntry[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const handleAsk = async () => {
    const q = question.trim();
    if (!q || asking) return;

    setQuestion("");
    setAsking(true);

    try {
      const trailContext = {
        name: trail.name,
        location: trail.location,
        difficulty: trail.difficulty,
        distance: trail.distance,
        elevation: trail.elevation,
        duration: trail.duration,
        description: trail.description,
        why_fits: trail.why_fits,
        safety_notes: trail.safety_notes,
        practical_tips: trail.practical_tips,
      };

      const data = await fetchAPI<TrailAskResponse>("/hikes/ask", {
        method: "POST",
        body: JSON.stringify({
          trail: trailContext,
          question: q,
          history,
        }),
      });

      setHistory((prev) => [...prev, { question: q, answer: data.answer }]);
    } catch {
      setHistory((prev) => [...prev, { question: q, answer: "Sorry, something went wrong. Please try again." }]);
    } finally {
      setAsking(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }
  };

  return (
    <div className="mt-8 bg-card rounded-xl shadow-card p-6">
      <h2 className="font-display text-lg text-foreground mb-4 flex items-center gap-2">
        <MessageCircle className="h-5 w-5 text-primary" />
        Ask about this trail
      </h2>

      {/* Q&A history */}
      {history.length > 0 && (
        <div className="space-y-4 mb-4">
          {history.map((entry, i) => (
            <div key={i} className="space-y-2">
              <div className="flex items-start gap-2">
                <span className="text-xs font-medium text-primary bg-primary/10 rounded px-1.5 py-0.5 shrink-0 mt-0.5">You</span>
                <p className="text-sm text-foreground">{entry.question}</p>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-xs font-medium text-muted-foreground bg-muted rounded px-1.5 py-0.5 shrink-0 mt-0.5">AI</span>
                <div className="text-sm text-muted-foreground leading-relaxed max-w-none [&_p]:mb-2 [&_p:last-child]:mb-0 [&_ul]:mb-2 [&_ul]:ml-4 [&_ul]:list-disc [&_ol]:mb-2 [&_ol]:ml-4 [&_ol]:list-decimal [&_li]:mb-1 [&_strong]:text-foreground [&_strong]:font-medium">
                  <ReactMarkdown>{entry.answer}</ReactMarkdown>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Loading indicator */}
      {asking && (
        <div className="flex items-center gap-2 mb-4 text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          <p className="text-sm">Thinking...</p>
        </div>
      )}

      {/* Input */}
      <div className="flex gap-2">
        <Input
          placeholder="Ask about this trail..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleAsk(); }}
          disabled={asking}
          className="flex-1"
        />
        <Button size="icon" onClick={handleAsk} disabled={asking || !question.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
      <div ref={bottomRef} />
    </div>
  );
}
