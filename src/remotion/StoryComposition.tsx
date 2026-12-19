import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
} from "remotion";
import { computeMotionTransform } from "@/lib/motion-presets";
import type {
  CaptionStyle,
  FrameFit,
  StoryAspectRatio,
  StoryBeat,
  StoryTone,
} from "@/types/story";

const FPS = 30;
const CROSSFADE_FRAMES = 10;
const CAPTION_FONT_FAMILY =
  "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

export interface StoryCompositionProps {
  beats: StoryBeat[];
  aspectRatio: StoryAspectRatio;
  tone: StoryTone;
  reducedMotion?: boolean;
  showCaptions?: boolean;
  captionStyle?: CaptionStyle;
  frameFit?: FrameFit;
  disableCompositionAudio?: boolean;
}

function splitCaptionLines(
  words: string[],
  maxWordsPerLine = 6,
): Array<{ words: string[]; start: number }> {
  if (words.length === 0) {
    return [];
  }
  if (words.length <= maxWordsPerLine) {
    return [{ words, start: 0 }];
  }
  const lineCount = Math.ceil(words.length / maxWordsPerLine);
  const perLine = Math.ceil(words.length / lineCount);
  const lines: Array<{ words: string[]; start: number }> = [];
  for (let i = 0; i < words.length; i += perLine) {
    lines.push({ words: words.slice(i, i + perLine), start: i });
  }
  return lines;
}

