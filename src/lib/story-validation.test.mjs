import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { getGutterRatioThreshold, isGutterPixel } from "./gutter-detection.ts";
import {
  HERKLIZ_BANNED_PHRASES,
  buildHerklizPromptInstructions,
} from "./herkliz-narration.ts";
import {
  VOICE_GENERATION_LIMIT,
  consumeVoiceGeneration,
} from "./ip-rate-limit.ts";
import { readLimitedJson } from "./read-limited-json.ts";
import { createStoryProjectArchive } from "./story-export.ts";
import {
  splitAxisByGutters,
  validateMatchResponse,
  validatePanelMatches,
} from "./story-validation.ts";
import {
  DEFAULT_ELEVENLABS_VOICE_ID,
  VOICE_LIBRARY,
  resolveElevenLabsVoiceId,
} from "./voice-library.ts";

test("validates one bounded beat for each panel in the requested order", () => {
  const result = validatePanelMatches(
    [
      {
        panel_id: 7,
        narration: "The storm swallowed the harbor.",
        sfx: "rain and thunder",
        motion: "zoom_in",
        duration_sec: 4,
      },
      {
        panel_id: 8,
        narration: "A lantern flickered in the fog.",
        sfx: "wind",
        motion: "pan_right",
        duration_sec: 5,
      },
    ],
    [7, 8],
  );

  assert.deepEqual(result?.map((beat) => beat.panel_id), [7, 8]);
});

test("rejects malformed or out-of-range model output", () => {
  const result = validatePanelMatches(
    [
      {
        panel_id: 7,
        narration: "A".repeat(141),
        sfx: "rain",
        motion: "zoom_in",
        duration_sec: 4,
      },
    ],
    [7],
  );

  assert.equal(result, null);
});

test("splits an axis at full-width light gutters but ignores outer margins", () => {
  const profile = [
    1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    1, 1,
  ];

  assert.deepEqual(splitAxisByGutters(profile, 6), [
    { start: 2, end: 10 },
    { start: 16, end: 26 },
  ]);
});

test("detects neutral dark gutters and exposes a bounded sensitivity threshold", () => {
  assert.equal(isGutterPixel(28, 29, 27, 255, 0), false);
  assert.equal(isGutterPixel(28, 29, 27, 255, 100), true);
  assert.equal(isGutterPixel(40, 100, 200, 255, 100), false);
  assert.ok(getGutterRatioThreshold(100) < getGutterRatioThreshold(0));
});

test("reads bounded JSON and rejects oversized request bodies", async () => {
  const validRequest = new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ text: "hello" }),
  });
  const oversizedRequest = new Request("http://localhost", {
    method: "POST",
    body: JSON.stringify({ text: "too large" }),
  });

  assert.deepEqual(await readLimitedJson(validRequest, 100), {
    value: { text: "hello" },
  });
  assert.deepEqual(await readLimitedJson(oversizedRequest, 4), {
    error: "too_large",
  });
});

test("limits voice generation per IP in a rolling hour and keeps sample previews separate", () => {
  const ip = `rate-limit-test-${Date.now()}`;
  const start = Date.now();

  assert.equal(VOICE_GENERATION_LIMIT, 120);
  for (let request = 0; request < VOICE_GENERATION_LIMIT; request += 1) {
    assert.equal(consumeVoiceGeneration(ip, start + request).allowed, true);
  }

  const blocked = consumeVoiceGeneration(ip, start + VOICE_GENERATION_LIMIT);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 3600);

  // Sample previews do not burn or get blocked by the main generation quota.
  assert.equal(
    consumeVoiceGeneration(ip, start + VOICE_GENERATION_LIMIT + 1, {
      isSample: true,
    }).allowed,
    true,
  );

  assert.equal(
    consumeVoiceGeneration(ip, start + 3_600_001).allowed,
    true,
  );
});

test("exports a synced project manifest, panel images, and available MP3 audio", () => {
  const archive = createStoryProjectArchive({
    aspectRatio: "landscape",
    tone: "Action",
    beats: [
      {
        panelId: 1,
        imageUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WXYAAAAASUVORK5CYII=",
        narration: "The signal returns.",
        sfx: "static",
        motion: "zoom_in",
        durationSec: 4,
        cameraShake: true,
        audioUrl: "data:audio/mpeg;base64,AAECAw==",
      },
      {
        panelId: 2,
        imageUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/WXYAAAAASUVORK5CYII=",
        narration: "The courier runs.",
        sfx: "footsteps",
        motion: "pan_right",
        durationSec: 3,
      },
    ],
  });
  const files = unzipSync(archive);
  const projectFile = files["project.json"];
  assert.ok(projectFile);
  const project = JSON.parse(strFromU8(projectFile));

  assert.deepEqual(project.beats.map((beat) => beat.startFrame), [0, 110]);
  assert.equal(project.beats[0]?.audio, "audio/panel-01.mp3");
  assert.equal(project.beats[0]?.cameraShake, true);
  assert.deepEqual(files["audio/panel-01.mp3"], Uint8Array.from([0, 1, 2, 3]));
  assert.ok(files["panels/panel-02.png"]);
});

