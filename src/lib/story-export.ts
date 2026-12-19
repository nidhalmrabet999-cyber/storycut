import { strToU8, zipSync } from "fflate";
import { resolveMotionAnimation } from "./motion-presets.ts";
import type {
  StoryAspectRatio,
  StoryBeat,
  StoryTone,
} from "@/types/story";

const FPS = 30;
const CROSSFADE_FRAMES = 10;

interface StoryProjectExport {
  beats: StoryBeat[];
  aspectRatio: StoryAspectRatio;
  tone: StoryTone;
}

const AUDIO_MIME_EXTENSIONS: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
};

const ACCEPTED_AUDIO_MIMES = Object.keys(AUDIO_MIME_EXTENSIONS);

function decodeDataUrl(
  dataUrl: string,
  acceptedMimeTypes: string[],
): { bytes: Uint8Array; extension: string } {
  const match =
    /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+)(?:;[a-z0-9=_-]+)*;base64,([A-Za-z0-9+/]+={0,2})$/i.exec(
      dataUrl.trim(),
    );
  const mimeType = match?.[1]?.toLowerCase();
  if (!match || !mimeType || !acceptedMimeTypes.includes(mimeType)) {
    throw new Error("A project image or audio clip has an unsupported format.");
  }

  const binary = atob(match[2]);
  const extension =
    mimeType === "image/jpeg"
      ? "jpg"
      : mimeType === "image/png"
        ? "png"
        : AUDIO_MIME_EXTENSIONS[mimeType] ?? "mp3";

  return {
    bytes: Uint8Array.from(binary, (character) => character.charCodeAt(0)),
    extension,
  };
}

function inferAudioExtension(
  contentType: string | null,
  fileName?: string | null,
): string {
  const cleanMime = contentType?.split(";")[0]?.trim().toLowerCase();
  if (cleanMime && AUDIO_MIME_EXTENSIONS[cleanMime]) {
    return AUDIO_MIME_EXTENSIONS[cleanMime];
  }
  const extMatch = /\.([a-z0-9]+)$/i.exec(fileName ?? "");
  const ext = extMatch?.[1]?.toLowerCase();
  if (ext && ["mp3", "wav", "m4a", "ogg", "webm"].includes(ext)) {
    return ext;
  }
  return "mp3";
}

function serializeBeat(
  beat: StoryBeat,
  startFrame: number,
  durationInFrames: number,
  imagePath: string,
  audioPath: string | null,
): Record<string, unknown> {
  return {
    panelId: beat.panelId,
    startFrame,
    durationInFrames,
    durationSec: beat.durationSec,
    narration: beat.narration,
    sfx: beat.sfx,
    motion: beat.motion,
    baseMotion: resolveMotionAnimation(beat.motion).baseAnimation,
    cameraShake: beat.cameraShake ?? false,
    ...(beat.chapter ? { chapter: beat.chapter } : {}),
    ...(beat.sceneLabel ? { sceneLabel: beat.sceneLabel } : {}),
    ...(beat.matchedPanels ? { matchedPanels: beat.matchedPanels } : {}),
    ...(beat.reason ? { reason: beat.reason } : {}),
    ...(beat.audioSource ? { audioSource: beat.audioSource } : {}),
    ...(beat.audioFileName ? { audioFileName: beat.audioFileName } : {}),
    ...(beat.voiceId ? { voiceId: beat.voiceId } : {}),
    image: imagePath,
    audio: audioPath,
  };
}

function buildArchiveManifest(
  projectBeats: Array<Record<string, unknown>>,
  aspectRatio: StoryAspectRatio,
  tone: StoryTone,
): Uint8Array {
  return strToU8(
    JSON.stringify(
      {
        schemaVersion: 1,
        app: "StoryCut Studio",
        createdAt: new Date().toISOString(),
        fps: FPS,
        aspectRatio,
        tone,
        transition: { type: "crossfade", durationInFrames: CROSSFADE_FRAMES },
        beats: projectBeats,
      },
      null,
      2,
    ),
  );
}

export function createStoryProjectArchive({
  beats,
  aspectRatio,
  tone,
}: StoryProjectExport): Uint8Array {
  const files: Record<string, Uint8Array> = {};
  let startFrame = 0;
  const projectBeats = beats.map((beat, index) => {
    const durationInFrames = Math.max(1, Math.round(beat.durationSec * FPS));
    const fileNumber = String(index + 1).padStart(2, "0");
    const image = decodeDataUrl(beat.imageUrl, ["image/png", "image/jpeg"]);
    const imagePath = `panels/panel-${fileNumber}.${image.extension}`;
    files[imagePath] = image.bytes;

    let audioPath: string | null = null;
    if (beat.audioUrl) {
      const audio = decodeDataUrl(beat.audioUrl, ACCEPTED_AUDIO_MIMES);
      audioPath = `audio/panel-${fileNumber}.${audio.extension}`;
      files[audioPath] = audio.bytes;
    }

    const result = serializeBeat(beat, startFrame, durationInFrames, imagePath, audioPath);
    startFrame +=
      durationInFrames - (index < beats.length - 1 ? CROSSFADE_FRAMES : 0);
    return result;
  });

  const manifestJson = buildArchiveManifest(projectBeats, aspectRatio, tone);
  files["beats.json"] = manifestJson;
  files["project.json"] = manifestJson;

  return zipSync(files, { level: 1 });
}

export async function createStoryProjectArchiveAsync({
  beats,
  aspectRatio,
  tone,
}: StoryProjectExport): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = {};
  let startFrame = 0;
  const projectBeats: Array<Record<string, unknown>> = [];

  for (const [index, beat] of beats.entries()) {
    const durationInFrames = Math.max(1, Math.round(beat.durationSec * FPS));
    const fileNumber = String(index + 1).padStart(2, "0");
    const image = decodeDataUrl(beat.imageUrl, ["image/png", "image/jpeg"]);
    const imagePath = `panels/panel-${fileNumber}.${image.extension}`;
    files[imagePath] = image.bytes;

    let audioPath: string | null = null;
    if (beat.audioUrl) {
      if (beat.audioUrl.startsWith("blob:")) {
        const response = await fetch(beat.audioUrl);
        if (!response.ok) {
          throw new Error(`Could not read audio clip for Beat ${index + 1}.`);
        }
        const bytes = new Uint8Array(await response.arrayBuffer());
        const extension = inferAudioExtension(
          response.headers.get("content-type"),
          beat.audioFileName,
        );
        audioPath = `audio/panel-${fileNumber}.${extension}`;
        files[audioPath] = bytes;
      } else {
        const audio = decodeDataUrl(beat.audioUrl, ACCEPTED_AUDIO_MIMES);
        audioPath = `audio/panel-${fileNumber}.${audio.extension}`;
        files[audioPath] = audio.bytes;
      }
    }

    projectBeats.push(
      serializeBeat(beat, startFrame, durationInFrames, imagePath, audioPath),
    );
    startFrame +=
      durationInFrames - (index < beats.length - 1 ? CROSSFADE_FRAMES : 0);
  }

  const manifestJson = buildArchiveManifest(projectBeats, aspectRatio, tone);
  files["beats.json"] = manifestJson;
  files["project.json"] = manifestJson;

  return zipSync(files, { level: 1 });
}
