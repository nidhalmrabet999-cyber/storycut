"use client";

import Image from "next/image";
import {
  AudioLines,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
  MoveUpRight,
  Search,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  getOrCreateSharedAudioEngine,
  unlockTimelineAudioContext,
} from "@/components/StoryRemotionPlayer";
import {
  MOTION_PRESETS,
  MOTION_PRESET_CATEGORIES,
  getMotionPreset,
  getMotionPresetLabel,
  resolveMotionAnimation,
} from "@/lib/motion-presets";
import { VOICE_LIBRARY } from "@/lib/voice-library";
import type {
  MotionType,
  StoryBeat,
  StoryPanel,
  StoryTone,
} from "@/types/story";

interface BeatEditorProps {
  panels: StoryPanel[];
  beats: StoryBeat[];
  tone: StoryTone;
  defaultVoiceId: string;
  onChange: (panelId: number, patch: Partial<StoryBeat>) => void;
}

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const ACCEPTED_AUDIO_EXTENSIONS = /\.(mp3|wav|m4a|ogg|webm)$/i;

function probeAudioDuration(audioUrl: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio(audioUrl);
    const cleanup = () => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
    };
    audio.onloadedmetadata = () => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : null;
      cleanup();
      resolve(duration);
    };
    audio.onerror = () => {
      cleanup();
      resolve(null);
    };
  });
}

function formatRuntime(totalSeconds: number): string {
  const rounded = Math.round(totalSeconds * 10) / 10;
  if (rounded >= 60) {
    const mins = Math.floor(rounded / 60);
    const secs = Math.round((rounded % 60) * 10) / 10;
    return `${mins}m ${secs}s (${rounded}s)`;
  }
  return `${rounded}s`;
}

