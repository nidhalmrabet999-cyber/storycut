import { splitAxisByGutters } from "@/lib/story-validation";
import {
  classifyGutterPixel,
  getGutterRatioThreshold,
} from "@/lib/gutter-detection";
import type { ReadingOrder, StoryPanel } from "@/types/story";

const MAX_ANALYSIS_EDGE = 1600;

export type SliceMode = "auto" | "full" | "grid";

function createAnalysisCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const scale = Math.min(
    1,
    MAX_ANALYSIS_EDGE / Math.max(source.width, source.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("This browser could not prepare the comic image.");
  }
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function findRowGutterProfile(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  sensitivity: number,
): number[] {
  const ratios = new Array<number>(height);

  for (let y = 0; y < height; y += 1) {
    let lightCount = 0;
    let darkCount = 0;
    let transparentCount = 0;

    for (let x = 0; x < width; x += 1) {
      const pixelOffset = (y * width + x) * 4;
      const kind = classifyGutterPixel(
        pixels[pixelOffset],
        pixels[pixelOffset + 1],
        pixels[pixelOffset + 2],
        pixels[pixelOffset + 3],
        sensitivity,
      );
      if (kind === "light") {
        lightCount += 1;
      } else if (kind === "dark") {
        darkCount += 1;
      } else if (kind === "transparent") {
        transparentCount += 1;
      }
    }

    ratios[y] =
      Math.max(lightCount + transparentCount, darkCount + transparentCount) /
      width;
  }

  return ratios;
}

function findColumnGutterProfile(
  pixels: Uint8ClampedArray,
  width: number,
  yStart: number,
  yEnd: number,
  sensitivity: number,
): number[] {
  const rowCount = Math.max(1, yEnd - yStart);
  const ratios = new Array<number>(width);

  for (let x = 0; x < width; x += 1) {
    let lightCount = 0;
    let darkCount = 0;
    let transparentCount = 0;

    for (let y = yStart; y < yEnd; y += 1) {
      const pixelOffset = (y * width + x) * 4;
      const kind = classifyGutterPixel(
        pixels[pixelOffset],
        pixels[pixelOffset + 1],
        pixels[pixelOffset + 2],
        pixels[pixelOffset + 3],
        sensitivity,
      );
      if (kind === "light") {
        lightCount += 1;
      } else if (kind === "dark") {
        darkCount += 1;
      } else if (kind === "transparent") {
        transparentCount += 1;
      }
    }

    ratios[x] =
      Math.max(lightCount + transparentCount, darkCount + transparentCount) /
      rowCount;
  }

  return ratios;
}

function cropPanelFromCanvas(
  canvas: HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
  id: number,
  row: number,
  column: number,
): StoryPanel {
  const crop = document.createElement("canvas");
  crop.width = width;
  crop.height = height;
  const cropContext = crop.getContext("2d");
  if (!cropContext) {
    throw new Error("This browser could not crop a comic panel.");
  }
  cropContext.drawImage(canvas, x, y, width, height, 0, 0, width, height);
  return {
    id,
    imageUrl: crop.toDataURL("image/jpeg", 0.92),
    width,
    height,
    row,
    column,
  };
}

export function orderPanels(
  panels: StoryPanel[],
  readingOrder: ReadingOrder,
): StoryPanel[] {
  return [...panels].sort((first, second) => {
    if (first.row !== second.row) {
      return first.row - second.row;
    }
    return readingOrder === "rtl"
      ? second.column - first.column
      : first.column - second.column;
  });
}

export function sliceComicCanvas(
  source: HTMLCanvasElement,
  modeOrGridFallback: boolean | SliceMode = "auto",
  sensitivity = 50,
): StoryPanel[] {
  if (source.width < 2 || source.height < 2) {
    return [];
  }

  const mode: SliceMode =
    typeof modeOrGridFallback === "boolean"
      ? modeOrGridFallback
        ? "grid"
        : "auto"
      : modeOrGridFallback;

  const canvas = createAnalysisCanvas(source);
  if (mode === "full") {
    return [
      cropPanelFromCanvas(canvas, 0, 0, canvas.width, canvas.height, 1, 0, 0),
    ];
  }

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("This browser could not read the comic image.");
  }

  if (mode === "grid") {
    const rows = [
      { start: 0, end: Math.floor(canvas.height / 2) },
      { start: Math.floor(canvas.height / 2), end: canvas.height },
    ];
    const columns = [
      { start: 0, end: Math.floor(canvas.width / 2) },
      { start: Math.floor(canvas.width / 2), end: canvas.width },
    ];
    const gridPanels: StoryPanel[] = [];
    for (const [row, yBounds] of rows.entries()) {
      for (const [column, xBounds] of columns.entries()) {
        const width = xBounds.end - xBounds.start;
        const height = yBounds.end - yBounds.start;
        if (width < 8 || height < 8) continue;
        gridPanels.push(
          cropPanelFromCanvas(
            canvas,
            xBounds.start,
            yBounds.start,
            width,
            height,
            gridPanels.length + 1,
            row,
            column,
          ),
        );
      }
    }
    return gridPanels;
  }

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const gutterThreshold = getGutterRatioThreshold(sensitivity);
  const minimumRowGutter = Math.max(8, Math.round(canvas.height * 0.008));
  const minimumColumnGutter = Math.max(8, Math.round(canvas.width * 0.008));
  const minPanelWidth = Math.min(
    canvas.width,
    Math.max(100, Math.round(canvas.width * 0.14)),
  );
  const minPanelHeight = Math.min(
    canvas.height,
    Math.max(100, Math.round(canvas.height * 0.08)),
  );

  const rowProfile = findRowGutterProfile(
    imageData,
    canvas.width,
    canvas.height,
    sensitivity,
  );
  const rows = splitAxisByGutters(
    rowProfile,
    minimumRowGutter,
    gutterThreshold,
  );

  const panels: StoryPanel[] = [];
  for (const [row, yBounds] of rows.entries()) {
    const height = yBounds.end - yBounds.start;
    if (height < minPanelHeight) {
      continue;
    }

    const rowColumns = splitAxisByGutters(
      findColumnGutterProfile(
        imageData,
        canvas.width,
        yBounds.start,
        yBounds.end,
        sensitivity,
      ),
      minimumColumnGutter,
      gutterThreshold,
    );

    for (const [column, xBounds] of rowColumns.entries()) {
      const width = xBounds.end - xBounds.start;
      if (width < minPanelWidth) {
        continue;
      }

      panels.push(
        cropPanelFromCanvas(
          canvas,
          xBounds.start,
          yBounds.start,
          width,
          height,
          panels.length + 1,
          row,
          column,
        ),
      );
    }
  }

  if (panels.length === 0) {
    return [
      cropPanelFromCanvas(canvas, 0, 0, canvas.width, canvas.height, 1, 0, 0),
    ];
  }

  return panels;
}

