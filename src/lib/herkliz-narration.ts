export const HERKLIZ_BANNED_PHRASES = [
  "delve",
  "tapestry",
  "testament",
  "symphony",
  "whirlwind",
  "embark",
  "realm",
  "palpable",
  "mettle",
  "Little did he know",
  "a dance of blades",
  "sent shivers down his spine",
  "a stark reminder",
  "seal his fate",
  "cascade",
  "labyrinth",
  "beacon",
  "underscore",
  "amidst",
  "newfound",
  "crucible",
  "crescendo",
  "orchestrate",
  "unleash",
  "unravel",
  "Not only",
  "It wasn't just",
  "Ultimately, this proved that",
  "In a world where",
] as const;

const HERKLIZ_STRUCTURAL_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "Not only ... but also", regex: /\bnot only\b[\s\S]*\bbut also\b/i },
  {
    label: "It wasn't just ... it was",
    regex: /\bit wasn'?t just\b[\s\S]*[;—,-]\s*it was\b/i,
  },
  { label: "In a world where", regex: /\bin a world where\b/i },
  {
    label: "Ultimately, this proved that",
    regex: /\bultimately,?\s+this proved that\b/i,
  },
];

const PHRASE_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\blittle did (?:he|she|they) know[,:]?\s*/gi, ""],
  [/\bin a world where\s+/gi, ""],
  [/\bultimately,?\s+this proved that\s+/gi, ""],
  [
    /\bit wasn'?t just\s+([^;—]+?)\s*[;—,-]\s*it was\s+/gi,
    "$1—no, ",
  ],
  [/\bnot only\s+([^,]+?),\s*but also\s+/gi, "$1, and "],
  [/\ba dance of blades\b/gi, "steel against steel"],
  [/\bsent shivers down (?:his|her|their) spine\b/gi, "froze their blood"],
  [/\ba stark reminder\b/gi, "cold proof"],
  [/\bseal (?:his|her|their) fate\b/gi, "lock the trap"],
  [/\bdelve(?:s|d|ing)?\b/gi, "dig"],
  [/\btapestry\b/gi, "web"],
  [/\btestament\b/gi, "proof"],
  [/\bsymphony\b/gi, "clash"],
  [/\bwhirlwind\b/gi, "surge"],
  [/\bembark(?:s|ed|ing)?\b/gi, "step"],
  [/\brealm\b/gi, "ground"],
  [/\bpalpable\b/gi, "thick"],
  [/\bmettle\b/gi, "nerve"],
  [/\bcascade(?:s|d|ing)?\b/gi, "spill"],
  [/\blabyrinth\b/gi, "maze"],
  [/\bbeacon\b/gi, "flare"],
  [/\bunderscore(?:s|d|ing)?\b/gi, "expose"],
  [/\bamidst\b/gi, "through"],
  [/\bnewfound\b/gi, "sudden"],
  [/\bcrucible\b/gi, "furnace"],
  [/\bcrescendo\b/gi, "peak"],
  [/\borchestrate(?:s|d|ing)?\b/gi, "rig"],
  [/\bunleash(?:es|ed|ing)?\b/gi, "loose"],
  [/\bunravel(?:s|ed|ing)?\b/gi, "snap"],
];

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findHerklizViolations(text: string): string[] {
  const violations: string[] = [];
  const trimmed = text.trim();
  if (!trimmed) {
    return violations;
  }

  for (const phrase of HERKLIZ_BANNED_PHRASES) {
    const pattern = new RegExp(`\\b${escapeRegExp(phrase)}\\b`, "i");
    if (pattern.test(trimmed)) {
      violations.push(phrase);
    }
  }

  for (const { label, regex } of HERKLIZ_STRUCTURAL_PATTERNS) {
    if (regex.test(trimmed) && !violations.includes(label)) {
      violations.push(label);
    }
  }

  return violations;
}

export function sanitizeHerklizNarration(
  text: string,
  maxLength = 140,
): string {
  let cleaned = text.trim();
  if (!cleaned) {
    return "";
  }

  for (const [pattern, replacement] of PHRASE_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  cleaned = cleaned.replace(/\s{2,}/g, " ").replace(/^[,;—\s]+/, "").trim();
  if (!cleaned) {
    cleaned = text.trim();
  }
  if (cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength).trimEnd();
  }
  return cleaned;
}

export function buildHerklizPromptInstructions(): string[] {
  return [
    "HERKLIZ NARRATION & EDITING RULES (STRICT):",
    "- Zero-AI Footprint & Anti-Cliché Blacklist: NEVER use cliché filler or synthetic phrasing such as delve, tapestry, testament, symphony, whirlwind, embark, realm, palpable, mettle, 'Little did he know', 'a dance of blades', 'sent shivers down his spine', 'a stark reminder', 'seal his fate', cascade, labyrinth, beacon, underscore, amidst, newfound, crucible, crescendo, orchestrate, unleash, unravel, 'Not only X, but also Y', 'It wasn't just X; it was Y', triple adjective/verb lists, moralizing closers ('Ultimately, this proved that...'), or openers like 'In a world where...'.",
    "- Neuro-Retention & Internal Stakes: Anchor every line in survival calculations, internal stakes, and physical micro-symptoms (cold sweat, locked jaw, tunnel vision, shallow breath, white knuckles) rather than abstract adjectives.",
    "- Tension & Release Loops: Alternate cortisol-spiking tension with dopamine-triggering release and open loops that pull the viewer into the next panel.",
    "- Syntactic Burstiness: Build pressure in a tight setup, then slam into a 2-4 word fragment (e.g., 'Dead wrong.', 'Checkmate.', 'Zero hesitation.').",
    "- Charismatic Hooks: Inject sharp, conversational Herkliz-style hooks at key twists (e.g., 'Wait—catch that?', 'Now look closer.').",
    "- ElevenLabs Vocal Cadence: Use '...' for a 0.4s micro-pause right before dark reveals, and '—' (em-dash) for abrupt interruptions or sudden pivots.",
    "- Language & Arabic Tashkeel: Match the language of Story context (sharp dark-essayist English by default; if Arabic is requested, write cinematic Arabic with partial Tashkeel on passive verbs and key rhymes).",
  ];
}