export default function BeatEditor({
  panels,
  beats,
  tone,
  defaultVoiceId,
  onChange,
}: BeatEditorProps) {
  const panelsById = new Map(panels.map((panel) => [panel.id, panel]));
  const [uploadErrors, setUploadErrors] = useState<Record<number, string>>({});
  const [selectedPanelId, setSelectedPanelId] = useState<number | null>(null);
  const [timelineQuery, setTimelineQuery] = useState("");
  const [jumpPanelInput, setJumpPanelInput] = useState("");
  const [motionSearch, setMotionSearch] = useState("");
  const [motionCategory, setMotionCategory] = useState<string>("all");
  const [previewingPanelId, setPreviewingPanelId] = useState<number | null>(null);
  const [loadingPreviewId, setLoadingPreviewId] = useState<number | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const stopPreviewAudio = () => {
    if (previewSourceRef.current) {
      try {
        previewSourceRef.current.onended = null;
        previewSourceRef.current.stop();
        previewSourceRef.current.disconnect();
      } catch {
        // Ignore if already stopped
      }
      previewSourceRef.current = null;
    }
    setPreviewingPanelId(null);
  };

  useEffect(() => () => stopPreviewAudio(), []);

  const toggleBeatAudioPreview = async (beat: StoryBeat) => {
    if (!beat.audioUrl) {
      return;
    }
    if (previewingPanelId === beat.panelId) {
      stopPreviewAudio();
      return;
    }

    stopPreviewAudio();
    unlockTimelineAudioContext();
    setLoadingPreviewId(beat.panelId);
    setUploadErrors((prev) => ({ ...prev, [beat.panelId]: "" }));

    try {
      const { ctx, gain } = getOrCreateSharedAudioEngine();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const response = await fetch(beat.audioUrl);
      if (!response.ok) {
        throw new Error("Could not load voiceover clip.");
      }
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      gain.gain.value = 1;
      previewSourceRef.current = source;
      setPreviewingPanelId(beat.panelId);
      source.onended = () => {
        if (previewSourceRef.current === source) {
          previewSourceRef.current = null;
          setPreviewingPanelId(null);
        }
      };
      source.start(0);
    } catch (caught) {
      setPreviewingPanelId(null);
      setUploadErrors((prev) => ({
        ...prev,
        [beat.panelId]:
          caught instanceof Error
            ? caught.message
            : "Could not play voiceover clip.",
      }));
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const foundSelectedIndex =
    beats.length > 0 && selectedPanelId !== null
      ? beats.findIndex((beat) => beat.panelId === selectedPanelId)
      : -1;
  const activeIndex = foundSelectedIndex >= 0 ? foundSelectedIndex : 0;
  const selectedBeat = beats.length > 0 ? beats[activeIndex] : null;
  const selectedPanel = selectedBeat
    ? panelsById.get(selectedBeat.panelId)
    : undefined;

  const totalRuntimeSec = beats.reduce(
    (sum, beat) => sum + (Number.isFinite(beat.durationSec) ? beat.durationSec : 0),
    0,
  );

  const normalizedTimelineQuery = timelineQuery.trim().toLowerCase();
  const timelineEntries = beats
    .map((beat, index) => ({ beat, index }))
    .filter(({ beat, index }) => {
      if (!normalizedTimelineQuery) {
        return true;
      }
      const panelNumber = String(index + 1);
      const presetLabel = getMotionPresetLabel(beat.motion).toLowerCase();
      return (
        panelNumber.includes(normalizedTimelineQuery) ||
        `#${panelNumber}`.includes(normalizedTimelineQuery) ||
        `panel ${panelNumber}`.includes(normalizedTimelineQuery) ||
        beat.narration.toLowerCase().includes(normalizedTimelineQuery) ||
        (beat.chapter?.toLowerCase().includes(normalizedTimelineQuery) ?? false) ||
        (beat.sceneLabel?.toLowerCase().includes(normalizedTimelineQuery) ?? false) ||
        beat.sfx.toLowerCase().includes(normalizedTimelineQuery) ||
        presetLabel.includes(normalizedTimelineQuery)
      );
    });

  const normalizedPresetQuery = motionSearch.trim().toLowerCase();
  const filteredPresets = MOTION_PRESETS.filter((preset) => {
    if (motionCategory !== "all" && preset.category !== motionCategory) {
      return false;
    }
    if (!normalizedPresetQuery) {
      return true;
    }
    return (
      preset.label.toLowerCase().includes(normalizedPresetQuery) ||
      preset.id.toLowerCase().includes(normalizedPresetQuery) ||
      preset.category.toLowerCase().includes(normalizedPresetQuery) ||
      preset.baseAnimation.toLowerCase().includes(normalizedPresetQuery) ||
      preset.description.toLowerCase().includes(normalizedPresetQuery)
    );
  });

  const hasSelectedInFiltered = selectedBeat
    ? filteredPresets.some((preset) => preset.id === selectedBeat.motion)
    : true;
  const activePreset = selectedBeat
    ? getMotionPreset(selectedBeat.motion)
    : undefined;
  const resolvedMotion = selectedBeat
    ? resolveMotionAnimation(selectedBeat.motion)
    : null;

  const handleJumpToPanel = (rawValue: string) => {
    setJumpPanelInput(rawValue);
    const parsed = Number.parseInt(rawValue, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= beats.length) {
      const target = beats[parsed - 1];
      if (target) {
        setSelectedPanelId(target.panelId);
      }
    }
  };

  const handleAudioUpload = async (
    beat: StoryBeat,
    file: File | undefined,
  ) => {
    if (!file) {
      return;
    }

    setUploadErrors((prev) => ({ ...prev, [beat.panelId]: "" }));

    if (!file.type.startsWith("audio/") && !ACCEPTED_AUDIO_EXTENSIONS.test(file.name)) {
      setUploadErrors((prev) => ({
        ...prev,
        [beat.panelId]: "Upload an MP3, WAV, M4A, OGG, or WebM audio file.",
      }));
      return;
    }

    if (file.size > MAX_AUDIO_BYTES) {
      setUploadErrors((prev) => ({
        ...prev,
        [beat.panelId]: "Audio file must be 10 MB or smaller.",
      }));
      return;
    }

    try {
      if (beat.audioUrl?.startsWith("blob:")) {
        URL.revokeObjectURL(beat.audioUrl);
      }
      const blobUrl = URL.createObjectURL(file);
      const duration = await probeAudioDuration(blobUrl);
      const paddedDuration =
        duration !== null
          ? Math.max(beat.durationSec, Math.ceil((duration + 0.55) * 10) / 10)
          : beat.durationSec;
      onChange(beat.panelId, {
        audioUrl: blobUrl,
        audioSource: "custom",
        audioFileName: file.name,
        audioDurationSec: duration,
        durationSec: paddedDuration,
      });
    } catch (caught) {
      setUploadErrors((prev) => ({
        ...prev,
        [beat.panelId]:
          caught instanceof Error ? caught.message : "Could not load audio file.",
      }));
    }
  };

  const handleRemoveAudio = (beat: StoryBeat) => {
    if (beat.audioUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(beat.audioUrl);
    }
    onChange(beat.panelId, {
      audioUrl: null,
      audioSource: null,
      audioFileName: null,
      audioDurationSec: null,
    });
  };

  return (
    <section
      className="rounded-xl border border-white/[0.08] bg-[#141417] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6"
      aria-labelledby="beats-title"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#f5b82e]">
            Step 2 · Timeline Inspector
          </p>
          <h2 id="beats-title" className="mt-1 text-xl font-semibold tracking-tight text-white">
            Timeline &amp; script {beats.length > 0 ? `(${beats.length})` : ""}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Select any panel in the timeline to edit narration, camera preset, voice, or custom VO.
          </p>
        </div>
        <AudioLines className="mt-1 h-5 w-5 text-zinc-400" aria-hidden="true" />
      </div>

      {!selectedBeat ? (
        <div className="mt-5 rounded-lg border border-dashed border-zinc-700 bg-zinc-950/70 p-6 text-center">
          <p className="text-sm font-medium text-zinc-200">No story beats yet</p>
          <p className="mt-1 text-sm text-zinc-400">
            Slice comic pages above, then auto-sync panels to draft beats.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Compact Per-Panel Inspector */}
          <div
            className="rounded-lg border border-zinc-800 bg-zinc-950/85 p-4"
            aria-label={`Inspector for Panel ${activeIndex + 1}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
              <div className="flex min-w-0 items-center gap-3">
                {selectedPanel ? (
                  <Image
                    src={selectedPanel.imageUrl}
                    alt={`Panel ${activeIndex + 1}`}
                    width={44}
                    height={56}
                    unoptimized
                    className="h-14 w-11 shrink-0 rounded border border-zinc-800 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-xs font-semibold text-zinc-400">
                    {activeIndex + 1}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100">
                      Panel {activeIndex + 1} of {beats.length}
                    </span>
                    {(selectedBeat.chapter || selectedBeat.sceneLabel) && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-200">
                        <BookOpen className="h-3 w-3" aria-hidden="true" />
                        {[selectedBeat.chapter, selectedBeat.sceneLabel]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    )}
                    {selectedBeat.matchedPanels &&
                      selectedBeat.matchedPanels.length > 0 && (
                        <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-300">
                          {selectedBeat.matchedPanels.length === 1
                            ? `Panel #${selectedBeat.matchedPanels[0]}`
                            : `Panels ${selectedBeat.matchedPanels
                                .map((id) => `#${id}`)
                                .join(", ")}`}
                        </span>
                      )}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                    <MoveUpRight className="h-3 w-3 text-amber-300" aria-hidden="true" />
                    {getMotionPresetLabel(selectedBeat.motion)} · {selectedBeat.durationSec}s
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const prevBeat = beats[activeIndex - 1];
                    if (prevBeat) {
                      setSelectedPanelId(prevBeat.panelId);
                    }
                  }}
                  disabled={activeIndex === 0}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextBeat = beats[activeIndex + 1];
                    if (nextBeat) {
                      setSelectedPanelId(nextBeat.panelId);
                    }
                  }}
                  disabled={activeIndex >= beats.length - 1}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Narration */}
            <div className="mt-3">
              <div className="flex items-center justify-between">
                <label className="field-label mb-1" htmlFor={`narration-${selectedBeat.panelId}`}>
                  Narration / Transcript (optional)
                </label>
                <span className="text-[11px] text-zinc-500">
                  {selectedBeat.narration.length}/140
                </span>
              </div>
              <textarea
                id={`narration-${selectedBeat.panelId}`}
                rows={2}
                placeholder="Optional narration or transcript for this panel..."
                className="w-full min-h-14 resize-y border-0 border-b border-zinc-800 bg-transparent px-1 py-1.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400/70 focus:outline-none"
                value={selectedBeat.narration}
                maxLength={140}
                onChange={(event) =>
                  onChange(selectedBeat.panelId, { narration: event.target.value })
                }
              />
            </div>

            {/* 100-Preset Motion Selector */}
            <div className="mt-3 rounded-md border border-zinc-800/90 bg-zinc-900/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="field-label mb-0" htmlFor={`motion-${selectedBeat.panelId}`}>
                  Motion preset ({filteredPresets.length} / {MOTION_PRESETS.length})
                </label>
                {resolvedMotion && (
                  <span className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-amber-300">
                    {resolvedMotion.baseAnimation}
                  </span>
                )}
              </div>

              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Filter motion presets"
                    placeholder="Filter 100 presets..."
                    className="field-input text-xs"
                    style={{ paddingLeft: "2.25rem" }}
                    value={motionSearch}
                    onChange={(event) => setMotionSearch(event.target.value)}
                  />
                </div>
                <select
                  aria-label="Motion preset category"
                  className="field-input text-xs"
                  value={motionCategory}
                  onChange={(event) => setMotionCategory(event.target.value)}
                >
                  <option value="all">All Categories</option>
                  {MOTION_PRESET_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <select
                id={`motion-${selectedBeat.panelId}`}
                aria-label="Camera motion preset"
                className="field-input mt-2"
                value={selectedBeat.motion}
                onChange={(event) =>
                  onChange(selectedBeat.panelId, {
                    motion: event.target.value as MotionType,
                  })
                }
              >
                {!hasSelectedInFiltered && resolvedMotion && (
                  <option value={selectedBeat.motion}>
                    {getMotionPresetLabel(selectedBeat.motion)} ({resolvedMotion.baseAnimation})
                  </option>
                )}
                {filteredPresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} ({preset.baseAnimation})
                  </option>
                ))}
              </select>

              <p className="mt-1.5 text-xs text-zinc-400">
                {activePreset
                  ? activePreset.description
                  : "Using base camera animation."}
              </p>
            </div>

            {/* Voice, Duration, SFX */}
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              <div>
                <label className="field-label" htmlFor={`voice-${selectedBeat.panelId}`}>
                  Voice
                </label>
                <select
                  id={`voice-${selectedBeat.panelId}`}
                  className="field-input"
                  value={selectedBeat.voiceId ?? defaultVoiceId}
                  onChange={(event) =>
                    onChange(selectedBeat.panelId, { voiceId: event.target.value })
                  }
                >
                  {VOICE_LIBRARY.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.role}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label" htmlFor={`duration-${selectedBeat.panelId}`}>
                  Duration (s)
                </label>
                <input
                  id={`duration-${selectedBeat.panelId}`}
                  className="field-input"
                  type="number"
                  min={1}
                  max={30}
                  step={0.5}
                  value={selectedBeat.durationSec}
                  onChange={(event) => {
                    const raw = Number(event.target.value);
                    if (Number.isFinite(raw)) {
                      const durationSec = Math.round(Math.min(30, Math.max(1, raw)) * 10) / 10;
                      onChange(selectedBeat.panelId, { durationSec });
                    }
                  }}
                />
              </div>

              <div>
                <label className="field-label" htmlFor={`sfx-${selectedBeat.panelId}`}>
                  Sound cue (SFX)
                </label>
                <input
                  id={`sfx-${selectedBeat.panelId}`}
                  className="field-input"
                  value={selectedBeat.sfx}
                  maxLength={80}
                  placeholder="Optional SFX cue..."
                  onChange={(event) =>
                    onChange(selectedBeat.panelId, { sfx: event.target.value })
                  }
                />
              </div>
            </div>

            {selectedBeat.reason && (
              <p className="mt-2.5 text-xs leading-relaxed text-zinc-400">
                <span className="font-medium text-zinc-300">Sync note: </span>
                {selectedBeat.reason}
              </p>
            )}

            {/* VO Upload, Action Shake, Audio Preview */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-zinc-800/80 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor={`audio-upload-${selectedBeat.panelId}`}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-500 hover:text-white"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {selectedBeat.audioSource === "custom" ? "Replace VO" : "Upload VO"}
                </label>
                <input
                  id={`audio-upload-${selectedBeat.panelId}`}
                  type="file"
                  accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                  className="sr-only"
                  onChange={(event) => {
                    void handleAudioUpload(selectedBeat, event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />

                {tone === "Action" && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900/60 px-2.5 py-1.5 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={selectedBeat.cameraShake ?? false}
                      className="h-3.5 w-3.5 accent-amber-400"
                      onChange={(event) =>
                        onChange(selectedBeat.panelId, {
                          cameraShake: event.target.checked,
                        })
                      }
                    />
                    Shake
                  </label>
                )}
              </div>

              {selectedBeat.audioUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-medium text-zinc-200">
                    {selectedBeat.audioSource === "custom"
                      ? selectedBeat.audioFileName ?? "Custom VO"
                      : "Studio Voice"}
                  </span>
                  <button
                    type="button"
                    onClick={() => void toggleBeatAudioPreview(selectedBeat)}
                    aria-label={`Audio preview for Panel ${activeIndex + 1}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
                  >
                    {loadingPreviewId === selectedBeat.panelId ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : previewingPanelId === selectedBeat.panelId ? (
                      <Square className="h-3 w-3 fill-current text-amber-300" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                    )}
                    {previewingPanelId === selectedBeat.panelId
                      ? "Stop"
                      : `Preview VO${selectedBeat.audioDurationSec ? ` · ${selectedBeat.audioDurationSec.toFixed(1)}s` : ""}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (previewingPanelId === selectedBeat.panelId) {
                        stopPreviewAudio();
                      }
                      handleRemoveAudio(selectedBeat);
                    }}
                    aria-label={`Remove audio for Panel ${activeIndex + 1}`}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-300 transition hover:border-rose-500/60 hover:text-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {uploadErrors[selectedBeat.panelId] && (
              <p className="mt-2 text-xs text-rose-300" role="alert">
                {uploadErrors[selectedBeat.panelId]}
              </p>
            )}
          </div>

          {/* Unified Compact Timeline / Script View */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <span className="font-semibold text-zinc-100">
                  {beats.length} {beats.length === 1 ? "panel" : "panels"}
                </span>
                <span className="text-zinc-600">·</span>
                <span className="font-mono tabular-nums text-amber-300">
                  {formatRuntime(totalRuntimeSec)}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Filter timeline panels"
                    placeholder="Filter timeline..."
                    className="h-8 w-40 rounded-md border border-zinc-700 bg-zinc-900 pr-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none sm:w-48"
                    style={{ paddingLeft: "2rem" }}
                    value={timelineQuery}
                    onChange={(event) => setTimelineQuery(event.target.value)}
                  />
                </div>
                <label className="sr-only" htmlFor="timeline-jump-panel">
                  Jump to panel number
                </label>
                <input
                  id="timeline-jump-panel"
                  type="number"
                  min={1}
                  max={beats.length}
                  placeholder={`Jump 1–${beats.length}`}
                  aria-label="Jump to panel number"
                  className="h-8 w-24 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  value={jumpPanelInput}
                  onChange={(event) => handleJumpToPanel(event.target.value)}
                />
              </div>
            </div>

            <ol
              className="max-h-[320px] divide-y divide-zinc-800/80 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-950/80"
              aria-label="Timeline panels"
            >
              {timelineEntries.length === 0 ? (
                <li className="px-3 py-4 text-center text-xs text-zinc-400">
                  No panels match &ldquo;{timelineQuery}&rdquo;.
                </li>
              ) : (
                timelineEntries.map(({ beat, index }) => {
                  const panel = panelsById.get(beat.panelId);
                  const isSelected = beat.panelId === selectedBeat.panelId;
                  const snippet =
                    beat.narration.trim() ||
                    [beat.chapter, beat.sceneLabel].filter(Boolean).join(" · ") ||
                    "No narration";
                  const audioStatus = beat.audioUrl
                    ? beat.audioSource === "custom"
                      ? "Custom"
                      : "VO"
                    : "Silent";

                  return (
                    <li key={beat.panelId}>
                      <button
                        type="button"
                        onClick={() => setSelectedPanelId(beat.panelId)}
                        aria-current={isSelected ? "true" : undefined}
                        aria-label={`Select Panel ${index + 1}`}
                        className={`flex h-11 w-full items-center gap-2.5 px-2.5 text-left transition ${
                          isSelected
                            ? "bg-amber-400/10 text-white ring-1 ring-inset ring-amber-400/50"
                            : "text-zinc-300 hover:bg-zinc-900/90"
                        }`}
                      >
                        <span className="w-8 shrink-0 font-mono text-xs font-semibold tabular-nums text-zinc-300">
                          #{index + 1}
                        </span>
                        {panel ? (
                          <Image
                            src={panel.imageUrl}
                            alt={`Panel ${index + 1} thumbnail`}
                            width={28}
                            height={32}
                            unoptimized
                            className="h-8 w-7 shrink-0 rounded border border-zinc-800 object-cover"
                          />
                        ) : (
                          <span className="flex h-8 w-7 shrink-0 items-center justify-center rounded border border-zinc-800 bg-zinc-900 text-[10px] text-zinc-500">
                            {index + 1}
                          </span>
                        )}
                        <span className="min-w-0 flex-1 truncate text-xs text-zinc-200">
                          {snippet}
                        </span>
                        <span className="hidden max-w-[140px] shrink-0 truncate rounded border border-zinc-700/80 bg-zinc-900 px-1.5 py-0.5 text-[11px] text-zinc-300 sm:inline-block">
                          {getMotionPresetLabel(beat.motion)}
                        </span>
                        <span className="shrink-0 rounded border border-zinc-800 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-zinc-300">
                          {beat.durationSec}s
                        </span>
                        <span
                          className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            audioStatus === "Custom"
                              ? "border-emerald-800/80 bg-emerald-950/40 text-emerald-300"
                              : audioStatus === "VO"
                                ? "border-amber-400/40 bg-amber-400/10 text-amber-200"
                                : "border-zinc-800 bg-zinc-900 text-zinc-500"
                          }`}
                        >
                          {audioStatus}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
