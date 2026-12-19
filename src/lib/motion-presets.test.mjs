import assert from "node:assert/strict";
import { test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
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
} from "./motion-presets.ts";
import { createStoryProjectArchive } from "./story-export.ts";
import {
  validateMatchResponse,
  validatePanelMatches,
} from "./story-validation.ts";
import { MOTION_TYPES } from "../types/story.ts";

const SAMPLE_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WXYAAAAASUVORK5CYII=";

test("defines exactly 100 unique manga-recapper presets across 10 categories and 10 base animations", () => {
  assert.equal(BASE_MOTION_TYPES.length, 10);
  assert.equal(MOTION_PRESET_CATEGORIES.length, 10);
  assert.equal(MOTION_PRESETS.length, 100);
  assert.equal(MOTION_PRESET_IDS.length, 100);
  assert.equal(MOTION_TYPES.length, 100);

  const uniqueIds = new Set(MOTION_PRESETS.map((preset) => preset.id));
  const uniqueLabels = new Set(MOTION_PRESETS.map((preset) => preset.label));
  assert.equal(uniqueIds.size, 100);
  assert.equal(uniqueLabels.size, 100);
  assert.deepEqual([...MOTION_PRESET_IDS], [...uniqueIds]);
  assert.deepEqual([...MOTION_TYPES], [...uniqueIds]);

  const categoryCounts = new Map();
  const usedBaseAnimations = new Set();
  const validCategories = new Set(MOTION_PRESET_CATEGORIES);
  const validBaseTypes = new Set(BASE_MOTION_TYPES);

  for (const preset of MOTION_PRESETS) {
    assert.match(preset.id, /^[a-z0-9_]+$/);
    assert.ok(preset.label.trim().length > 0);
    assert.ok(preset.description.trim().length > 0);
    assert.ok(validCategories.has(preset.category));
    assert.ok(validBaseTypes.has(preset.baseAnimation));
    assert.ok(preset.intensity >= 0.7 && preset.intensity <= 1.35);

    categoryCounts.set(
      preset.category,
      (categoryCounts.get(preset.category) ?? 0) + 1,
    );
    usedBaseAnimations.add(preset.baseAnimation);

    assert.equal(getMotionPreset(preset.id)?.id, preset.id);
    assert.equal(getMotionPresetLabel(preset.id), preset.label);

    const resolved = resolveMotionAnimation(preset.id);
    assert.equal(resolved.baseAnimation, preset.baseAnimation);
    assert.equal(resolved.intensity, preset.intensity);
    assert.equal(resolved.reverse, Boolean(preset.reverse));
  }

  for (const category of MOTION_PRESET_CATEGORIES) {
    assert.equal(categoryCounts.get(category), 10);
  }
  assert.equal(usedBaseAnimations.size, BASE_MOTION_TYPES.length);

  for (const baseType of BASE_MOTION_TYPES) {
    const resolved = resolveMotionAnimation(baseType);
    assert.equal(resolved.baseAnimation, baseType);
    assert.equal(resolved.intensity, 1);
    assert.equal(resolved.reverse, false);
    assert.ok(getMotionPresetLabel(baseType).length > 0);
  }

  assert.ok(uniqueIds.has(DEFAULT_MOTION_PRESET_ID));
  assert.equal(resolveMotionAnimation("unknown_motion").baseAnimation, "zoom_in");
});

test("validatePanelMatches and validateMatchResponse accept all 100 presets and 10 base motions, rejecting unknown ones", () => {
  const allAcceptedMotions = [...MOTION_PRESET_IDS, ...BASE_MOTION_TYPES];

  for (const motion of allAcceptedMotions) {
    const panelMatches = validatePanelMatches(
      [
        {
          panel_id: 1,
          narration: "A shadow falls over the citadel gate.",
          sfx: "low rumble",
          motion,
          duration_sec: 4,
        },
      ],
      [1],
    );
    assert.ok(panelMatches, `validatePanelMatches should accept ${motion}`);
    assert.equal(panelMatches[0]?.motion, motion);

    const fullResponse = validateMatchResponse(
      {
        readingDirection: "rtl",
        readingDirectionReason: "Manga speech bubbles flow right to left.",
        beats: [
          {
            panel_id: 1,
            narration: "A shadow falls over the citadel gate.",
            sfx: "low rumble",
            motion,
            duration_sec: 4,
            chapter: "Chapter 1: Gate",
            sceneLabel: "Arrival",
            matchedPanels: [1],
            reason: "Establishes the opening arrival.",
          },
        ],
      },
      [1],
    );
    assert.ok(fullResponse, `validateMatchResponse should accept ${motion}`);
    assert.equal(fullResponse.beats[0]?.motion, motion);
  }

  for (const invalidMotion of ["barrel_roll", "", "zoom-in", "CUSTOM_PAN"]) {
    assert.equal(
      validatePanelMatches(
        [
          {
            panel_id: 1,
            narration: "Invalid motion check.",
            sfx: "whoosh",
            motion: invalidMotion,
            duration_sec: 4,
          },
        ],
        [1],
      ),
      null,
    );

    assert.equal(
      validateMatchResponse(
        {
          readingDirection: "ltr",
          readingDirectionReason: "Left-to-right comic panels.",
          beats: [
            {
              panel_id: 1,
              narration: "Invalid motion check.",
              sfx: "whoosh",
              motion: invalidMotion,
              duration_sec: 4,
              chapter: "Chapter 1",
              sceneLabel: "Test",
              matchedPanels: [1],
              reason: "Test",
            },
          ],
        },
        [1],
      ),
      null,
    );
  }
});

