"use client";

import { LoaderCircle, Square, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  getOrCreateSharedAudioEngine,
  unlockTimelineAudioContext,
} from "@/components/StoryRemotionPlayer";
import { VOICE_LIBRARY, type VoicePreset } from "@/lib/voice-library";

interface VoiceLibraryPickerProps {
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
  onApplyToAllBeats?: (voiceId: string) => void;
  hasBeats: boolean;
}

export default function VoiceLibraryPicker({
  selectedVoiceId,
  onSelectVoice,
  onApplyToAllBeats,
  hasBeats,
}: VoiceLibraryPickerProps) {
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [previewNote, setPreviewNote] = useState("");

  const activePreset =
    VOICE_LIBRARY.find((preset) => preset.id === selectedVoiceId) ??
    VOICE_LIBRARY[0];

  const stopPreview = () => {
    if (sourceRef.current) {
      try {
        sourceRef.current.onended = null;
        sourceRef.current.stop();
        sourceRef.current.disconnect();
      } catch {
        // Ignore if already stopped
      }
      sourceRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  };

  useEffect(() => () => stopPreview(), []);

  const speakFallback = (preset: VoicePreset, reason?: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(preset.sampleText);
      utterance.rate = preset.tone === "Action" ? 1.08 : 0.96;
      utterance.pitch = preset.tone === "Suspense" ? 0.9 : 1.0;
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => setIsPlaying(false);
      setIsPlaying(true);
      window.speechSynthesis.speak(utterance);
      setPreviewNote(
        reason ?? `Demo Mode: previewing "${preset.role}" with browser speech.`,
      );
    } else {
      setPreviewNote("Browser speech preview is unavailable here.");
    }
  };

  const previewPreset = async () => {
    if (isPlaying) {
      stopPreview();
      return;
    }

    stopPreview();
    unlockTimelineAudioContext();
    setIsLoading(true);
    setPreviewNote("");

    try {
      const response = await fetch("/api/generate-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: activePreset.sampleText,
          voiceId: activePreset.id,
          isSample: true,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          demoMode?: boolean;
          audioUrl?: string | null;
        };
        if (data.audioUrl) {
          const { ctx, gain } = getOrCreateSharedAudioEngine();
          if (ctx.state === "suspended") {
            await ctx.resume();
          }
          const audioResponse = await fetch(data.audioUrl);
          const buffer = await ctx.decodeAudioData(
            await audioResponse.arrayBuffer(),
          );
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(gain);
          gain.gain.value = 1;
          sourceRef.current = source;
          setIsPlaying(true);
          source.onended = () => {
            if (sourceRef.current === source) {
              sourceRef.current = null;
              setIsPlaying(false);
            }
          };
          source.start(0);
          setPreviewNote(`Playing ElevenLabs sample for ${activePreset.role}.`);
          return;
        }
      }

      speakFallback(activePreset);
    } catch {
      speakFallback(
        activePreset,
        `Network unavailable; previewing "${activePreset.role}" with browser speech.`,
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mt-4 border-t border-zinc-800/80 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="voice-library-select"
          className="text-xs font-semibold text-zinc-200"
        >
          Voice preset
        </label>
        {onApplyToAllBeats && hasBeats && (
          <button
            type="button"
            className="text-xs font-medium text-amber-300 transition hover:text-amber-200"
            onClick={() => onApplyToAllBeats(activePreset.id)}
          >
            Apply to all beats
          </button>
        )}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <select
          id="voice-library-select"
          className="field-input flex-1"
          value={activePreset.id}
          onChange={(event) => {
            stopPreview();
            setPreviewNote("");
            onSelectVoice(event.target.value);
          }}
        >
          {VOICE_LIBRARY.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name} ({preset.tone})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void previewPreset()}
          aria-label={
            isPlaying
              ? `Stop ${activePreset.name} sample`
              : `Preview ${activePreset.name} sample`
          }
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-xs font-semibold text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
        >
          {isLoading ? (
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : isPlaying ? (
            <Square className="h-3 w-3 fill-current text-amber-300" aria-hidden="true" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
          )}
          {isPlaying ? "Stop" : "Sample"}
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-zinc-400">
        {activePreset.description}
      </p>

      {previewNote && (
        <p className="mt-1.5 text-xs text-amber-200/90" role="status">
          {previewNote}
        </p>
      )}
    </div>
  );
}
