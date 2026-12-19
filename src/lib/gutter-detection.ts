export type GutterPixelKind = "light" | "dark" | "transparent";

function boundSensitivity(sensitivity: number): number {
  return Number.isFinite(sensitivity)
    ? Math.min(100, Math.max(0, sensitivity))
    : 50;
}

export function classifyGutterPixel(
  red: number,
  green: number,
  blue: number,
  alpha: number,
  sensitivity: number,
): GutterPixelKind | null {
  const boundedSensitivity = boundSensitivity(sensitivity);
  if (alpha <= 24) {
    return "transparent";
  }

  const darkest = Math.min(red, green, blue);
  const brightest = Math.max(red, green, blue);
  if (brightest - darkest > 28) {
    return null;
  }

  const lightThreshold = 242 - Math.round((boundedSensitivity / 100) * 28);
  if (darkest >= lightThreshold) {
    return "light";
  }

  const darkThreshold = 16 + Math.round((boundedSensitivity / 100) * 28);
  if (brightest <= darkThreshold) {
    return "dark";
  }

  return null;
}

export function isGutterPixel(
  red: number,
  green: number,
  blue: number,
  alpha: number,
  sensitivity: number,
): boolean {
  return classifyGutterPixel(red, green, blue, alpha, sensitivity) !== null;
}

export function getGutterRatioThreshold(sensitivity: number): number {
  const boundedSensitivity = boundSensitivity(sensitivity);
  return 0.992 - (boundedSensitivity / 100) * 0.035;
}
