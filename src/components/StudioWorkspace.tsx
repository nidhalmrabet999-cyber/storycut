"use client";

import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Copy,
  LoaderCircle,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import BeatEditor from "@/components/BeatEditor";
import PanelSlicer from "@/components/PanelSlicer";
import StoryRemotionPlayer, {
  unlockTimelineAudioContext,
} from "@/components/StoryRemotionPlayer";
import VoiceLibraryPicker from "@/components/VoiceLibraryPicker";
import { DEFAULT_MOTION_PRESET_ID } from "@/lib/motion-presets";
import { createMatchThumbnail } from "@/lib/panel-imaging";
import { validateMatchResponse } from "@/lib/story-validation";
import { VOICE_LIBRARY } from "@/lib/voice-library";
import type {
  ReadingOrder,
  StoryBeat,
  StoryPanel,
  StoryTone,
} from "@/types/story";

const TONES: StoryTone[] = ["Dramatic", "Suspense", "Action"];
const MAX_PANELS = 100;
const MATCH_BATCH_SIZE = 8;
const VOICE_MAX_LINES = 16;
const VOICE_MAX_CHARS = 450;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAudioUrlArray(value: unknown): value is Array<string | null> {
  return (
    Array.isArray(value) &&
    value.every((audioUrl) => audioUrl === null || typeof audioUrl === "string")
  );
}

async function getResponseError(response: Response): Promise<string> {
  const result: unknown = await response.json().catch(() => null);
  return isRecord(result) && typeof result.error === "string"
    ? result.error
    : "The request could not be completed. Please try again.";
}

function dataUrlToBlobUrl(dataUrl: string): string {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    return dataUrl;
  }
  const binary = atob(match[2]);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: match[1] }));
}

function probeAudioDuration(audioUrl: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio(audioUrl);
    let settled = false;
    const cleanup = () => {
      audio.onloadedmetadata = null;
      audio.onerror = null;
      window.clearTimeout(timer);
    };
    const finish = (duration: number | null) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      resolve(duration);
    };
    const timer = window.setTimeout(() => finish(null), 3000);
    audio.onloadedmetadata = () => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : null;
      finish(duration);
    };
    audio.onerror = () => {
      finish(null);
    };
  });
}

const BLANK_BEAT_MOTIONS = [
  DEFAULT_MOTION_PRESET_ID,
  "zoom_out",
  "pan_right",
  "pan_left",
  "tilt_up",
  "ken_burns_diag",
  "dutch_tilt",
  "pulse_beat",
  "impact_shake",
] as const;

const BLANK_BEAT_DURATIONS = [2, 2.5, 3, 1.5, 2.5, 3.5] as const;

function createBlankBeat(
  panel: StoryPanel,
  defaultVoiceId: string,
  index = 0,
): StoryBeat {
  return {
    panelId: panel.id,
    imageUrl: panel.imageUrl,
    narration: "",
    sfx: "",
    motion:
      BLANK_BEAT_MOTIONS[index % BLANK_BEAT_MOTIONS.length] ??
      DEFAULT_MOTION_PRESET_ID,
    durationSec:
      BLANK_BEAT_DURATIONS[index % BLANK_BEAT_DURATIONS.length] ?? 2.5,
    cameraShake: false,
    audioUrl: null,
    audioSource: null,
    audioFileName: null,
    audioDurationSec: null,
    voiceId: defaultVoiceId,
  };
}

function chunkVoiceBatches(
  beats: StoryBeat[],
  defaultVoiceId: string,
): Array<{ voiceId: string; beats: StoryBeat[] }> {
  const byVoice = new Map<string, StoryBeat[]>();
  for (const beat of beats) {
    const voiceId = beat.voiceId ?? defaultVoiceId;
    const list = byVoice.get(voiceId) ?? [];
    list.push(beat);
    byVoice.set(voiceId, list);
  }

  const batches: Array<{ voiceId: string; beats: StoryBeat[] }> = [];
  for (const [voiceId, group] of byVoice.entries()) {
    let current: StoryBeat[] = [];
    let currentChars = 0;

    for (const beat of group) {
      const len = beat.narration.trim().length;
      if (
        current.length > 0 &&
        (current.length >= VOICE_MAX_LINES || currentChars + len > VOICE_MAX_CHARS)
      ) {
        batches.push({ voiceId, beats: current });
        current = [];
        currentChars = 0;
      }
      current.push(beat);
      currentChars += len;
    }

    if (current.length > 0) {
      batches.push({ voiceId, beats: current });
    }
  }

  return batches;
}

