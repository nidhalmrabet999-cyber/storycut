import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
import { NextResponse } from "next/server";
import { consumeVoiceGeneration } from "@/lib/ip-rate-limit";
import { readLimitedJson } from "@/lib/read-limited-json";
import {
  DEFAULT_ELEVENLABS_VOICE_ID,
  resolveElevenLabsVoiceId,
} from "@/lib/voice-library";

const MAX_TEXT_LENGTH = 500;
const MAX_BODY_BYTES = 32 * 1024;
const TRANSIENT_RETRY_DELAY_MS = 350;

function getElevenLabsErrorStatus(error: unknown): number | undefined {
  if (typeof (error as { statusCode?: unknown })?.statusCode === "number") {
    return (error as { statusCode: number }).statusCode;
  }
  if (typeof (error as { status?: unknown })?.status === "number") {
    return (error as { status: number }).status;
  }
  return undefined;
}

function isQuotaExhaustedError(error: unknown): boolean {
  const status = getElevenLabsErrorStatus(error);
  if (status === 401 || status === 402 || status === 429) {
    return true;
  }
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  return (
    message.includes("quota") ||
    message.includes("rate limit") ||
    message.includes("character") ||
    message.includes("credits")
  );
}

async function convertSpeechWithFallbackAndRetry(
  client: ElevenLabsClient,
  voiceId: string,
  text: string,
): Promise<ReadableStream<Uint8Array>> {
  let activeVoiceId = voiceId;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await client.textToSpeech.convert(activeVoiceId, {
        text,
        modelId: "eleven_multilingual_v2",
      });
    } catch (error) {
      const status = getElevenLabsErrorStatus(error);
      if (
        activeVoiceId !== DEFAULT_ELEVENLABS_VOICE_ID &&
        (status === 400 || status === 402 || status === 404)
      ) {
        console.warn(
          `ElevenLabs voice "${activeVoiceId}" returned ${status}; falling back to default voice.`,
        );
        activeVoiceId = DEFAULT_ELEVENLABS_VOICE_ID;
        return await client.textToSpeech.convert(activeVoiceId, {
          text,
          modelId: "eleven_multilingual_v2",
        });
      }

      const isTransient = status === undefined || status >= 500;
      if (attempt === 0 && isTransient) {
        console.warn(
          `ElevenLabs transient failure (${status ?? "network"}); retrying once after ${TRANSIENT_RETRY_DELAY_MS}ms.`,
        );
        await new Promise((resolve) => setTimeout(resolve, TRANSIENT_RETRY_DELAY_MS));
        continue;
      }

      throw error;
    }
  }

  throw new Error("Voice synthesis failed after retry.");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getClientIp(request: Request): string {
  // The deployment edge must replace these headers with trusted client IPs.
  const directIp = request.headers.get("x-real-ip")?.trim();
  const cloudflareIp = request.headers.get("cf-connecting-ip")?.trim();
  const forwardedIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return directIp || cloudflareIp || forwardedIp || "unknown";
}