test("computeMotionTransform animates all 100 presets and 10 base motions with overscan safety and reducedMotion identity", () => {
  const durationInFrames = 120;
  const samplePoints = [
    { frame: 0, progress: 0 },
    { frame: 10, progress: 10 / 119 },
    { frame: 60, progress: 0.5 },
    { frame: 120, progress: 1 },
  ];

  const allMotions = [...MOTION_PRESET_IDS, ...BASE_MOTION_TYPES];

  for (const motion of allMotions) {
    const samples = samplePoints.map(({ frame, progress }) =>
      computeMotionTransform(motion, progress, frame, durationInFrames),
    );

    const first = samples[0];
    const hasVariation = samples.some(
      (sample) =>
        Math.abs(sample.scale - first.scale) > 1e-4 ||
        Math.abs(sample.panX - first.panX) > 1e-4 ||
        Math.abs(sample.panY - first.panY) > 1e-4 ||
        Math.abs(sample.rotateDeg - first.rotateDeg) > 1e-4 ||
        Math.abs(sample.shakeX - first.shakeX) > 1e-4 ||
        Math.abs(sample.shakeY - first.shakeY) > 1e-4,
    );
    assert.ok(hasVariation, `Expected non-static motion for ${motion}`);

    for (const optionSet of [
      { reducedMotion: false },
      { reducedMotion: false, tone: "Action", cameraShake: true },
    ]) {
      for (const { frame, progress } of samplePoints) {
        const t = computeMotionTransform(
          motion,
          progress,
          frame,
          durationInFrames,
          optionSet,
        );
        assert.ok(
          t.scale >= 1.0 && t.scale <= 1.1,
          `${motion} scale ${t.scale} out of [1.00, 1.10] range`,
        );
        assert.ok(Math.abs(t.panX) <= 2.8, `${motion} panX out of bounds`);
        assert.ok(Math.abs(t.panY) <= 2.8, `${motion} panY out of bounds`);
        assert.ok(Math.abs(t.rotateDeg) <= 1.7, `${motion} rotateDeg out of bounds`);
        assert.ok(Math.abs(t.shakeX) <= 5, `${motion} shakeX out of bounds`);
        assert.ok(Math.abs(t.shakeY) <= 5, `${motion} shakeY out of bounds`);

        const maxPanMargin = Math.max(Math.abs(t.panX), Math.abs(t.panY)) / 100;
        const hasShake =
          t.shakeX !== 0 ||
          t.shakeY !== 0 ||
          resolveMotionAnimation(motion).baseAnimation === "impact_shake";
        const needsOverscan = maxPanMargin > 0 || t.rotateDeg !== 0 || hasShake;
        if (needsOverscan) {
          const overscanMargin = (t.scale - 1.02) / 2;
          assert.ok(
            (t.scale - 1.0) / 2 > maxPanMargin &&
              overscanMargin + 1e-12 >= maxPanMargin,
            `${motion} overscan margin (${overscanMargin}) must cover pan margin (${maxPanMargin})`,
          );

          const requiredScale =
            1.02 +
            2 * maxPanMargin +
            (t.rotateDeg !== 0 ? 0.03 : 0) +
            (hasShake ? 0.02 : 0);
          assert.ok(
            t.scale + 1e-12 >= requiredScale,
            `${motion} scale ${t.scale} < required ${requiredScale}`,
          );
        }
      }
    }

    const reduced = computeMotionTransform(motion, 0.5, 60, durationInFrames, {
      reducedMotion: true,
      tone: "Action",
      cameraShake: true,
    });
    assert.deepEqual(reduced, {
      scale: 1,
      panX: 0,
      panY: 0,
      rotateDeg: 0,
      shakeX: 0,
      shakeY: 0,
    });
  }
});

test("createStoryProjectArchive serializes both preset motion ID and baseMotion into beats.json and project.json", () => {
  const sampleBeats = [
    {
      panelId: 1,
      imageUrl: SAMPLE_PNG_DATA_URL,
      narration: "The gate opens.",
      sfx: "stone grind",
      motion: "dungeon_gate_reveal",
      durationSec: 4,
    },
    {
      panelId: 2,
      imageUrl: SAMPLE_PNG_DATA_URL,
      narration: "Steel flashes in the dark.",
      sfx: "blade slash",
      motion: "sword_slash_whip",
      durationSec: 3.5,
      cameraShake: true,
    },
    {
      panelId: 3,
      imageUrl: SAMPLE_PNG_DATA_URL,
      narration: "A legacy base animation remains supported.",
      sfx: "wind",
      motion: "zoom_in",
      durationSec: 4,
    },
  ];

  const archive = createStoryProjectArchive({
    beats: sampleBeats,
    aspectRatio: "portrait",
    tone: "Action",
  });

  const files = unzipSync(archive);
  assert.ok(files["beats.json"]);
  assert.ok(files["project.json"]);

  for (const manifestName of ["beats.json", "project.json"]) {
    const manifest = JSON.parse(strFromU8(files[manifestName]));
    assert.equal(manifest.beats.length, 3);
    assert.equal(manifest.beats[0]?.motion, "dungeon_gate_reveal");
    assert.equal(manifest.beats[0]?.baseMotion, "tilt_up");
    assert.equal(manifest.beats[1]?.motion, "sword_slash_whip");
    assert.equal(manifest.beats[1]?.baseMotion, "pan_right");
    assert.equal(manifest.beats[2]?.motion, "zoom_in");
    assert.equal(manifest.beats[2]?.baseMotion, "zoom_in");
  }
});