export default function StudioWorkspace() {
  const [panels, setPanels] = useState<StoryPanel[]>([]);
  const [beats, setBeats] = useState<StoryBeat[]>([]);
  const [readingOrder, setReadingOrder] = useState<ReadingOrder>("ltr");
  const [detectedReadingDirection, setDetectedReadingDirection] =
    useState<ReadingOrder | null>(null);
  const [detectedReadingDirectionReason, setDetectedReadingDirectionReason] =
    useState("");
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(
    VOICE_LIBRARY[0].id,
  );
  const [storyPrompt, setStoryPrompt] = useState(
    "A lone signal cuts through a storm, leading a young courier toward a new beginning.",
  );
  const [tone, setTone] = useState<StoryTone>("Dramatic");
  const [isMatching, setIsMatching] = useState(false);
  const [matchProgress, setMatchProgress] = useState("");
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hasMatched, setHasMatched] = useState(false);
  const [voiceReady, setVoiceReady] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScriptPreview, setShowScriptPreview] = useState(false);
  const [autoPlayNonce, setAutoPlayNonce] = useState(0);
  const blobUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const handlePanelsChange = useCallback(
    (nextPanels: StoryPanel[], resetBeats: boolean) => {
      const bounded = nextPanels.slice(0, MAX_PANELS);
      setPanels(bounded);
      setError("");
      setNotice("");
      if (resetBeats) {
        setHasMatched(false);
        setVoiceReady(false);
        setDetectedReadingDirection(null);
        setDetectedReadingDirectionReason("");
        setBeats(
          bounded.map((panel, index) =>
            createBlankBeat(panel, selectedVoiceId, index),
          ),
        );
        return;
      }

      const currentBeats = new Map(
        beats.map((beat) => [beat.panelId, beat] as const),
      );
      if (bounded.length === 0) {
        setHasMatched(false);
        setVoiceReady(false);
        setDetectedReadingDirection(null);
        setDetectedReadingDirectionReason("");
      }
      setBeats(
        bounded.map((panel, index) => {
          const current = currentBeats.get(panel.id);
          return current
            ? { ...current, imageUrl: panel.imageUrl }
            : createBlankBeat(panel, selectedVoiceId, index);
        }),
      );
    },
    [beats, selectedVoiceId],
  );

  const matchPanels = async (): Promise<StoryBeat[] | null> => {
    if (panels.length === 0) {
      setError("Load the sample comic or upload pages before matching panels.");
      return null;
    }

    setIsMatching(true);
    setMatchProgress("");
    setError("");
    setNotice("");

    try {
      const panelsById = new Map(panels.map((panel) => [panel.id, panel]));
      const allBeats: StoryBeat[] = [];
      let detectedDirection: ReadingOrder | null = null;
      let detectedReason = "";
      let previousChapter: string | undefined;

      let failedBatches = 0;

      for (let start = 0; start < panels.length; start += MATCH_BATCH_SIZE) {
        const batchPanels = panels.slice(start, start + MATCH_BATCH_SIZE);
        const end = start + batchPanels.length;
        setMatchProgress(
          panels.length > MATCH_BATCH_SIZE
            ? `Matching panels ${start + 1}–${end} of ${panels.length}...`
            : `Matching ${panels.length} panels...`,
        );

        const thumbnails = await Promise.all(
          batchPanels.map(async (panel) => ({
            id: panel.id,
            ...(await createMatchThumbnail(panel.imageUrl)),
          })),
        );

        let matched: ReturnType<typeof validateMatchResponse> = null;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const response = await fetch("/api/match-panels", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                panels: thumbnails,
                storyPrompt,
                tone,
                ...(previousChapter ? { previousChapter } : {}),
              }),
            });
            if (response.ok) {
              const payload: unknown = await response.json();
              matched = validateMatchResponse(
                payload,
                batchPanels.map((panel) => panel.id),
              );
              if (matched) {
                break;
              }
            }
          } catch {
            // Retry once on transient network error
          }
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 400));
          }
        }

        if (!matched) {
          failedBatches += 1;
          for (const [idx, panel] of batchPanels.entries()) {
            allBeats.push(
              createBlankBeat(panel, selectedVoiceId, start + idx),
            );
          }
        } else {
          if (detectedDirection === null) {
            detectedDirection = matched.readingDirection;
            detectedReason = matched.readingDirectionReason;
          }

          for (const match of matched.beats) {
            const panel = panelsById.get(match.panel_id);
            if (!panel) {
              continue;
            }
            allBeats.push({
              panelId: match.panel_id,
              imageUrl: panel.imageUrl,
              narration: match.narration,
              sfx: match.sfx,
              motion: match.motion,
              durationSec: match.duration_sec,
              cameraShake: false,
              audioUrl: null,
              audioSource: null,
              audioFileName: null,
              audioDurationSec: null,
              voiceId: selectedVoiceId,
              chapter: match.chapter,
              sceneLabel: match.sceneLabel,
              matchedPanels: match.matchedPanels,
              reason: match.reason,
            });
            previousChapter = match.chapter;
          }
        }

        // Progressive update after each 8-panel batch
        const remainingBlank = panels
          .slice(end)
          .map((panel, idx) =>
            createBlankBeat(panel, selectedVoiceId, end + idx),
          );
        setBeats([...allBeats, ...remainingBlank]);
      }

      setBeats(allBeats);
      setDetectedReadingDirection(detectedDirection);
      setDetectedReadingDirectionReason(detectedReason);
      setHasMatched(true);
      setVoiceReady(false);
      setNotice(
        failedBatches > 0
          ? `Matched ${allBeats.length} panels (${failedBatches} batch fell back to defaults). Edit any line or generate voiceover.`
          : `Matched ${allBeats.length} panels with chapter attribution. Edit any line or generate voiceover.`,
      );
      return allBeats;
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Panel matching failed. Please try again.",
      );
      return null;
    } finally {
      setMatchProgress("");
      setIsMatching(false);
    }
  };

  const updateBeat = (panelId: number, patch: Partial<StoryBeat>) => {
    setBeats((current) =>
      current.map((beat) => {
        if (beat.panelId !== panelId) {
          return beat;
        }
        const shouldClearGeneratedAudio =
          patch.narration !== undefined && beat.audioSource !== "custom";
        return {
          ...beat,
          ...patch,
          ...(shouldClearGeneratedAudio
            ? { audioUrl: null, audioSource: null, audioDurationSec: null }
            : {}),
        };
      }),
    );
    if (patch.narration !== undefined) {
      setVoiceReady(false);
      setNotice("");
    }
  };

  const applyVoiceToAllBeats = (voiceId: string) => {
    setSelectedVoiceId(voiceId);
    setBeats((current) =>
      current.map((beat) => ({
        ...beat,
        voiceId,
      })),
    );
    const preset = VOICE_LIBRARY.find((entry) => entry.id === voiceId);
    setNotice(
      preset
        ? `Applied "${preset.role}" voice preset to all ${beats.length} beats.`
        : "Updated voice preset across all beats.",
    );
  };

  const generateVoiceForBeats = async (sourceBeats: StoryBeat[]) => {
    unlockTimelineAudioContext();
    if (sourceBeats.length === 0) {
      setError("Match panels and add narration before generating voiceover.");
      return;
    }

    const nonCustomBeats = sourceBeats.filter(
      (beat) => beat.audioSource !== "custom",
    );
    if (nonCustomBeats.length === 0) {
      setNotice("All beats already use your custom uploaded voiceovers.");
      return;
    }

    const targetBeats = nonCustomBeats.filter(
      (beat) => beat.narration.trim().length > 0,
    );
    if (targetBeats.length === 0) {
      setError(
        "Add narration to at least one panel before generating voiceover.",
      );
      return;
    }

    const batches = chunkVoiceBatches(targetBeats, selectedVoiceId);
    setIsGeneratingVoice(true);
    setError("");
    setNotice("");
    setVoiceReady(false);

    try {
      const audioByPanelId = new Map<
        number,
        { url: string | null; durationSec: number | null }
      >();
      let usedDemoMode = false;
      let usedQuotaFallback = false;

      for (const [batchIndex, batch] of batches.entries()) {
        setVoiceProgress(
          batches.length > 1
            ? `Generating voiceover (batch ${batchIndex + 1} of ${batches.length})...`
            : `Generating voiceover for ${batch.beats.length} panels...`,
        );

        const response = await fetch("/api/generate-voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            texts: batch.beats.map((beat) => beat.narration),
            voiceId: batch.voiceId,
          }),
        });
        if (!response.ok) {
          throw new Error(await getResponseError(response));
        }

        const payload: unknown = await response.json();
        const audioUrls = isRecord(payload) ? payload.audioUrls : undefined;
        if (
          !isRecord(payload) ||
          typeof payload.demoMode !== "boolean" ||
          !isAudioUrlArray(audioUrls) ||
          audioUrls.length !== batch.beats.length
        ) {
          throw new Error("Voice generation returned an invalid response.");
        }

        if (payload.demoMode) {
          usedDemoMode = true;
        }
        if (payload.quotaFallback === true) {
          usedQuotaFallback = true;
        }

        await Promise.all(
          batch.beats.map(async (beat, index) => {
            const rawUrl = audioUrls[index];
            const blobUrl = rawUrl ? dataUrlToBlobUrl(rawUrl) : null;
            if (blobUrl?.startsWith("blob:")) {
              blobUrlsRef.current.add(blobUrl);
            }
            const durationSec = blobUrl
              ? await probeAudioDuration(blobUrl)
              : null;
            audioByPanelId.set(beat.panelId, { url: blobUrl, durationSec });
          }),
        );
      }

      const urlsToRevoke = sourceBeats
        .map((beat) =>
          audioByPanelId.has(beat.panelId) ? beat.audioUrl : null,
        )
        .filter((url): url is string => Boolean(url?.startsWith("blob:")));

      setBeats((current) =>
        current.map((beat) => {
          const generated = audioByPanelId.get(beat.panelId);
          if (!generated) {
            return beat;
          }
          const paddedDuration =
            generated.durationSec !== null
              ? Math.max(
                  beat.durationSec,
                  Math.ceil((generated.durationSec + 0.55) * 10) / 10,
                )
              : beat.durationSec;
          return {
            ...beat,
            audioUrl: generated.url,
            audioSource: generated.url ? "generated" : null,
            audioFileName: null,
            audioDurationSec: generated.durationSec,
            durationSec: paddedDuration,
          };
        }),
      );
      urlsToRevoke.forEach((url) => {
        blobUrlsRef.current.delete(url);
        URL.revokeObjectURL(url);
      });
      setVoiceReady(true);
      setAutoPlayNonce((n) => n + 1);
      setNotice(
        usedQuotaFallback
          ? "ElevenLabs quota reached on some batches — generated clips are synced and remaining panels use browser speech in preview."
          : usedDemoMode
            ? "Running in Preview Mode — add ELEVENLABS_API_KEY for live ElevenLabs audio, or press Play for browser speech."
            : `Voiceover generated for ${targetBeats.length} panels and synced to your timeline.`,
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Voice generation failed. Please try again.",
      );
    } finally {
      setVoiceProgress("");
      setIsGeneratingVoice(false);
    }
  };

  const generateVoice = () => generateVoiceForBeats(beats);

  const generateScriptAndVoice = async () => {
    if (panels.length === 0 || isGeneratingAll || isMatching || isGeneratingVoice) {
      return;
    }
    unlockTimelineAudioContext();
    setIsGeneratingAll(true);
    try {
      const matchedBeats = await matchPanels();
      if (matchedBeats && matchedBeats.length > 0) {
        await generateVoiceForBeats(matchedBeats);
      }
    } finally {
      setIsGeneratingAll(false);
    }
  };

  const generatedScript = beats
    .map((beat, index) => {
      const text = beat.narration.trim();
      if (!text) {
        return null;
      }
      const label = beat.chapter
        ? `[Panel ${index + 1} · ${beat.chapter}]`
        : `[Panel ${index + 1}]`;
      return `${label} ${text}`;
    })
    .filter((line): line is string => Boolean(line))
    .join("\n");

  const copyGeneratedScript = async () => {
    if (!generatedScript) {
      return;
    }
    try {
      await navigator.clipboard.writeText(generatedScript);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      setError("Could not copy script to clipboard.");
    }
  };

  const activeStep = panels.length === 0 ? 1 : hasMatched ? 3 : 2;
  const steps = [
    { number: 1, title: "1. Panels" },
    { number: 2, title: "2. Story & Voice" },
    { number: 3, title: "3. Preview & Export" },
  ];

  return (
    <main className="min-h-screen bg-[#0c0c0e] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#0c0c0e]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <Link
              className="inline-flex items-center gap-2.5"
              href="/"
              aria-label="StoryCut Studio home"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#f5b82e]/40 bg-[#f5b82e]/10 text-xs font-bold text-[#f5b82e]">
                S
              </span>
              <span className="text-sm font-semibold tracking-tight text-white">
                StoryCut
              </span>
            </Link>

            <nav aria-label="Story creation progress" className="hidden md:block">
              <ol className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#141417] p-0.5">
                {steps.map((step) => {
                  const complete = step.number < activeStep;
                  const active = step.number === activeStep;
                  return (
                    <li
                      key={step.number}
                      aria-current={active ? "step" : undefined}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? "bg-[#f5b82e]/15 text-[#f5b82e]"
                          : complete
                            ? "text-emerald-300"
                            : "text-zinc-500"
                      }`}
                    >
                      {complete && (
                        <Check className="h-3 w-3" aria-hidden="true" />
                      )}
                      {step.title}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-md border border-white/[0.08] bg-[#141417] px-2.5 py-1 font-mono text-[11px] tabular-nums text-zinc-300 sm:inline-flex">
              {String(panels.length).padStart(2, "0")} / {MAX_PANELS} · {readingOrder.toUpperCase()}
            </span>
            <Link href="/" className="button-quiet text-xs">
              Exit
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1480px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(380px,.85fr)]">
          <div className="space-y-5">
            <PanelSlicer
              onPanelsChange={handlePanelsChange}
              readingOrder={readingOrder}
              onReadingOrderChange={setReadingOrder}
            />

            <section
              className="rounded-xl border border-white/[0.08] bg-[#141417] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6"
              aria-labelledby="direction-title"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#f5b82e]">
                    Step 2 · Story &amp; Voice
                  </p>
                  <h2
                    id="direction-title"
                    className="mt-0.5 text-lg font-semibold tracking-tight text-white"
                  >
                    Gemini Script Generator
                  </h2>
                </div>
                {voiceReady && (
                  <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-300">
                    Voiceover synced
                  </span>
                )}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_170px]">
                <div>
                  <label className="field-label" htmlFor="story-prompt">
                    Story context (optional)
                  </label>
                  <textarea
                    id="story-prompt"
                    placeholder="Optional: add character names, genre, or scene notes — or leave blank to generate directly from the images."
                    className="field-input min-h-16 resize-y"
                    value={storyPrompt}
                    maxLength={500}
                    onChange={(event) => setStoryPrompt(event.target.value)}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="story-tone">
                    Tone
                  </label>
                  <select
                    id="story-tone"
                    className="field-input"
                    value={tone}
                    onChange={(event) => setTone(event.target.value as StoryTone)}
                  >
                    {TONES.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <VoiceLibraryPicker
                selectedVoiceId={selectedVoiceId}
                onSelectVoice={setSelectedVoiceId}
                onApplyToAllBeats={applyVoiceToAllBeats}
                hasBeats={beats.length > 0}
              />

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#f5b82e] px-4 py-2 text-sm font-semibold text-zinc-950 transition hover:bg-[#fbbf24] disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => void generateScriptAndVoice()}
                  disabled={
                    isGeneratingAll ||
                    isMatching ||
                    isGeneratingVoice ||
                    panels.length === 0
                  }
                >
                  {isGeneratingAll || isMatching || isGeneratingVoice ? (
                    <LoaderCircle
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  )}
                  {isMatching
                    ? matchProgress || "Generating script..."
                    : isGeneratingVoice
                      ? voiceProgress || "Generating voiceover..."
                      : "Generate Script & Voiceover"}
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void matchPanels()}
                  disabled={
                    isGeneratingAll ||
                    isMatching ||
                    isGeneratingVoice ||
                    panels.length === 0
                  }
                >
                  Script only
                </button>
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => void generateVoice()}
                  disabled={
                    isGeneratingAll ||
                    isMatching ||
                    isGeneratingVoice ||
                    beats.length === 0
                  }
                >
                  Voiceover only
                </button>
              </div>

              {error && (
                <p
                  className="mt-3 rounded-lg border border-rose-900/70 bg-rose-950/30 p-3 text-sm text-rose-200"
                  role="alert"
                >
                  {error}
                </p>
              )}
              {notice && (
                <p
                  className={`mt-3 rounded-lg border p-3 text-sm ${
                    notice.startsWith("Running in Preview Mode") ||
                    notice.startsWith("ElevenLabs quota")
                      ? "border-amber-900/70 bg-amber-950/30 text-amber-100"
                      : "border-emerald-900/70 bg-emerald-950/30 text-emerald-100"
                  }`}
                  role="status"
                >
                  {notice}
                </p>
              )}

              {detectedReadingDirection && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-[#0c0c0e]/90 p-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5b82e]">
                        <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                        Detected reading order:{" "}
                        {detectedReadingDirection === "rtl"
                          ? "Right-to-Left (Manga)"
                          : "Left-to-Right (Comic / Webtoon)"}
                      </span>
                      {readingOrder === detectedReadingDirection && (
                        <span className="rounded border border-emerald-800/80 bg-emerald-950/40 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          Synced with slicer
                        </span>
                      )}
                    </div>
                    {detectedReadingDirectionReason && (
                      <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                        {detectedReadingDirectionReason}
                      </p>
                    )}
                  </div>
                  {readingOrder !== detectedReadingDirection && (
                    <button
                      type="button"
                      onClick={() => setReadingOrder(detectedReadingDirection)}
                      className="shrink-0 rounded-md border border-[#f5b82e]/50 bg-[#f5b82e]/10 px-3 py-1.5 text-xs font-semibold text-[#f5b82e] transition hover:bg-[#f5b82e]/20"
                    >
                      Sync slicer to {detectedReadingDirection.toUpperCase()}
                    </button>
                  )}
                </div>
              )}

              {generatedScript && (
                <div className="mt-4 rounded-lg border border-white/[0.07] bg-[#0c0c0e]/90 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowScriptPreview((prev) => !prev)}
                      className="text-xs font-semibold text-zinc-200 transition hover:text-white"
                    >
                      Generated Script ({beats.filter((b) => b.narration.trim()).length} lines) ·{" "}
                      <span className="text-[#f5b82e]">
                        {showScriptPreview ? "Hide" : "Show"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyGeneratedScript()}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#141417] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:text-white"
                    >
                      {copiedScript ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copiedScript ? "Copied" : "Copy script"}
                    </button>
                  </div>
                  {showScriptPreview && (
                    <pre className="mt-2.5 max-h-44 overflow-y-auto whitespace-pre-wrap border-t border-white/[0.06] pt-2.5 font-sans text-xs leading-relaxed text-zinc-300">
                      {generatedScript}
                    </pre>
                  )}
                </div>
              )}
            </section>

            <BeatEditor
              panels={panels}
              beats={beats}
              tone={tone}
              defaultVoiceId={selectedVoiceId}
              onChange={updateBeat}
            />
          </div>

          <div className="lg:sticky lg:top-16">
            <StoryRemotionPlayer
              beats={beats}
              tone={tone}
              onGenerateVoice={() => void generateVoice()}
              isGeneratingVoice={isGeneratingVoice}
              onGenerateAll={() => void generateScriptAndVoice()}
              isGeneratingAll={isGeneratingAll}
              hasScript={generatedScript.length > 0}
              autoPlayNonce={autoPlayNonce}
            />
          </div>
        </div>
      </div>
    </main>
  );
}
