"use client";

import { useEffect, useState } from "react";
import {
  Sun,
  CloudSun,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudLightning,
  CloudFog,
  Wind,
  Droplets,
} from "lucide-react";

interface DayForecast {
  date: string;
  dayName: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipProbability: number;
  windSpeed: number;
}

interface WeatherForecastProps {
  lat: number;
  lon: number;
  locationName?: string;
  className?: string;
}

function weatherLabel(code: number): string {
  if (code === 0) return "Clear";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Fog";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 82) return "Showers";
  if (code <= 99) return "Thunderstorm";
  return "Unknown";
}

function weatherColor(code: number): string {
  if (code === 0) return "text-amber-400";
  if (code <= 3) return "text-amber-300";
  if (code <= 48) return "text-slate-400";
  if (code <= 67) return "text-blue-400";
  if (code <= 77) return "text-sky-300";
  if (code <= 82) return "text-blue-500";
  if (code <= 99) return "text-violet-400";
  return "text-slate-400";
}

function WeatherIcon({ code, className = "" }: { code: number; className?: string }) {
  const color = weatherColor(code);
  const base = className.replace(/text-\S+/g, "").trim();
  const cls = `${base} ${color}`;
  if (code === 0) return <Sun className={cls} />;
  if (code <= 3) return <CloudSun className={cls} />;
  if (code <= 48) return <CloudFog className={cls} />;
  if (code <= 67) return <CloudRain className={cls} />;
  if (code <= 77) return <CloudSnow className={cls} />;
  if (code <= 82) return <CloudRain className={cls} />;
  if (code <= 99) return <CloudLightning className={cls} />;
  return <Cloud className={cls} />;
}

function formatDay(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (date.getTime() === today.getTime()) return "Today";
  if (date.getTime() === tomorrow.getTime()) return "Tomorrow";
  return date.toLocaleDateString("en-US", { weekday: "short" });
}

export default function WeatherForecast({ lat, lon, locationName, className = "" }: WeatherForecastProps) {
  const [forecast, setForecast] = useState<DayForecast[] | null>(null);

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const params = new URLSearchParams({
          latitude: lat.toString(),
          longitude: lon.toString(),
          daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode,wind_speed_10m_max",
          timezone: "auto",
          forecast_days: "4",
        });

        const resp = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
        if (!resp.ok) return;

        const data = await resp.json();
        const daily = data.daily;
        if (!daily || !daily.time) return;

        const days: DayForecast[] = daily.time.map((date: string, i: number) => ({
          date,
          dayName: formatDay(date),
          weatherCode: daily.weathercode[i],
          tempMax: Math.round(daily.temperature_2m_max[i]),
          tempMin: Math.round(daily.temperature_2m_min[i]),
          precipProbability: daily.precipitation_probability_max[i],
          windSpeed: Math.round(daily.wind_speed_10m_max[i]),
        }));

        setForecast(days);
      } catch {
        // silently fail — weather is nice-to-have
      }
    };

    fetchWeather();
  }, [lat, lon]);

  if (!forecast) return null;

  return (
    <div className={`bg-card rounded-xl shadow-card p-5 ${className}`}>
      <h2 className="font-display text-lg text-foreground mb-4">Weather forecast</h2>
      <div className="grid grid-cols-4 gap-3">
          {forecast.map((day) => (
            <div key={day.date} className="text-center">
              <p className="text-xs font-medium text-foreground mb-2">{day.dayName}</p>
              <WeatherIcon code={day.weatherCode} className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
              <p className="text-[10px] text-muted-foreground mb-1.5">{weatherLabel(day.weatherCode)}</p>
              <p className="text-sm font-medium text-foreground">{day.tempMax}°</p>
              <p className="text-xs text-muted-foreground mb-1.5">{day.tempMin}°</p>
              <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-0.5">
                <Droplets className="h-2.5 w-2.5 shrink-0" />
                {day.precipProbability}%
              </p>
              <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-0.5">
                <Wind className="h-2.5 w-2.5 shrink-0" />
                {day.windSpeed} km/h
              </p>
            </div>
          ))}
      </div>
      <p className="text-[10px] text-muted-foreground mt-4">
        {locationName ? `Weather near ${locationName}.` : "Weather at destination."} Mountain conditions can change rapidly — check before you go.
      </p>
    </div>
  );
}
