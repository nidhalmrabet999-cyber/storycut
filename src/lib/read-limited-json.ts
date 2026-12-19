export type LimitedJsonResult =
  | { value: unknown }
  | { error: "invalid" | "too_large" };

export async function readLimitedJson(
  request: Request,
  maximumBytes: number,
): Promise<LimitedJsonResult> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumBytes) {
    return { error: "too_large" };
  }

  const reader = request.body?.getReader();
  if (!reader) {
    return { error: "invalid" };
  }

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      totalBytes += value.byteLength;
      if (totalBytes > maximumBytes) {
        await reader.cancel();
        return { error: "too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { error: "invalid" };
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    return { value: JSON.parse(new TextDecoder().decode(body)) as unknown };
  } catch {
    return { error: "invalid" };
  }
}