export async function createMatchThumbnail(
  imageUrl: string,
): Promise<{ imageBase64: string; width: number; height: number }> {
  const image = new Image();
  image.src = imageUrl;
  await image.decode();

  const scale = Math.min(1, 512 / image.naturalWidth);
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const thumbnail = document.createElement("canvas");
  thumbnail.width = width;
  thumbnail.height = height;
  const context = thumbnail.getContext("2d");
  if (!context) {
    throw new Error("This browser could not prepare a panel thumbnail.");
  }
  context.drawImage(image, 0, 0, width, height);
  const dataUrl = thumbnail.toDataURL("image/jpeg", 0.82);

  return {
    imageBase64: dataUrl.slice(dataUrl.indexOf(",") + 1),
    width,
    height,
  };
}

function drawSpeechBubble(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  text: string,
): void {
  context.save();
  context.fillStyle = "#fff";
  context.strokeStyle = "#111";
  context.lineWidth = 5;
  context.beginPath();
  context.ellipse(
    x + width / 2,
    y + height / 2,
    width / 2,
    height / 2,
    0,
    0,
    Math.PI * 2,
  );
  context.fill();
  context.stroke();
  context.fillStyle = "#111";
  context.font = "bold 20px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, x + width / 2, y + height / 2, width - 18);
  context.restore();
}

function drawCharacter(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
  running = false,
): void {
  context.save();
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 18 * scale;
  context.lineCap = "round";
  context.beginPath();
  context.arc(x, y, 24 * scale, 0, Math.PI * 2);
  context.fill();
  context.beginPath();
  context.moveTo(x, y + 24 * scale);
  context.lineTo(x + (running ? -8 : 0) * scale, y + 108 * scale);
  context.moveTo(x, y + 52 * scale);
  context.lineTo(x - 42 * scale, y + 82 * scale);
  context.moveTo(x, y + 52 * scale);
  context.lineTo(x + (running ? 54 : 42) * scale, y + 28 * scale);
  context.moveTo(x, y + 108 * scale);
  context.lineTo(x - (running ? 46 : 28) * scale, y + 158 * scale);
  context.moveTo(x, y + 108 * scale);
  context.lineTo(x + (running ? 50 : 28) * scale, y + 156 * scale);
  context.stroke();
  context.restore();
}