function AnimatedPanel({
  beat,
  aspectRatio,
  tone,
  reducedMotion,
  captionStyle,
  frameFit,
  disableCompositionAudio,
  fadeIn,
  fadeOut,
}: {
  beat: StoryBeat;
  aspectRatio: StoryAspectRatio;
  tone: StoryTone;
  reducedMotion: boolean;
  captionStyle: CaptionStyle;
  frameFit: FrameFit;
  disableCompositionAudio: boolean;
  fadeIn: boolean;
  fadeOut: boolean;
}) {
  const frame = useCurrentFrame();
  const durationInFrames = Math.max(1, Math.round(beat.durationSec * FPS));
  const progress = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [0, 1],
    { easing: Easing.inOut(Easing.quad), extrapolateRight: "clamp" },
  );

  const { scale, panX, panY, rotateDeg, shakeX, shakeY } =
    computeMotionTransform(beat.motion, progress, frame, durationInFrames, {
      reducedMotion,
      cameraShake: beat.cameraShake,
      tone,
    });

  const safeFade = Math.min(CROSSFADE_FRAMES, Math.floor(durationInFrames / 2));
  const opacity =
    safeFade > 0
      ? interpolate(
          frame,
          [0, safeFade, durationInFrames - safeFade, durationInFrames],
          [fadeIn ? 0 : 1, 1, 1, fadeOut ? 0 : 1],
          {
            easing: Easing.inOut(Easing.ease),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          },
        )
      : 1;

  const words = beat.narration.trim().split(/\s+/).filter(Boolean);
  const framesPerWord =
    words.length > 0 ? Math.max(1, durationInFrames / words.length) : 1;
  const activeWordIndex =
    words.length > 0
      ? Math.min(words.length - 1, Math.floor(frame / framesPerWord))
      : -1;
  const wordLocalFrame =
    activeWordIndex >= 0 ? Math.max(0, frame - activeWordIndex * framesPerWord) : 0;
  const wordPopSpring = reducedMotion
    ? 1
    : spring({
        frame: wordLocalFrame,
        fps: FPS,
        config: { damping: 12, stiffness: 260, mass: 0.6 },
      });
  const wordScale = reducedMotion
    ? 1
    : interpolate(wordPopSpring, [0, 0.6, 1], [0.86, 1.08, 1]);
  const wordTranslateY = reducedMotion
    ? 0
    : interpolate(wordPopSpring, [0, 1], [10, 0]);
  const pairStart = activeWordIndex >= 0 ? Math.floor(activeWordIndex / 2) * 2 : 0;
  const hookWords = words.slice(pairStart, pairStart + 2);

  const lines = splitCaptionLines(words);
  const portrait = aspectRatio === "portrait";

  const fgScale =
    frameFit === "contain"
      ? Math.min(1.1, Math.max(1.0, 1 + (scale - 1) * 0.85))
      : scale;
  const fgPanX = frameFit === "contain" ? panX * 0.65 : panX;
  const fgPanY = frameFit === "contain" ? panY * 0.65 : panY;
  const fgShakeX = frameFit === "contain" ? shakeX * 0.6 : shakeX;
  const fgShakeY = frameFit === "contain" ? shakeY * 0.6 : shakeY;
  const fgRotate = frameFit === "contain" ? rotateDeg * 0.6 : rotateDeg;
  const fgTransform = `translateX(${fgPanX}%) translateY(${fgPanY}%) translate(${fgShakeX}px, ${fgShakeY}px) rotate(${fgRotate}deg) scale(${fgScale})`;

  const captionEntrance = reducedMotion
    ? 1
    : interpolate(frame, [0, 6], [0.85, 1], {
        easing: Easing.out(Easing.cubic),
        extrapolateLeft: "clamp",
        extrapolateRight: "clamp",
      });

  return (
    <AbsoluteFill
      style={{ backgroundColor: "#09090b", overflow: "hidden", opacity }}
    >
      {frameFit === "contain" ? (
        <>
          <Img
            src={beat.imageUrl}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              filter: "blur(30px) brightness(0.26) saturate(1.1)",
              transform: "scale(1.14)",
            }}
          />
          <AbsoluteFill
            style={{
              background:
                "radial-gradient(circle at center, transparent 45%, rgba(0,0,0,0.72) 100%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: portrait ? "28px 18px 88px" : "22px 48px 68px",
            }}
          >
            <Img
              src={beat.imageUrl}
              style={{
                maxWidth: "100%",
                maxHeight: "100%",
                width: "100%",
                height: "100%",
                objectFit: "contain",
                borderRadius: 8,
                transformOrigin: "center center",
                willChange: "transform",
                transform: fgTransform,
                filter: "drop-shadow(0 20px 50px rgba(0,0,0,0.85))",
              }}
            />
          </div>
        </>
      ) : (
        <Img
          src={beat.imageUrl}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transformOrigin: "center center",
            willChange: "transform",
            transform: fgTransform,
          }}
        />
      )}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(9,9,11,0) 48%, rgba(9,9,11,.18) 66%, rgba(9,9,11,.94) 100%)",
        }}
      />
      {captionStyle === "word" && hookWords.length > 0 && (
        <div
          aria-label={beat.narration}
          style={{
            position: "absolute",
            zIndex: 10,
            left: portrait ? 24 : 48,
            right: portrait ? 24 : 48,
            bottom: portrait ? 110 : 84,
            fontFamily: CAPTION_FONT_FAMILY,
            fontSize: portrait ? 38 : 48,
            fontWeight: 900,
            letterSpacing: "-0.025em",
            lineHeight: 1.1,
            textAlign: "center",
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: portrait ? "0.28em" : "0.32em",
            pointerEvents: "none",
          }}
        >
          {hookWords.map((word, idx) => {
            const globalIndex = pairStart + idx;
            const isActiveWord = globalIndex === activeWordIndex;

            return (
              <span
                key={`${globalIndex}-${word}`}
                style={{
                  display: "inline-block",
                  color: isActiveWord ? "#fbbf24" : "#ffffff",
                  transform: isActiveWord
                    ? `translateY(${wordTranslateY}px) scale(${wordScale})`
                    : "translateY(0px) scale(0.96)",
                  opacity: isActiveWord ? 1 : 0.9,
                  WebkitTextStroke: portrait
                    ? "1.2px rgba(0,0,0,0.92)"
                    : "1.6px rgba(0,0,0,0.92)",
                  textShadow: isActiveWord
                    ? "0 4px 16px rgba(0,0,0,0.98), 0 2px 4px rgba(0,0,0,0.98), 0 0 18px rgba(251,191,36,0.45)"
                    : "0 4px 14px rgba(0,0,0,0.98), 0 2px 4px rgba(0,0,0,0.98)",
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
      )}
      {captionStyle === "line" && words.length > 0 && (
        <div
          style={{
            position: "absolute",
            zIndex: 10,
            left: portrait ? 32 : 64,
            right: portrait ? 32 : 64,
            bottom: portrait ? 96 : 76,
            fontFamily: CAPTION_FONT_FAMILY,
            fontSize: portrait ? 24 : 30,
            textAlign: "center",
            opacity: captionEntrance,
            transform: `translateY(${(1 - captionEntrance) * 6}px)`,
            pointerEvents: "none",
          }}
        >
          <div
            aria-label={beat.narration}
            style={{
              display: "inline-flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 4,
              maxWidth: "100%",
              color: "#fff",
              fontWeight: 750,
              letterSpacing: "-0.015em",
              lineHeight: 1.32,
              WebkitTextStroke: "0.5px rgba(0,0,0,0.65)",
            }}
          >
            {lines.map((line, lineIndex) => {
              const lineStart = line.start;
              const lineEnd = lineStart + line.words.length - 1;
              const isActiveLine =
                activeWordIndex >= lineStart && activeWordIndex <= lineEnd;

              return (
                <div
                  key={`line-${lineIndex}`}
                  style={{
                    transform:
                      isActiveLine && !reducedMotion ? "scale(1.02)" : "scale(1)",
                    opacity: isActiveLine || activeWordIndex > lineEnd ? 1 : 0.72,
                    transition: "transform 120ms ease, opacity 120ms ease",
                  }}
                >
                  {line.words.map((word, wordInLineIndex) => {
                    const globalIndex = lineStart + wordInLineIndex;
                    const isActiveWord = globalIndex === activeWordIndex;
                    const isSpoken = globalIndex < activeWordIndex;

                    return (
                      <span
                        key={`${globalIndex}-${word}`}
                        style={{
                          color: isActiveWord
                            ? "#ffffff"
                            : isSpoken
                              ? "#f4f4f5"
                              : "#d4d4d8",
                          textShadow: isActiveWord
                            ? "0 2px 10px rgba(0,0,0,0.98), 0 0 14px rgba(251,191,36,0.75)"
                            : "0 2px 8px rgba(0,0,0,0.98), 0 1px 3px rgba(0,0,0,0.95)",
                        }}
                      >
                        {word}
                        {wordInLineIndex < line.words.length - 1 ? " " : ""}
                      </span>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {!disableCompositionAudio && beat.audioUrl && (
        <Audio src={beat.audioUrl} volume={1} />
      )}
    </AbsoluteFill>
  );
}

export default function StoryComposition({
  beats,
  aspectRatio,
  tone,
  reducedMotion = false,
  showCaptions = true,
  captionStyle,
  frameFit = "contain",
  disableCompositionAudio = false,
}: StoryCompositionProps) {
  const effectiveCaptionStyle: CaptionStyle =
    captionStyle ?? (showCaptions === false ? "off" : "word");

  const sequences = beats.map((beat, index) => {
    const durationInFrames = Math.max(1, Math.round(beat.durationSec * FPS));
    const from = beats.slice(0, index).reduce((total, previousBeat) => {
      const prevFrames = Math.max(1, Math.round(previousBeat.durationSec * FPS));
      const overlap = Math.min(CROSSFADE_FRAMES, Math.floor(prevFrames / 2));
      return total + prevFrames - overlap;
    }, 0);

    return (
      <Sequence
        key={beat.panelId}
        from={from}
        durationInFrames={durationInFrames}
        name={`Panel ${beat.panelId}`}
        layout="none"
      >
        <AnimatedPanel
          beat={beat}
          aspectRatio={aspectRatio}
          tone={tone}
          reducedMotion={reducedMotion}
          captionStyle={effectiveCaptionStyle}
          frameFit={frameFit}
          disableCompositionAudio={disableCompositionAudio}
          fadeIn={index > 0}
          fadeOut={index < beats.length - 1}
        />
      </Sequence>
    );
  });

  return <AbsoluteFill style={{ backgroundColor: "#09090b" }}>{sequences}</AbsoluteFill>;
}