test("validates reading direction and chapter/panel attribution in match responses", () => {
  const valid = validateMatchResponse(
    {
      readingDirection: "rtl",
      readingDirectionReason: "Speech bubbles and action lines flow right-to-left.",
      beats: [
        {
          panel_id: 1,
          narration: "Steel clashes in the alley.",
          sfx: "sword ring",
          motion: "impact_shake",
          duration_sec: 4,
          chapter: "Chapter 1: Neon Alley",
          sceneLabel: "First Clash",
          matchedPanels: [1, 2],
          reason: "Opens the confrontation with high-impact framing.",
        },
        {
          panel_id: 2,
          narration: "She steps back into the mist.",
          sfx: "footsteps",
          motion: "pan_left",
          duration_sec: 3,
          chapter: "Chapter 1: Neon Alley",
          sceneLabel: "Retreat",
          matchedPanels: [2],
          reason: "Follows the counter-step immediately after panel 1.",
        },
      ],
    },
    [1, 2],
  );

  assert.equal(valid?.readingDirection, "rtl");
  assert.equal(valid?.beats[0]?.chapter, "Chapter 1: Neon Alley");
  assert.deepEqual(valid?.beats[0]?.matchedPanels, [1, 2]);

  const invalidDirection = validateMatchResponse(
    {
      readingDirection: "ttb",
      readingDirectionReason: "Top to bottom",
      beats: valid?.beats ?? [],
    },
    [1, 2],
  );
  assert.equal(invalidDirection, null);

  const invalidMatchedPanels = validateMatchResponse(
    {
      readingDirection: "ltr",
      readingDirectionReason: "Standard comic grid.",
      beats: [
        {
          ...(valid?.beats[0] ?? {}),
          matchedPanels: [99],
        },
        valid?.beats[1],
      ],
    },
    [1, 2],
  );
  assert.equal(invalidMatchedPanels, null);
});

test("exposes 6+ creator voices in VOICE_LIBRARY and resolves preset IDs", () => {
  assert.ok(VOICE_LIBRARY.length >= 6);
  for (const voice of VOICE_LIBRARY) {
    assert.ok(voice.id.length > 0);
    assert.ok(voice.name.length > 0);
    assert.ok(voice.role.length > 0);
    assert.ok(voice.tone.length > 0);
    assert.ok(voice.description.length > 0);
    assert.ok(voice.elevenLabsVoiceId.length > 0);
    assert.ok(voice.sampleText.length > 0);
  }

  const actionHero = VOICE_LIBRARY.find((voice) => voice.id === "action-hero");
  assert.ok(actionHero);
  assert.equal(
    resolveElevenLabsVoiceId("action-hero"),
    actionHero.elevenLabsVoiceId,
  );
  assert.equal(resolveElevenLabsVoiceId("custom-voice-id"), "custom-voice-id");
  assert.equal(resolveElevenLabsVoiceId(undefined), DEFAULT_ELEVENLABS_VOICE_ID);
});

test("supports variable 1-4s durations with decimals and clamps out-of-range values", () => {
  const result = validatePanelMatches(
    [
      {
        panel_id: 1,
        narration: "Quick slash!",
        sfx: "blade",
        motion: "impact_shake",
        duration_sec: 1.54,
      },
      {
        panel_id: 2,
        narration: "Too short clamped.",
        sfx: "ping",
        motion: "zoom_in",
        duration_sec: 0.4,
      },
      {
        panel_id: 3,
        narration: "Too long clamped.",
        sfx: "wind",
        motion: "pan_right",
        duration_sec: 6.5,
      },
    ],
    [1, 2, 3],
  );

  assert.deepEqual(
    result?.map((beat) => beat.duration_sec),
    [1.5, 1, 4],
  );
});

test("builds Herkliz narration rules with anti-cliche blacklist, burstiness, ElevenLabs cadence, and Arabic Tashkeel", () => {
  const instructions = buildHerklizPromptInstructions().join("\n");
  for (const phrase of ["delve", "tapestry", "Little did he know", "In a world where"]) {
    assert.ok(HERKLIZ_BANNED_PHRASES.includes(phrase));
    assert.match(instructions, new RegExp(phrase, "i"));
  }
  assert.match(instructions, /Syntactic Burstiness/i);
  assert.match(instructions, /ElevenLabs Vocal Cadence/i);
  assert.match(instructions, /\.\.\./);
  assert.match(instructions, /—/);
  assert.match(instructions, /Tashkeel/i);
});