function drawScene(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  scene: number,
): void {
  const backgrounds = ["#172554", "#172033", "#7c2d12", "#312e81"];
  context.fillStyle = backgrounds[scene];
  context.fillRect(x, y, width, height);

  if (scene === 0) {
    context.fillStyle = "#fef3c7";
    context.beginPath();
    context.arc(x + width * 0.76, y + height * 0.2, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#dbeafe";
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x + width * 0.66, y + height * 0.03);
    context.lineTo(x + width * 0.6, y + height * 0.15);
    context.lineTo(x + width * 0.68, y + height * 0.15);
    context.lineTo(x + width * 0.58, y + height * 0.29);
    context.stroke();
    context.fillStyle = "#0f172a";
    for (let index = 0; index < 5; index += 1) {
      const buildingY = y + height * 0.56 + (index % 2) * 30;
      context.fillRect(
        x + index * 100,
        buildingY,
        82,
        Math.max(0, y + height - buildingY),
      );
    }
    drawCharacter(context, x + width * 0.48, y + height * 0.61, 0.8, "#111827");
    drawSpeechBubble(context, x + 24, y + 26, 190, 62, "THE SIGNAL!");
  } else if (scene === 1) {
    const glow = context.createRadialGradient(
      x + width * 0.5,
      y + height * 0.56,
      12,
      x + width * 0.5,
      y + height * 0.56,
      240,
    );
    glow.addColorStop(0, "#fde68a");
    glow.addColorStop(1, "#1e293b");
    context.fillStyle = glow;
    context.fillRect(x, y, width, height);
    context.fillStyle = "#fef3c7";
    context.beginPath();
    context.arc(x + width * 0.5, y + height * 0.5, 58, 0, Math.PI * 2);
    context.fill();
    drawCharacter(context, x + width * 0.5, y + height * 0.48, 1.1, "#111827");
    drawSpeechBubble(context, x + width * 0.53, y + 30, 180, 62, "IT'S ALIVE");
  } else if (scene === 2) {
    context.strokeStyle = "#fed7aa";
    context.lineWidth = 5;
    for (let index = 0; index < 9; index += 1) {
      context.beginPath();
      context.moveTo(x + 20, y + 70 + index * 48);
      context.lineTo(x + width - 30, y + 18 + index * 42);
      context.stroke();
    }
    context.fillStyle = "#f97316";
    context.beginPath();
    context.arc(x + width * 0.72, y + height * 0.36, 76, 0, Math.PI * 2);
    context.fill();
    drawCharacter(context, x + width * 0.38, y + height * 0.42, 1.35, "#111827", true);
    drawSpeechBubble(context, x + 24, y + height * 0.76, 172, 62, "RUN!");
  } else {
    const sunrise = context.createLinearGradient(x, y, x, y + height);
    sunrise.addColorStop(0, "#312e81");
    sunrise.addColorStop(0.55, "#fb923c");
    sunrise.addColorStop(1, "#fef3c7");
    context.fillStyle = sunrise;
    context.fillRect(x, y, width, height);
    context.fillStyle = "#fff7ed";
    context.beginPath();
    context.arc(x + width * 0.72, y + height * 0.45, 70, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#1e1b4b";
    context.fillRect(x, y + height * 0.78, width, height * 0.22);
    drawCharacter(context, x + width * 0.45, y + height * 0.52, 0.95, "#111827");
    drawSpeechBubble(context, x + 25, y + 28, 186, 62, "A NEW DAY");
  }

  context.strokeStyle = "#09090b";
  context.lineWidth = 12;
  context.strokeRect(x + 6, y + 6, width - 12, height - 12);
}

export function drawSampleComicPage(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1000;
  canvas.height = 1200;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("This browser could not draw the sample comic.");
  }

  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const margin = 24;
  const gutter = 24;
  const panelWidth = (canvas.width - margin * 2 - gutter) / 2;
  const panelHeight = (canvas.height - margin * 2 - gutter) / 2;

  for (let scene = 0; scene < 4; scene += 1) {
    const row = Math.floor(scene / 2);
    const column = scene % 2;
    drawScene(
      context,
      margin + column * (panelWidth + gutter),
      margin + row * (panelHeight + gutter),
      panelWidth,
      panelHeight,
      scene,
    );
  }

  return canvas;
}
