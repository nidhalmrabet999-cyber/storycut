import type { StoryBeat } from "@/types/story";

export const TIMELINE_FPS = 30;
export const TIMELINE_CROSSFADE_FRAMES = 10;
export const VOICEOVER_END_PADDING_SEC = 0.55;

export interface BeatAudioRange {
  beat: StoryBeat;
  index: number;
  startFrame: number;
  endFrame: number;
}

export function computeBeatRanges(beats: StoryBeat[]): BeatAudioRange[] {
  let cursor = 0;
  return beats.map((beat, index) => {
    const frames = Math.max(1, Math.round(beat.durationSec * TIMELINE_FPS));
    const startFrame = cursor;
    const endFrame = startFrame + frames;
    const overlap =
      index < beats.length - 1
        ? Math.min(TIMELINE_CROSSFADE_FRAMES, Math.floor(frames / 2))
        : 0;
    cursor += frames - overlap;
    return { beat, index, startFrame, endFrame };
  });
}

export function selectActiveAudioRange(
  ranges: BeatAudioRange[],
  frame: number,
  currentAudioBeatKey: string | null,
  currentSpeechBeatKey: string | null,
  forceSeek = false,
): BeatAudioRange | undefined {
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

export function padDurationForVoiceover(
  audioDurationSec: number | null,
  currentDurationSec: number,
): number {
  if (
    audioDurationSec === null ||
    !Number.isFinite(audioDurationSec) ||
    audioDurationSec <= 0
  ) {
    return currentDurationSec;
  }

  return Math.max(
    currentDurationSec,
    Math.ceil((audioDurationSec + VOICEOVER_END_PADDING_SEC) * 10) / 10,
  );
}

async function decodeDurationWithWebAudio(
  audioUrl: string,
): Promise<number | null> {
  if (typeof window === "undefined") {
    return null;
  }
  const win = window as Window & { webkitAudioContext?: typeof AudioContext };
  const AudioCtx = window.AudioContext ?? win.webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }

  let ctx: AudioContext | null = null;
  try {
    const response = await fetch(audioUrl);
    if (!response.ok) {
      return null;
    }
    const bytes = await response.arrayBuffer();
    ctx = new AudioCtx();
    const decoded = await ctx.decodeAudioData(bytes);
    return Number.isFinite(decoded.duration) && decoded.duration > 0
      ? decoded.duration
      : null;
  } catch {
    return null;
  } finally {
    if (ctx && ctx.state !== "closed") {
      void ctx.close().catch(() => {});
    }
  }
}

export async function probeAudioDuration(
  audioUrl: string,
): Promise<number | null> {
  if (typeof window === "undefined") {
    return null;
  }

  const metadataDuration = await new Promise<number | null>((resolve) => {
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
      const duration =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : null;
      finish(duration);
    };
    audio.onerror = () => {
      finish(null);
    };
  });

  if (metadataDuration !== null) {
    return metadataDuration;
  }

  return decodeDurationWithWebAudio(audioUrl);
}
