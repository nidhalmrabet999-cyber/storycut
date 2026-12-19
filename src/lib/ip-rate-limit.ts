export const VOICE_GENERATION_LIMIT = 120;
const SAMPLE_PREVIEW_LIMIT = 180;
const WINDOW_MS = 60 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 60 * 1000;
const requestsByIp = new Map<string, number[]>();
let nextCleanupAt = 0;

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface ConsumeVoiceOptions {
  isSample?: boolean;
}

function removeExpiredRequests(now: number): void {
  if (now < nextCleanupAt) {
    return;
  }

  for (const [ip, timestamps] of requestsByIp) {
    const activeTimestamps = timestamps.filter(
      (timestamp) => timestamp > now - WINDOW_MS,
    );
    if (activeTimestamps.length === 0) {
      requestsByIp.delete(ip);
    } else {
      requestsByIp.set(ip, activeTimestamps);
    }
  }
  nextCleanupAt = now + CLEANUP_INTERVAL_MS;
}

export function consumeVoiceGeneration(
  ip: string,
  now = Date.now(),
  options: ConsumeVoiceOptions = {},
): RateLimitResult {
  removeExpiredRequests(now);
  const isSample = options.isSample === true;
  const bucketKey = isSample ? `sample:${ip}` : ip;
  const limit = isSample ? SAMPLE_PREVIEW_LIMIT : VOICE_GENERATION_LIMIT;

  const activeTimestamps = (requestsByIp.get(bucketKey) ?? []).filter(
    (timestamp) => timestamp > now - WINDOW_MS,
  );

  if (activeTimestamps.length >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((activeTimestamps[0] + WINDOW_MS - now) / 1000),
      ),
    };
  }

  activeTimestamps.push(now);
  requestsByIp.set(bucketKey, activeTimestamps);
  return {
    allowed: true,
    remaining: limit - activeTimestamps.length,
    retryAfterSeconds: 0,
  };
}
