"use client";

import { useEffect, useState } from "react";
import { AudioLines, Pause, Play } from "lucide-react";

const PREVIEW_SECONDS = 18;
const PANEL_VARIANTS = ["one", "two", "three", "four"] as const;

const PREVIEW_BEATS = [
  {
    caption: "THE SIGNAL",
    chapter: "Chapter 1: Relay Tower",
    camera: "zoom_in",
    line: "Static crackles across the relay tower at 02:14.",
  },
  {
    caption: "IS ALIVE",
    chapter: "Chapter 1: Relay Tower",
    camera: "pan_right",
    line: "A faint pulse answers back from beyond the ridge.",
  },
  {
    caption: "RUN!",
    chapter: "Chapter 2: Rooftop",
    camera: "impact_shake",
    line: "The shutters slam—something is already on the roof.",
  },
  {
    caption: "NEW DAY",
    chapter: "Chapter 2: Rooftop",
    camera: "zoom_out",
    line: "By dawn, the city wakes to a different sky.",
  },
] as const;

function formatTime(seconds: number): string {
  return `00:${String(seconds).padStart(2, "0")}`;
}

export default function LandingPreviewCard() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isPlaying || elapsedSeconds >= PREVIEW_SECONDS) {
      return;
    }

    const timeout = window.setTimeout(() => {
      const nextElapsed = elapsedSeconds + 1;
      setElapsedSeconds(nextElapsed);
      if (nextElapsed >= PREVIEW_SECONDS) {
        setIsPlaying(false);
      }
    }, 1000);

    return () => window.clearTimeout(timeout);
  }, [elapsedSeconds, isPlaying]);

  const activePanel = Math.min(
    3,
    Math.floor((elapsedSeconds / PREVIEW_SECONDS) * 4),
  );
  const activeBeat = PREVIEW_BEATS[activePanel];
  const progress = (elapsedSeconds / PREVIEW_SECONDS) * 100;

  const jumpToPanel = (index: number) => {
    setElapsedSeconds(Math.floor((index / 4) * PREVIEW_SECONDS));
  };

  const togglePlayback = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (elapsedSeconds >= PREVIEW_SECONDS) {
      setElapsedSeconds(0);
    }
    setIsPlaying(true);
  };

  return (
    <div className="mx-auto w-full max-w-[540px]">
      <div className="rounded-lg border border-white/[0.08] bg-[#141417] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isPlaying ? "bg-[#f5b82e]" : "bg-[#9898a6]/40"
              }`}
              aria-hidden="true"
            />
            <span className="font-medium text-[#f4f4f6]">
              {activeBeat.chapter}
            </span>
          </div>
          <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#9898a6]">
            <span className="rounded border border-white/[0.08] bg-[#0c0c0e] px-2 py-0.5">
              0{activePanel + 1} / 04
            </span>
            <span className="rounded border border-white/[0.08] bg-[#0c0c0e] px-2 py-0.5 text-[#f5b82e]">
              {activeBeat.camera}
            </span>
          </div>
        </div>

        <div
          className="hero-comic-preview relative mt-3 overflow-hidden rounded border border-white/[0.08]"
          role="img"
          aria-label={`Sample cut, panel ${activePanel + 1} of 4`}
        >
          {PREVIEW_BEATS.map((beat, index) => (
            <button
              key={beat.caption}
              type="button"
              onClick={() => jumpToPanel(index)}
              className={`comic-tile comic-tile-${PANEL_VARIANTS[index]} text-left ${
                activePanel === index
                  ? "z-10 ring-2 ring-[#f5b82e]"
                  : "opacity-75 hover:opacity-95"
              } transition-opacity duration-300 motion-reduce:transition-none`}
              aria-label={`Jump to panel ${index + 1}: ${beat.caption}`}
            >
              <span>{beat.caption}</span>
            </button>
          ))}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 flex justify-center">
            <p className="rounded border border-white/[0.12] bg-[#0c0c0e]/95 px-3 py-1.5 text-center text-xs font-medium text-[#f4f4f6]">
              {activeBeat.line}
            </p>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-3 rounded border border-white/[0.08] bg-[#0c0c0e] p-2.5">
          <button
            type="button"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#f4f4f6] text-[#0c0c0e] transition hover:bg-[#f5b82e]"
            aria-label={isPlaying ? "Pause sample preview" : "Play sample preview"}
            aria-pressed={isPlaying}
            onClick={togglePlayback}
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-[#f4f4f6]">
                Signal in the Storm — Narrator
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[#9898a6]">
                {formatTime(elapsedSeconds)} / 00:18
              </span>
            </div>
            <div
              className="timeline-track mt-2"
              role="progressbar"
              aria-label="Sample preview progress"
              aria-valuemin={0}
              aria-valuemax={PREVIEW_SECONDS}
              aria-valuenow={elapsedSeconds}
            >
              <span
                className="timeline-progress transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <AudioLines className="h-4 w-4 shrink-0 text-[#f5b82e]" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
