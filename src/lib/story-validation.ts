import { BASE_MOTION_TYPES, MOTION_PRESET_IDS } from "./motion-presets.ts";
import type { MotionType, PanelMatch, ReadingOrder } from "@/types/story";

const MOTIONS = new Set<string>([
  ...MOTION_PRESET_IDS,
  ...BASE_MOTION_TYPES,
]);
const READING_ORDERS = new Set<string>(["ltr", "rtl"]);
const LEGACY_MATCH_KEYS = [
  "duration_sec",
  "motion",
  "narration",
  "panel_id",
  "sfx",
];
const ATTRIBUTION_MATCH_KEYS = [
  "chapter",
  "duration_sec",
  "matchedPanels",
  "motion",
  "narration",
  "panel_id",
  "reason",
  "sceneLabel",
  "sfx",
];

export interface PanelMatchBeat extends PanelMatch {
  chapter: string;
  sceneLabel: string;
  matchedPanels: number[];
  reason: string;
}

export interface MatchPanelsResponse {
  readingDirection: ReadingOrder;
  readingDirectionReason: string;
  beats: PanelMatchBeat[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMotionType(value: unknown): value is MotionType {
  return typeof value === "string" && MOTIONS.has(value);
}

function isReadingOrder(value: unknown): value is ReadingOrder {
  return typeof value === "string" && READING_ORDERS.has(value);
}

function hasExactKeys(keys: string[], expected: string[]): boolean {
  return (
    keys.length === expected.length &&
    keys.every((key, index) => key === expected[index])
  );
}

function validateBeatArray(
  value: unknown,
  expectedPanelIds: number[],
  requireAttribution: boolean,
): PanelMatchBeat[] | null {
  if (!Array.isArray(value) || value.length !== expectedPanelIds.length) {
    return null;
  }

  const validPanelIdSet = new Set(expectedPanelIds);
  const matches: PanelMatchBeat[] = [];

  for (const [index, item] of value.entries()) {
    if (!isRecord(item)) {
      return null;
    }

    const keys = Object.keys(item).sort();
    const isAttributionShape = hasExactKeys(keys, ATTRIBUTION_MATCH_KEYS);
    const isLegacyShape =
      !requireAttribution && hasExactKeys(keys, LEGACY_MATCH_KEYS);
    if (!isAttributionShape && !isLegacyShape) {
      return null;
    }

    const { panel_id, narration, sfx, motion, duration_sec } = item;
    if (
      typeof panel_id !== "number" ||
      panel_id !== expectedPanelIds[index] ||
      typeof narration !== "string" ||
      narration.trim().length === 0 ||
      narration.length > 140 ||
      typeof sfx !== "string" ||
      sfx.trim().length === 0 ||
      sfx.length > 80 ||
      !isMotionType(motion) ||
      typeof duration_sec !== "number" ||
      !Number.isFinite(duration_sec)
    ) {
      return null;
    }

    const clampedDuration =
      Math.round(Math.min(4, Math.max(1, duration_sec)) * 10) / 10;

    let chapter = "Chapter 1";
    let sceneLabel = `Panel ${panel_id}`;
    let matchedPanels = [panel_id];
    let reason = "Matched to panel sequence.";

    if (isAttributionShape) {
      const {
        chapter: rawChapter,
        sceneLabel: rawSceneLabel,
        matchedPanels: rawMatchedPanels,
        reason: rawReason,
      } = item;

      if (
        typeof rawChapter !== "string" ||
        rawChapter.trim().length === 0 ||
        rawChapter.length > 80 ||
        typeof rawSceneLabel !== "string" ||
        rawSceneLabel.trim().length === 0 ||
        rawSceneLabel.length > 80 ||
        typeof rawReason !== "string" ||
        rawReason.trim().length === 0 ||
        rawReason.length > 200 ||
        !Array.isArray(rawMatchedPanels) ||
        rawMatchedPanels.length === 0 ||
        rawMatchedPanels.length > expectedPanelIds.length ||
        rawMatchedPanels.some(
          (id) =>
            typeof id !== "number" ||
            !Number.isInteger(id) ||
            !validPanelIdSet.has(id),
        ) ||
        !rawMatchedPanels.includes(panel_id)
      ) {
        return null;
      }

      chapter = rawChapter.trim();
      sceneLabel = rawSceneLabel.trim();
      matchedPanels = Array.from(new Set(rawMatchedPanels as number[]));
      reason = rawReason.trim();
    }

    matches.push({
      panel_id,
      narration: narration.trim(),
      sfx: sfx.trim(),
      motion,
      duration_sec: clampedDuration,
      chapter,
      sceneLabel,
      matchedPanels,
      reason,
    });
  }

  return matches;
}

export function validatePanelMatches(
  value: unknown,
  expectedPanelIds: number[],
): PanelMatchBeat[] | null {
  return validateBeatArray(value, expectedPanelIds, false);
}

export function validateMatchResponse(
  value: unknown,
  expectedPanelIds: number[],
): MatchPanelsResponse | null {
  if (!isRecord(value)) {
    return null;
  }

  const { readingDirection, readingDirectionReason, beats } = value;
  if (
    !isReadingOrder(readingDirection) ||
    typeof readingDirectionReason !== "string" ||
    readingDirectionReason.trim().length === 0 ||
    readingDirectionReason.length > 240
  ) {
    return null;
  }

  const validatedBeats = validateBeatArray(beats, expectedPanelIds, true);
  if (!validatedBeats) {
    return null;
  }

  return {
    readingDirection,
    readingDirectionReason: readingDirectionReason.trim(),
    beats: validatedBeats,
  };
}

export function splitAxisByGutters(
  gutterPixelRatios: number[],
  minimumGutterLength: number,
  threshold = 0.98,
): Array<{ start: number; end: number }> {
  const firstContentPixel = gutterPixelRatios.findIndex(
    (ratio) => ratio < threshold,
  );
  if (firstContentPixel === -1) {
    return [];
  }

  let contentEnd = gutterPixelRatios.length;
  while (
    contentEnd > firstContentPixel &&
    gutterPixelRatios[contentEnd - 1] >= threshold
  ) {
    contentEnd -= 1;
  }

  const segments: Array<{ start: number; end: number }> = [];
  let segmentStart = firstContentPixel;
  let index = firstContentPixel;

  while (index < contentEnd) {
    if (gutterPixelRatios[index] < threshold) {
      index += 1;
      continue;
    }

    const gutterStart = index;
    while (
      index < contentEnd &&
      gutterPixelRatios[index] >= threshold
    ) {
      index += 1;
    }

    if (
      index - gutterStart >= minimumGutterLength &&
      gutterStart > segmentStart &&
      index < contentEnd
    ) {
      segments.push({ start: segmentStart, end: gutterStart });
      segmentStart = index;
    }
  }

  if (segmentStart < contentEnd) {
    segments.push({ start: segmentStart, end: contentEnd });
  }

  return segments;
}
