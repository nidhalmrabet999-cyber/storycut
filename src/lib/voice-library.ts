import type { StoryTone } from "@/types/story";

export interface VoicePreset {
  id: string;
  name: string;
  role: string;
  tone: StoryTone;
  description: string;
  elevenLabsVoiceId: string;
  sampleText: string;
}

export const DEFAULT_ELEVENLABS_VOICE_ID = "JBFqnCBsd6RMkjVDRZzb";

export const VOICE_LIBRARY: readonly VoicePreset[] = [
  {
    id: "narrator",
    name: "George — Cinematic Narrator",
    role: "Narrator",
    tone: "Dramatic",
    description: "Grounded, resonant baritone built for dramatic chapter openers and lore.",
    elevenLabsVoiceId: "JBFqnCBsd6RMkjVDRZzb",
    sampleText: "The rain never stopped over the outer district, even when the sirens faded.",
  },
  {
    id: "action-hero",
    name: "Harry — Action Hero",
    role: "Action Hero",
    tone: "Action",
    description: "Crisp, urgent young lead with punchy cadence for shonen and battle panels.",
    elevenLabsVoiceId: "SOYHLrjzK2X1ezoPC6cr",
    sampleText: "Hold the line! If that gate opens, nothing in this city survives!",
  },
  {
    id: "manga-antagonist",
    name: "Callum — Manga Antagonist",
    role: "Manga Antagonist",
    tone: "Suspense",
    description: "Controlled, razor-sharp delivery for cold rivals and plotting villains.",
    elevenLabsVoiceId: "N2lVS1w4EtoT3dr4eOWO",
    sampleText: "You came all this way for answers, yet you still haven't read the room.",
  },
  {
    id: "warm-slice-of-life",
    name: "Jessica — Warm Slice-of-Life",
    role: "Warm Slice-of-Life",
    tone: "Dramatic",
    description: "Soft, intimate conversational tone for character-driven webtoons and romance.",
    elevenLabsVoiceId: "cgSgspJ2msm6clMCkdW9",
    sampleText: "Two coffees on the windowsill, and for once, neither of us checked the clock.",
  },
  {
    id: "suspense-thriller",
    name: "Sarah — Suspense Thriller",
    role: "Suspense Thriller",
    tone: "Suspense",
    description: "Measured, tense storytelling voice for mystery, noir, and psychological twists.",
    elevenLabsVoiceId: "EXAVITQu4vr4xnSDxMaL",
    sampleText: "The hallway was empty—except for the shadow moving behind the frosted glass.",
  },
  {
    id: "high-energy-recap",
    name: "Charlie — High-Energy Recap",
    role: "High-Energy Recap",
    tone: "Action",
    description: "Fast, expressive narrator built for manga recap shorts and cliffhangers.",
    elevenLabsVoiceId: "IKne3meq5aSn9XLyUdCD",
    sampleText: "Episode twelve changed everything—and nobody saw the final panel coming!",
  },
] as const;

export function getVoicePreset(voiceId: string): VoicePreset | undefined {
  return VOICE_LIBRARY.find(
    (preset) => preset.id === voiceId || preset.elevenLabsVoiceId === voiceId,
  );
}

export function resolveElevenLabsVoiceId(voiceId?: string): string {
  const trimmed = voiceId?.trim();
  if (!trimmed) {
    return DEFAULT_ELEVENLABS_VOICE_ID;
  }
  const preset = VOICE_LIBRARY.find((entry) => entry.id === trimmed);
  return preset ? preset.elevenLabsVoiceId : trimmed;
}
