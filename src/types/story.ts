import {
  BASE_MOTION_TYPES,
  DEFAULT_MOTION_PRESET_ID,
  MOTION_PRESETS,
  MOTION_PRESET_CATEGORIES,
  MOTION_PRESET_IDS,
  computeMotionTransform,
  getMotionPreset,
  getMotionPresetLabel,
  resolveMotionAnimation,
} from "../lib/motion-presets.ts";
import type {
  BaseMotionType,
  ComputeMotionTransformOptions,
  MotionPreset,
  MotionPresetCategory,
  MotionPresetId,
  MotionTransform,
} from "../lib/motion-presets.ts";

export {
  BASE_MOTION_TYPES,
  DEFAULT_MOTION_PRESET_ID,
  MOTION_PRESETS,
  MOTION_PRESET_CATEGORIES,
  MOTION_PRESET_IDS,
  computeMotionTransform,
  getMotionPreset,
  getMotionPresetLabel,
  resolveMotionAnimation,
};
export type {
  BaseMotionType,
  ComputeMotionTransformOptions,
  MotionPreset,
  MotionPresetCategory,
  MotionPresetId,
  MotionTransform,
};

export const MOTION_TYPES = MOTION_PRESET_IDS;

export type MotionType = MotionPresetId | BaseMotionType;
export type StoryTone = "Dramatic" | "Suspense" | "Action";
export type ReadingOrder = "ltr" | "rtl";
export type StoryAspectRatio = "landscape" | "portrait";
export type CaptionStyle = "off" | "word" | "line";
export type FrameFit = "contain" | "cover";

export interface StoryPanel {
  id: number;
  imageUrl: string;
  width: number;
  height: number;
  row: number;
  column: number;
}

export interface StoryBeat {
  panelId: number;
  imageUrl: string;
  narration: string;
  sfx: string;
  motion: MotionType;
  durationSec: number;
  cameraShake?: boolean;
  audioUrl?: string | null;
  audioSource?: "generated" | "custom" | null;
  audioFileName?: string | null;
  audioDurationSec?: number | null;
  voiceId?: string | null;
  chapter?: string;
  sceneLabel?: string;
  matchedPanels?: number[];
  reason?: string;
}

export interface PanelMatch {
  panel_id: number;
  narration: string;
  sfx: string;
  motion: MotionType;
  duration_sec: number;
}
