"use client";

import { Player, type CallbackListener, type PlayerRef } from "@remotion/player";
import {
  Captions,
  Download,
  Film,
  LoaderCircle,
  Mic2,
  Smartphone,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createStoryProjectArchiveAsync } from "@/lib/story-export";
import StoryComposition from "@/remotion/StoryComposition";
import type {
  CaptionStyle,
  FrameFit,
  StoryAspectRatio,
  StoryBeat,
  StoryTone,
} from "@/types/story";

interface StoryRemotionPlayerProps {
  beats: StoryBeat[];
  tone: StoryTone;
  onGenerateVoice?: () => void;
  isGeneratingVoice?: boolean;
  onGenerateAll?: () => void;
  isGeneratingAll?: boolean;
  hasScript?: boolean;
  autoPlayNonce?: number;
}

const FPS = 30;
const CROSSFADE_FRAMES = 10;

export function computeBeatRanges(beats: StoryBeat[]) {
  let cursor = 0;
  return beats.map((beat, index) => {
    const frames = Math.max(1, Math.round(beat.durationSec * FPS));
    const startFrame = cursor;
    const endFrame = startFrame + frames;
    const overlap =
      index < beats.length - 1
        ? Math.min(CROSSFADE_FRAMES, Math.floor(frames / 2))
        : 0;
    cursor += frames - overlap;
    return { beat, index, startFrame, endFrame };
  });
}

export type BeatRange = ReturnType<typeof computeBeatRanges>[number];

export function selectActiveAudioRange(
  ranges: BeatRange[],
  frame: number,
  currentAudioBeatKey: string | null,
  currentSpeechBeatKey: string | null,
  forceSeek = false,
): BeatRange | undefined {
  const matching = ranges.filter(
    (range) => frame >= range.startFrame && frame < range.endFrame,
  );
  if (matching.length === 0) {
    return undefined;
  }

  if (!forceSeek) {
    if (currentAudioBeatKey !== null) {
      const stillPlayingAudio = matching.find(
        (range) =>
          range.beat.audioUrl &&
          `${range.index}:${range.beat.audioUrl}` === currentAudioBeatKey,
      );
      if (stillPlayingAudio) {
        return stillPlayingAudio;
      }
    }
    if (currentSpeechBeatKey !== null) {
      const stillSpeaking = matching.find(
        (range) =>
          !range.beat.audioUrl &&
          `speech:${range.index}:${range.beat.narration.trim()}` ===
            currentSpeechBeatKey,
      );
      if (stillSpeaking) {
        return stillSpeaking;
      }
    }
  }

  return (
    [...matching].reverse().find((range) => Boolean(range.beat.audioUrl)) ??
    matching[matching.length - 1]
  );
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  return window.AudioContext ?? win.webkitAudioContext ?? null;
}

let sharedAudioContext: AudioContext | null = null;
let sharedGainNode: GainNode | null = null;

export function getOrCreateSharedAudioEngine(): {
  ctx: AudioContext;
  gain: GainNode;
} {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) {
    throw new Error("Web Audio API is not supported in this browser.");
  }
  if (!sharedAudioContext || sharedAudioContext.state === "closed") {
    const ctx = new AudioCtx();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    sharedAudioContext = ctx;
    sharedGainNode = gain;
  }
  return { ctx: sharedAudioContext, gain: sharedGainNode! };
}

export function unlockTimelineAudioContext() {
  try {
    const { ctx } = getOrCreateSharedAudioEngine();
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore when Web Audio API is unavailable
  }
}

