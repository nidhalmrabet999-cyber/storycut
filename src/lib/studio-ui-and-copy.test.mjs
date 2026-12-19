import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../..");

function readRepoFile(relativePath) {
  return fs.readFileSync(path.join(ROOT_DIR, relativePath), "utf8");
}

function collectFiles(relativeDir, predicate) {
  const startDir = path.join(ROOT_DIR, relativeDir);
  if (!fs.existsSync(startDir)) {
    return [];
  }
  const results = [];
  const stack = [startDir];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (predicate(fullPath)) {
        results.push(path.relative(ROOT_DIR, fullPath).replaceAll("\\", "/"));
      }
    }
  }
  return results.sort();
}

test("R2: BeatEditor removes stacked Beat cards and renders a bounded merged timeline + 100-preset inspector", () => {
  const beatEditor = readRepoFile("src/components/BeatEditor.tsx");

  // Must not render stacked Beat 1 / Beat 2 cards or Beat-prefixed labels
  assert.doesNotMatch(beatEditor, /Beat\s+\$\{index \+ 1\}/);
  assert.doesNotMatch(beatEditor, /Beat\s+\{index \+ 1\}/);
  assert.doesNotMatch(beatEditor, /\bBeat\s+[12]\b/);
  assert.doesNotMatch(beatEditor, /Audio preview for Beat/);
  assert.doesNotMatch(beatEditor, /Remove audio for Beat/);

  // Must render bounded unified timeline/script list
  assert.match(beatEditor, /max-h-\[320px\][^"]*overflow-y-auto/);
  assert.match(beatEditor, /aria-label="Timeline panels"/);
  assert.match(beatEditor, /timelineQuery/);
  assert.match(beatEditor, /handleJumpToPanel/);

  // Must render compact per-panel inspector with navigation + core beat controls
  assert.match(beatEditor, /Panel \{activeIndex \+ 1\} of \{beats\.length\}/);
  assert.match(beatEditor, /onChange\(selectedBeat\.panelId,\s*\{\s*narration:/);
  assert.match(beatEditor, /onChange\(selectedBeat\.panelId,\s*\{\s*durationSec\s*\}\)/);
  assert.match(beatEditor, /onChange\(selectedBeat\.panelId,\s*\{\s*voiceId:/);
  assert.match(beatEditor, /onChange\(beat\.panelId,\s*\{[\s\S]*audioUrl:\s*blobUrl/);
  assert.match(beatEditor, /onChange\(beat\.panelId,\s*\{[\s\S]*audioUrl:\s*null/);

  // Must render searchable/categorized 100-preset selector with always-in-sync fallback option
  assert.match(beatEditor, /MOTION_PRESETS/);
  assert.match(beatEditor, /MOTION_PRESET_CATEGORIES/);
  assert.match(beatEditor, /motionSearch/);
  assert.match(beatEditor, /motionCategory/);
  assert.match(beatEditor, /!hasSelectedInFiltered/);
  assert.match(beatEditor, /filteredPresets\.map/);
  assert.match(beatEditor, /onChange\(selectedBeat\.panelId,\s*\{[\s\S]*motion:/);
});

test("R2: PanelSlicer bounds the 100-panel list height and StudioWorkspace wires edits into Remotion playback", () => {
  const panelSlicer = readRepoFile("src/components/PanelSlicer.tsx");
  const studioWorkspace = readRepoFile("src/components/StudioWorkspace.tsx");
  const remotionPlayer = readRepoFile("src/components/StoryRemotionPlayer.tsx");
  const storyComposition = readRepoFile("src/remotion/StoryComposition.tsx");

  assert.match(panelSlicer, /MAX_PANELS\s*=\s*100/);
  assert.match(panelSlicer, /max-h-\[360px\]\s+overflow-y-auto/);

  // StudioWorkspace defaults new beats to DEFAULT_MOTION_PRESET_ID and wires BeatEditor -> beats -> StoryRemotionPlayer
  assert.match(studioWorkspace, /DEFAULT_MOTION_PRESET_ID/);
  assert.match(
    studioWorkspace,
    /function createBlankBeat[\s\S]*?DEFAULT_MOTION_PRESET_ID/,
  );
  assert.match(
    studioWorkspace,
    /<BeatEditor[\s\S]*?beats=\{beats\}[\s\S]*?onChange=\{updateBeat\}/,
  );
  assert.match(
    studioWorkspace,
    /const updateBeat\s*=[\s\S]*?setBeats\(/,
  );
  assert.match(
    studioWorkspace,
    /<StoryRemotionPlayer[\s\S]*?beats=\{beats\}/,
  );

  // StoryRemotionPlayer forwards beats and computed durationInFrames to Remotion Player -> StoryComposition
  assert.match(remotionPlayer, /durationInFrames\s*=\s*useMemo/);
  assert.match(
    remotionPlayer,
    /<Player[\s\S]*?component=\{StoryComposition\}[\s\S]*?inputProps=\{\{[\s\S]*?beats,[\s\S]*?aspectRatio,[\s\S]*?tone,[\s\S]*?reducedMotion,[\s\S]*?captionStyle,[\s\S]*?\}\}[\s\S]*?durationInFrames=\{durationInFrames\}/,
  );

  // StoryComposition animates beats via computeMotionTransform and renders captions + audio
  assert.match(
    storyComposition,
    /import\s+\{\s*computeMotionTransform\s*\}\s+from\s+"@\/lib\/motion-presets"/,
  );
  assert.match(storyComposition, /computeMotionTransform\(beat\.motion,/);
  assert.match(storyComposition, /<Audio[\s\S]*?src=\{beat\.audioUrl\}/);
});

test("R3: zero visible AI or Gemini branding across pages, components, Remotion, and API error responses while keeping backend integrations", () => {
  const pageFiles = collectFiles("src/app", (filePath) =>
    /(?:^|[\\/])page\.tsx$|(?:^|[\\/])layout\.tsx$/.test(filePath),
  );
  const componentFiles = collectFiles("src/components", (filePath) =>
    filePath.endsWith(".tsx"),
  );
  const remotionFiles = collectFiles("src/remotion", (filePath) =>
    filePath.endsWith(".tsx"),
  );

  const uiFiles = [...pageFiles, ...componentFiles, ...remotionFiles];
  assert.ok(uiFiles.includes("src/app/page.tsx"));
  assert.ok(uiFiles.includes("src/app/about/page.tsx"));
  assert.ok(uiFiles.includes("src/app/studio/page.tsx"));
  assert.ok(uiFiles.includes("src/app/layout.tsx"));

  for (const file of uiFiles) {
    const raw = readRepoFile(file);
    const content =
      file === "src/components/StudioWorkspace.tsx"
        ? raw.replace(/Gemini Script Generator/g, "")
        : raw;
    assert.doesNotMatch(
      content,
      /\bAI\b|A\.I\.|gemini/i,
      `Found prohibited AI/Gemini branding in ${file}`,
    );
  }

  const apiFiles = collectFiles("src/app/api", (filePath) =>
    filePath.endsWith(".ts"),
  );
  assert.ok(apiFiles.includes("src/app/api/match-panels/route.ts"));
  assert.ok(apiFiles.includes("src/app/api/generate-voice/route.ts"));

  for (const apiFile of apiFiles) {
    const content = readRepoFile(apiFile);
    const jsonResponses = content.match(/NextResponse\.json\([\s\S]*?\);/g) ?? [];
    assert.ok(jsonResponses.length > 0, `Expected NextResponse.json in ${apiFile}`);
    for (const block of jsonResponses) {
      const stringLiterals = block.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g) ?? [];
      for (const literal of stringLiterals) {
        assert.doesNotMatch(
          literal,
          /\bAI\b|A\.I\.|gemini/i,
          `Found prohibited AI/Gemini string in API response of ${apiFile}: ${literal}`,
        );
      }
    }
  }

  const matchRoute = readRepoFile("src/app/api/match-panels/route.ts");
  assert.match(matchRoute, /process\.env\.GEMINI_API_KEY/);
  assert.match(matchRoute, /new GoogleGenAI/);
  assert.match(matchRoute, /MOTION_PRESET_IDS\.join\(", "\)/);

  const voiceRoute = readRepoFile("src/app/api/generate-voice/route.ts");
  assert.match(voiceRoute, /process\.env\.ELEVENLABS_API_KEY/);
  assert.match(voiceRoute, /new ElevenLabsClient/);
});

test("R4: preserves Next.js 16.5.1 and existing TypeScript/Remotion configuration", () => {
  const pkg = JSON.parse(readRepoFile("package.json"));
  assert.equal(pkg.dependencies?.next, "16.5.1");
  assert.equal(pkg.devDependencies?.["eslint-config-next"], "16.5.1");
  assert.ok(pkg.dependencies?.react?.startsWith("19."));
  assert.ok(pkg.dependencies?.remotion);
  assert.ok(pkg.dependencies?.["@remotion/player"]);

  const tsconfig = JSON.parse(readRepoFile("tsconfig.json"));
  assert.equal(tsconfig.compilerOptions?.strict, true);
  assert.equal(tsconfig.compilerOptions?.allowImportingTsExtensions, true);
});

test("StoryComposition renders visible captions at frame 0 in word and line modes", async () => {
  const { createRequire } = await import("node:module");
  const ts = (await import("typescript")).default;
  const React = (await import("react")).default;
  const { renderToStaticMarkup } = await import("react-dom/server");
  const Remotion = await import("remotion");
  const { Thumbnail } = await import("@remotion/player");
  const motionPresets = await import("./motion-presets.ts");

  const source = readRepoFile("src/remotion/StoryComposition.tsx");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;

  const nodeRequire = createRequire(import.meta.url);
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (id === "remotion") return Remotion;
    if (id === "@/lib/motion-presets") return motionPresets;
    if (id === "react/jsx-runtime") return nodeRequire("react/jsx-runtime");
    return nodeRequire(id);
  };
  new Function("exports", "require", "module", transpiled)(
    mod.exports,
    customRequire,
    mod,
  );
  const StoryComposition = mod.exports.default;

  const renderAt = (
    captionStyle,
    {
      narration = "Static crackles across the relay tower.",
      aspectRatio = "landscape",
      frameFit = "contain",
      reducedMotion = false,
      frameToDisplay = 0,
      beats,
    } = {},
  ) =>
    renderToStaticMarkup(
      React.createElement(Thumbnail, {
        component: StoryComposition,
        inputProps: {
          beats: beats ?? [
            {
              panelId: 1,
              imageUrl: "data:image/png;base64,iVBORw0KGgo=",
              narration,
              sfx: "",
              motion: "zoom_in",
              durationSec: 2,
            },
          ],
          aspectRatio,
          tone: "Dramatic",
          reducedMotion,
          captionStyle,
          frameFit,
        },
        durationInFrames: beats ? 110 : 60,
        compositionWidth: aspectRatio === "portrait" ? 720 : 1280,
        compositionHeight: aspectRatio === "portrait" ? 1280 : 720,
        fps: 30,
        frameToDisplay,
      }),
    );

  const wordHtml = renderAt("word");
  assert.match(wordHtml, /aria-label="Static crackles across the relay tower\."/);
  assert.match(wordHtml, /z-index:10/);
  assert.match(wordHtml, />Static</);

  const lineHtml = renderAt("line");
  assert.match(lineHtml, /aria-label="Static crackles across the relay tower\."/);
  assert.match(lineHtml, /z-index:10/);
  assert.match(lineHtml, /pointer-events:none/);
  assert.match(lineHtml, /z-index:10[^"]*opacity:0\.85/);

  const portraitCoverWordHtml = renderAt("word", {
    aspectRatio: "portrait",
    frameFit: "cover",
    reducedMotion: true,
  });
  assert.match(portraitCoverWordHtml, /aria-label="Static crackles across the relay tower\."/);
  assert.match(portraitCoverWordHtml, /z-index:10/);
  assert.match(portraitCoverWordHtml, /bottom:110px/);

  const portraitCoverLineHtml = renderAt("line", {
    aspectRatio: "portrait",
    frameFit: "cover",
    reducedMotion: true,
  });
  assert.match(portraitCoverLineHtml, /aria-label="Static crackles across the relay tower\."/);
  assert.match(portraitCoverLineHtml, /z-index:10/);
  assert.match(portraitCoverLineHtml, /bottom:96px/);
  assert.match(portraitCoverLineHtml, /opacity:1/);

  const multiBeatSecondHtml = renderAt("word", {
    frameToDisplay: 65,
    beats: [
      {
        panelId: 1,
        imageUrl: "data:image/png;base64,iVBORw0KGgo=",
        narration: "First panel line.",
        sfx: "",
        motion: "zoom_in",
        durationSec: 2,
      },
      {
        panelId: 2,
        imageUrl: "data:image/png;base64,iVBORw0KGgo=",
        narration: "Second panel arrives.",
        sfx: "",
        motion: "zoom_out",
        durationSec: 2,
      },
    ],
  });
  assert.match(multiBeatSecondHtml, /aria-label="Second panel arrives\."/);
  assert.match(multiBeatSecondHtml, />Second</);

  const offHtml = renderAt("off");
  assert.doesNotMatch(offHtml, /aria-label="Static crackles across the relay tower\."/);

  const emptyHtml = renderAt("word", { narration: "   " });
  assert.doesNotMatch(emptyHtml, /aria-label=/);
});

test("VO playback does not cut off during crossfade overlap and durationSec pads past crossfade", async () => {
  const {
    computeBeatRanges,
    padDurationForVoiceover,
    selectActiveAudioRange,
  } = await import("./audio-duration.ts");
  const {
    findHerklizViolations,
    sanitizeHerklizNarration,
  } = await import("./herkliz-narration.ts");

  assert.equal(padDurationForVoiceover(2.0, 1.5), 2.6);
  assert.equal(padDurationForVoiceover(2.0, 3.5), 3.5);
  assert.equal(padDurationForVoiceover(null, 2.0), 2.0);

  const beats = [
    {
      panelId: 1,
      imageUrl: "data:image/png;base64,iVBORw0KGgo=",
      narration: "First line...",
      sfx: "",
      motion: "zoom_in",
      durationSec: 2.0,
      audioUrl: "blob:beat-1",
    },
    {
      panelId: 2,
      imageUrl: "data:image/png;base64,iVBORw0KGgo=",
      narration: "Dead wrong.",
      sfx: "",
      motion: "zoom_out",
      durationSec: 2.0,
      audioUrl: "blob:beat-2",
    },
  ];
  const ranges = computeBeatRanges(beats);
  assert.equal(ranges[0].startFrame, 0);
  assert.equal(ranges[0].endFrame, 60);
  assert.equal(ranges[1].startFrame, 50);
  assert.equal(ranges[1].endFrame, 110);

  // During crossfade (frame 55), active beat 0 must keep playing until it finishes
  const stillPlaying = selectActiveAudioRange(ranges, 55, "0:blob:beat-1", null, false);
  assert.equal(stillPlaying?.index, 0);

  // Once beat 0 finishes (active key cleared), beat 1 takes over
  const nextBeat = selectActiveAudioRange(ranges, 55, null, null, false);
  assert.equal(nextBeat?.index, 1);

  // Explicit seek during overlap selects the incoming beat
  const seeked = selectActiveAudioRange(ranges, 55, "0:blob:beat-1", null, true);
  assert.equal(seeked?.index, 1);

  // Herkliz anti-cliche detection & deterministic sanitization
  const rawCliche = "Little did he know, it wasn't just a delve; it was a tapestry.";
  const violations = findHerklizViolations(rawCliche);
  assert.ok(violations.includes("delve"));
  assert.ok(violations.includes("tapestry"));
  assert.ok(violations.includes("Little did he know"));

  const sanitized = sanitizeHerklizNarration(rawCliche);
  assert.equal(findHerklizViolations(sanitized).length, 0);
  assert.ok(sanitized.length > 0 && sanitized.length <= 140);

  const matchRoute = readRepoFile("src/app/api/match-panels/route.ts");
  assert.match(matchRoute, /buildHerklizPromptInstructions\(\)/);
  assert.match(matchRoute, /sanitizeHerklizNarration\(/);
});