export async function POST(request: Request) {
  const parsedBody = await readLimitedJson(request, MAX_BODY_BYTES);
  if ("error" in parsedBody) {
    return NextResponse.json(
      {
        error:
          parsedBody.error === "too_large"
            ? "Request is too large."
            : "Invalid JSON body.",
      },
      { status: parsedBody.error === "too_large" ? 413 : 400 },
    );
  }
  const body = parsedBody.value;

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: "Provide narration text to generate." },
      { status: 400 },
    );
  }

  let isBatchRequest = false;
  let rawTexts: unknown[];
  if (Array.isArray(body.texts)) {
    isBatchRequest = true;
    if ("text" in body) {
      return NextResponse.json(
        { error: "Send either text or texts, not both." },
        { status: 400 },
      );
    }
    rawTexts = body.texts;
  } else {
    if (typeof body.text !== "string") {
      return NextResponse.json(
        { error: "Provide narration text to generate." },
        { status: 400 },
      );
    }
    rawTexts = [body.text];
  }

  if (
    rawTexts.length === 0 ||
    rawTexts.length > 16
  ) {
    return NextResponse.json(
      { error: "Provide 1-16 narration lines." },
      { status: 400 },
    );
  }
  const stringTexts = rawTexts
    .filter((text): text is string => typeof text === "string")
  if (stringTexts.length !== rawTexts.length) {
    return NextResponse.json(
      { error: "Every narration line must be text." },
      { status: 400 },
    );
  }
  const normalizedTexts = stringTexts.map((text) => text.trim());
  if (normalizedTexts.some((text) => text.length === 0)) {
    return NextResponse.json(
      { error: "Narration text cannot be empty." },
      { status: 400 },
    );
  }
  if (
    normalizedTexts.reduce((total, text) => total + text.length, 0) >
    MAX_TEXT_LENGTH
  ) {
    return NextResponse.json(
      {
        error:
          "Voice generation is limited to 500 total characters per request.",
      },
      { status: 413 },
    );
  }

  const rawVoiceId = body.voiceId ?? DEFAULT_ELEVENLABS_VOICE_ID;
  if (
    typeof rawVoiceId !== "string" ||
    rawVoiceId.trim().length === 0 ||
    rawVoiceId.length > 100
  ) {
    return NextResponse.json({ error: "Invalid voice ID." }, { status: 400 });
  }
  const voiceId = resolveElevenLabsVoiceId(rawVoiceId);

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey || apiKey === "paste_later_when_ready") {
    return NextResponse.json(
      isBatchRequest
        ? { demoMode: true, audioUrls: normalizedTexts.map(() => null) }
        : { demoMode: true, audioUrl: null },
    );
  }

  const isSample = body.isSample === true;
  if ("isSample" in body && typeof body.isSample !== "boolean") {
    return NextResponse.json(
      { error: "isSample must be a boolean." },
      { status: 400 },
    );
  }

  const rateLimit = consumeVoiceGeneration(getClientIp(request), Date.now(), {
    isSample,
  });
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          "Voice generation limit reached. Try again after the hourly window resets.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  try {
    const client = new ElevenLabsClient({ apiKey });
    const audioUrls: Array<string | null> = [];
    let quotaFallback = false;

    for (let index = 0; index < normalizedTexts.length; index += 1) {
      if (quotaFallback) {
        audioUrls.push(null);
        continue;
      }

      const text = normalizedTexts[index];
      try {
        const audioStream = await convertSpeechWithFallbackAndRetry(
          client,
          voiceId,
          text,
        );
        const audio = Buffer.from(await new Response(audioStream).arrayBuffer());
        audioUrls.push(`data:audio/mpeg;base64,${audio.toString("base64")}`);
      } catch (lineError) {
        if (isQuotaExhaustedError(lineError)) {
          console.warn(
            "ElevenLabs quota/auth limit reached; returning graceful Preview Mode fallback.",
            { status: getElevenLabsErrorStatus(lineError) },
          );
          quotaFallback = true;
          audioUrls.push(null);
        } else {
          throw lineError;
        }
      }
    }

    if (quotaFallback) {
      return NextResponse.json(
        isBatchRequest
          ? { demoMode: true, quotaFallback: true, audioUrls }
          : { demoMode: true, quotaFallback: true, audioUrl: null },
      );
    }

    return NextResponse.json(
      isBatchRequest
        ? { demoMode: false, audioUrls }
        : { demoMode: false, audioUrl: audioUrls[0] },
    );
  } catch (error) {
    const status =
      typeof (error as { statusCode?: unknown })?.statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : typeof (error as { status?: unknown })?.status === "number"
          ? (error as { status: number }).status
          : undefined;
    const message =
      error instanceof Error ? error.message.toLowerCase() : "";

    console.error("ElevenLabs voice generation request failed.", { status });

    if (
      status === 429 ||
      message.includes("429") ||
      message.includes("rate limit") ||
      message.includes("quota")
    ) {
      return NextResponse.json(
        {
          error:
            "ElevenLabs API rate limit reached. Please wait a moment and try again.",
        },
        { status: 429 },
      );
    }

    return NextResponse.json(
      { error: "ElevenLabs could not generate the narration. Please try again." },
      { status: 502 },
    );
  }
}