export default function StoryRemotionPlayer({
  beats,
  tone,
  onGenerateVoice,
  isGeneratingVoice = false,
  onGenerateAll,
  isGeneratingAll = false,
  hasScript = false,
  autoPlayNonce = 0,
}: StoryRemotionPlayerProps) {
  const [aspectRatio, setAspectRatio] =
    useState<StoryAspectRatio>("landscape");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [captionStyle, setCaptionStyle] = useState<CaptionStyle>("word");
  const [frameFit, setFrameFit] = useState<FrameFit>("contain");
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportNotice, setExportNotice] = useState("");
  const [audioError, setAudioError] = useState("");
  const [playingBeatNumber, setPlayingBeatNumber] = useState<number | null>(null);
  const [speakingBeatNumber, setSpeakingBeatNumber] = useState<number | null>(null);
  const playerRef = useRef<PlayerRef>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const bufferCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const decodePromiseCacheRef = useRef<Map<string, Promise<AudioBuffer>>>(new Map());
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const activeBeatKeyRef = useRef<string | null>(null);
  const finishedBeatKeyRef = useRef<string | null>(null);
  const activeSpeechBeatKeyRef = useRef<string | null>(null);
  const isPlayingRef = useRef(false);
  const lastFrameRef = useRef(0);
  const playGenerationRef = useRef(0);
  const beatRangesRef = useRef<ReturnType<typeof computeBeatRanges>>([]);
  const lastAutoPlayNonceRef = useRef(0);

  const loadAudioBuffer = useCallback(
    async (ctx: AudioContext, url: string): Promise<AudioBuffer> => {
      const cached = bufferCacheRef.current.get(url);
      if (cached) {
        return cached;
      }
      const inFlight = decodePromiseCacheRef.current.get(url);
      if (inFlight) {
        return inFlight;
      }
      const promise = (async () => {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error("Could not load voiceover audio.");
        }
        const decoded = await ctx.decodeAudioData(await response.arrayBuffer());
        bufferCacheRef.current.set(url, decoded);
        return decoded;
      })().finally(() => {
        decodePromiseCacheRef.current.delete(url);
      });
      decodePromiseCacheRef.current.set(url, promise);
      return promise;
    },
    [],
  );

  const ensureAudioContext = useCallback(() => {
    const engine = getOrCreateSharedAudioEngine();
    gainNodeRef.current = engine.gain;
    return engine;
  }, []);

  const stopActiveSource = useCallback(() => {
    playGenerationRef.current += 1;
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.onended = null;
        activeSourceRef.current.stop();
        activeSourceRef.current.disconnect();
      } catch {
        // Source may already be stopped
      }
      activeSourceRef.current = null;
    }
    activeBeatKeyRef.current = null;
    if (
      activeSpeechBeatKeyRef.current !== null &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
    }
    activeSpeechBeatKeyRef.current = null;
    setPlayingBeatNumber(null);
    setSpeakingBeatNumber(null);
  }, []);

  useEffect(() => {
    return () => {
      stopActiveSource();
    };
  }, [stopActiveSource]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  const durationInFrames = useMemo(
    () =>
      Math.max(
        1,
        beats.reduce((total, beat, index) => {
          const frames = Math.max(1, Math.round(beat.durationSec * FPS));
          const overlap =
            index < beats.length - 1
              ? Math.min(CROSSFADE_FRAMES, Math.floor(frames / 2))
              : 0;
          return total + frames - overlap;
        }, 0),
      ),
    [beats],
  );
  const beatRanges = useMemo(() => computeBeatRanges(beats), [beats]);
  useLayoutEffect(() => {
    beatRangesRef.current = beatRanges;
  }, [beatRanges]);

  useEffect(() => {
    const urls = Array.from(
      new Set(
        beats
          .map((beat) => beat.audioUrl)
          .filter((url): url is string => Boolean(url)),
      ),
    );
    if (urls.length === 0) {
      return;
    }

    let cancelled = false;
    const decodeAll = async () => {
      try {
        const { ctx } = ensureAudioContext();
        for (const url of urls) {
          if (cancelled || bufferCacheRef.current.has(url)) {
            continue;
          }
          await loadAudioBuffer(ctx, url);
        }
        if (!cancelled) {
          setAudioError("");
        }
      } catch (caught) {
        if (!cancelled) {
          setAudioError(
            caught instanceof Error
              ? caught.message
              : "Could not decode voiceover audio.",
          );
        }
      }
    };

    void decodeAll();
    return () => {
      cancelled = true;
    };
  }, [beats, ensureAudioContext, loadAudioBuffer]);

  const syncAudioToFrame = useCallback(
    async (frame: number, shouldPlay: boolean, forceSeek = false) => {
      if (!shouldPlay) {
        stopActiveSource();
        return;
      }

      const ranges = beatRangesRef.current;
      const active = selectActiveAudioRange(
        ranges,
        frame,
        activeSourceRef.current ? activeBeatKeyRef.current : null,
        activeSpeechBeatKeyRef.current,
        forceSeek,
      );

      if (!active) {
        stopActiveSource();
        return;
      }

      const player = playerRef.current;
      const isMuted = player?.isMuted() ?? false;

      if (!active.beat.audioUrl) {
        const narration = active.beat.narration.trim();
        const speechKey = `speech:${active.index}:${narration}`;

        if (activeSourceRef.current || activeBeatKeyRef.current) {
          stopActiveSource();
        }

        if (
          narration.length > 0 &&
          !isMuted &&
          typeof window !== "undefined" &&
          "speechSynthesis" in window
        ) {
          if (!forceSeek && activeSpeechBeatKeyRef.current === speechKey) {
            return;
          }
          window.speechSynthesis.cancel();
          activeSpeechBeatKeyRef.current = speechKey;
          setSpeakingBeatNumber(active.index + 1);
          const utterance = new SpeechSynthesisUtterance(narration);
          utterance.volume = player?.getVolume() ?? 1;
          utterance.rate = 1.02;
          utterance.onend = () => {
            if (activeSpeechBeatKeyRef.current === speechKey) {
              activeSpeechBeatKeyRef.current = null;
              setSpeakingBeatNumber(null);
            }
          };
          utterance.onerror = () => {
            if (activeSpeechBeatKeyRef.current === speechKey) {
              activeSpeechBeatKeyRef.current = null;
              setSpeakingBeatNumber(null);
            }
          };
          window.speechSynthesis.speak(utterance);
        } else if (activeSpeechBeatKeyRef.current !== null) {
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
          }
          activeSpeechBeatKeyRef.current = null;
          setSpeakingBeatNumber(null);
        }
        return;
      }

      if (frame < lastFrameRef.current || forceSeek) {
        finishedBeatKeyRef.current = null;
      }
      lastFrameRef.current = frame;

      const beatKey = `${active.index}:${active.beat.audioUrl}`;

      if (!forceSeek && finishedBeatKeyRef.current === beatKey) {
        return;
      }

      if (!forceSeek && activeBeatKeyRef.current === beatKey) {
        if (gainNodeRef.current && player) {
          gainNodeRef.current.gain.value = isMuted ? 0 : player.getVolume();
        }
        return;
      }

      stopActiveSource();
      activeBeatKeyRef.current = beatKey;
      const generation = playGenerationRef.current;

      try {
        const { ctx, gain } = ensureAudioContext();
        if (ctx.state === "suspended") {
          await ctx.resume();
        }

        const buffer = await loadAudioBuffer(ctx, active.beat.audioUrl);

        if (generation !== playGenerationRef.current || !isPlayingRef.current) {
          if (activeBeatKeyRef.current === beatKey) {
            activeBeatKeyRef.current = null;
          }
          return;
        }

        const offsetSec = Math.max(0, (frame - active.startFrame) / FPS);
        if (offsetSec >= buffer.duration) {
          if (activeBeatKeyRef.current === beatKey) {
            activeBeatKeyRef.current = null;
          }
          finishedBeatKeyRef.current = beatKey;
          return;
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(gain);
        gain.gain.value = player?.isMuted() ? 0 : (player?.getVolume() ?? 1);

        activeSourceRef.current = source;
        setPlayingBeatNumber(active.index + 1);
        setAudioError("");

        source.onended = () => {
          if (activeSourceRef.current === source) {
            activeSourceRef.current = null;
            if (activeBeatKeyRef.current === beatKey) {
              activeBeatKeyRef.current = null;
            }
            finishedBeatKeyRef.current = beatKey;
            setPlayingBeatNumber(null);
          }
        };

        source.start(0, offsetSec);
      } catch (caught) {
        if (generation === playGenerationRef.current) {
          if (activeBeatKeyRef.current === beatKey) {
            activeBeatKeyRef.current = null;
          }
          setAudioError(
            caught instanceof Error
              ? `Audio playback error: ${caught.message}`
              : "Audio playback failed.",
          );
        }
      }
    },
    [ensureAudioContext, loadAudioBuffer, stopActiveSource],
  );

  const hasPlayer = beats.length > 0;

  useEffect(() => {
    if (!hasPlayer) {
      return;
    }
    const player = playerRef.current;
    if (!player) {
      return;
    }

    const onPlay: CallbackListener<"play"> = () => {
      isPlayingRef.current = true;
      void syncAudioToFrame(player.getCurrentFrame(), true, true);
    };
    const onFrameUpdate: CallbackListener<"frameupdate"> = (event) => {
      void syncAudioToFrame(event.detail.frame, isPlayingRef.current);
    };
    const onSeeked: CallbackListener<"seeked"> = (event) => {
      void syncAudioToFrame(event.detail.frame, isPlayingRef.current, true);
    };
    const onPause: CallbackListener<"pause"> = () => {
      isPlayingRef.current = false;
      finishedBeatKeyRef.current = null;
      stopActiveSource();
    };
    const onEnded: CallbackListener<"ended"> = () => {
      isPlayingRef.current = false;
      finishedBeatKeyRef.current = null;
      stopActiveSource();
    };
    const onMuteChange: CallbackListener<"mutechange"> = (event) => {
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = event.detail.isMuted
          ? 0
          : player.getVolume();
      }
      if (
        event.detail.isMuted &&
        typeof window !== "undefined" &&
        "speechSynthesis" in window
      ) {
        window.speechSynthesis.cancel();
        activeSpeechBeatKeyRef.current = null;
        setSpeakingBeatNumber(null);
      }
    };
    const onVolumeChange: CallbackListener<"volumechange"> = (event) => {
      if (gainNodeRef.current) {
        gainNodeRef.current.gain.value = player.isMuted()
          ? 0
          : event.detail.volume;
      }
    };

    player.addEventListener("play", onPlay);
    player.addEventListener("frameupdate", onFrameUpdate);
    player.addEventListener("seeked", onSeeked);
    player.addEventListener("pause", onPause);
    player.addEventListener("ended", onEnded);
    player.addEventListener("mutechange", onMuteChange);
    player.addEventListener("volumechange", onVolumeChange);

    return () => {
      player.removeEventListener("play", onPlay);
      player.removeEventListener("frameupdate", onFrameUpdate);
      player.removeEventListener("seeked", onSeeked);
      player.removeEventListener("pause", onPause);
      player.removeEventListener("ended", onEnded);
      player.removeEventListener("mutechange", onMuteChange);
      player.removeEventListener("volumechange", onVolumeChange);
      stopActiveSource();
    };
  }, [hasPlayer, syncAudioToFrame, stopActiveSource]);

  useEffect(() => {
    if (!hasPlayer || autoPlayNonce <= 0 || autoPlayNonce === lastAutoPlayNonceRef.current) {
      return;
    }
    lastAutoPlayNonceRef.current = autoPlayNonce;
    const rafId = window.requestAnimationFrame(() => {
      const player = playerRef.current;
      if (!player) {
        return;
      }
      isPlayingRef.current = true;
      finishedBeatKeyRef.current = null;
      player.seekTo(0);
      player.play();
      void syncAudioToFrame(0, true, true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [autoPlayNonce, hasPlayer, syncAudioToFrame]);

  const dimensions =
    aspectRatio === "landscape"
      ? { width: 1280, height: 720 }
      : { width: 720, height: 1280 };
  const beatsWithAudio = beats.filter((beat) => Boolean(beat.audioUrl)).length;

  const exportProject = async () => {
    if (beats.length === 0 || isExporting) {
      return;
    }

    setIsExporting(true);
    setExportError("");
    setExportNotice("");

    try {
      const archive = await createStoryProjectArchiveAsync({
        beats,
        aspectRatio,
        tone,
      });
      const archiveCopy = new Uint8Array(archive);
      const blob = new Blob([archiveCopy.buffer], { type: "application/zip" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "storycut-project.zip";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportNotice("ZIP export started. Check your browser downloads.");
    } catch (caught) {
      setExportError(
        caught instanceof Error
          ? caught.message
          : "The project archive could not be created.",
      );
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section
      className="rounded-xl border border-white/[0.08] bg-[#141417] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-6"
      aria-labelledby="preview-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#f5b82e]">
            Step 3 · Program Monitor
          </p>
          <h2
            id="preview-title"
            className="mt-1 text-xl font-semibold tracking-tight text-white"
          >
            Timeline preview
          </h2>
          <p className="mt-1 text-sm leading-6 text-zinc-400">
            Ken Burns motion, active-line captions, and synced voiceover.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              className={`aspect-toggle ${aspectRatio === "landscape" ? "aspect-toggle-active" : ""}`}
              onClick={() => setAspectRatio("landscape")}
              aria-label="Use 16 by 9 landscape preview"
              aria-pressed={aspectRatio === "landscape"}
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              16:9
            </button>
            <button
              type="button"
              className={`aspect-toggle ${aspectRatio === "portrait" ? "aspect-toggle-active" : ""}`}
              onClick={() => setAspectRatio("portrait")}
              aria-label="Use 9 by 16 portrait preview"
              aria-pressed={aspectRatio === "portrait"}
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              9:16
            </button>
          </div>
          <div
            role="group"
            aria-label="Frame fit"
            className="flex items-center rounded-lg border border-zinc-800 bg-zinc-950 p-1"
          >
            {(
              [
                { value: "contain", label: "Framed" },
                { value: "cover", label: "Fill" },
              ] as const
            ).map((option) => {
              const active = frameFit === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFrameFit(option.value)}
                  aria-pressed={active}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-amber-400/15 text-amber-200"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <div
            role="group"
            aria-label="Caption style"
            className="flex items-center rounded-lg border border-zinc-800 bg-zinc-950 p-1"
          >
            <Captions className="mx-1.5 h-4 w-4 text-zinc-400" aria-hidden="true" />
            {(
              [
                { value: "off", label: "Off" },
                { value: "word", label: "Word-by-Word" },
                { value: "line", label: "Line" },
              ] as const
            ).map((option) => {
              const active = captionStyle === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setCaptionStyle(option.value)}
                  aria-pressed={active}
                  className={`rounded-md px-2 py-1 text-xs font-medium transition ${
                    active
                      ? "bg-amber-400/15 text-amber-200"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="button-secondary"
            onClick={() => void exportProject()}
            disabled={beats.length === 0 || isExporting}
          >
            {isExporting ? (
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            {isExporting ? "Preparing bundle..." : "Download Project Bundle"}
          </button>
        </div>
      </div>

      <p className="mt-4 text-xs leading-5 text-zinc-500">
        Downloads a ZIP bundle with the synced beats.json timeline, panel
        images, and any generated MP3 clips.
      </p>
      {beats.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-2">
          {beatsWithAudio > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              {playingBeatNumber !== null
                ? `Playing Panel ${playingBeatNumber} audio`
                : `Audio synced (${beatsWithAudio}/${beats.length} panels)`}
            </span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
                {speakingBeatNumber !== null ? (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {speakingBeatNumber !== null
                  ? `Speaking Panel ${speakingBeatNumber} (Browser Voice)`
                  : hasScript
                    ? "No voiceover audio yet (browser speech ready)"
                    : captionStyle !== "off"
                      ? "No script or subtitles yet — generate script or type narration"
                      : "No script or voiceover yet"}
              </span>
              {!hasScript && onGenerateAll ? (
                <button
                  type="button"
                  onClick={onGenerateAll}
                  disabled={isGeneratingAll || isGeneratingVoice}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isGeneratingAll ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mic2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {isGeneratingAll ? "Generating..." : "Generate Script & Voiceover"}
                </button>
              ) : (
                onGenerateVoice && (
                  <button
                    type="button"
                    onClick={onGenerateVoice}
                    disabled={isGeneratingVoice || isGeneratingAll}
                    className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isGeneratingVoice ? (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Mic2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {isGeneratingVoice ? "Generating..." : "Generate voiceover"}
                  </button>
                )
              )}
            </>
          )}
        </div>
      )}
      {audioError && (
        <p className="mt-2 text-xs text-rose-300" role="alert">
          {audioError}
        </p>
      )}
      {exportError && (
        <p className="mt-3 text-sm text-rose-300" role="alert">
          {exportError}
        </p>
      )}
      {exportNotice && (
        <p className="mt-3 text-sm text-emerald-300" role="status">
          {exportNotice}
        </p>
      )}

      {beats.length === 0 ? (
        <div className="mt-5 flex aspect-video flex-col items-center justify-center rounded-lg border border-dashed border-zinc-700 bg-zinc-950/70 text-center">
          <Film className="h-8 w-8 text-zinc-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            Preview appears when your first beat is ready
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Load the sample comic to test the full pipeline in seconds.
          </p>
        </div>
      ) : (
        <div
          onPointerDown={() => {
            try {
              const { ctx } = ensureAudioContext();
              if (ctx.state === "suspended") {
                void ctx.resume().catch(() => {});
              }
            } catch {
              // Ignore if Web Audio API is unavailable
            }
          }}
          className={`mx-auto mt-5 overflow-hidden rounded-lg border border-zinc-800 bg-black ${
            aspectRatio === "portrait" ? "max-w-[360px]" : "w-full"
          }`}
          style={{ aspectRatio: `${dimensions.width} / ${dimensions.height}` }}
        >
          <Player
            ref={playerRef}
            component={StoryComposition}
            inputProps={{
              beats,
              aspectRatio,
              tone,
              reducedMotion,
              captionStyle,
              frameFit,
              disableCompositionAudio: true,
            }}
            durationInFrames={durationInFrames}
            compositionWidth={dimensions.width}
            compositionHeight={dimensions.height}
            fps={FPS}
            controls
            loop
            initiallyMuted={false}
            acknowledgeRemotionLicense
            style={{ width: "100%", height: "100%" }}
            showVolumeControls
          />
        </div>
      )}
    </section>
  );
}
