"use client";

import Image from "next/image";
import { unzipSync } from "fflate";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  GripVertical,
  ImagePlus,
  LayoutGrid,
  LoaderCircle,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  drawSampleComicPage,
  orderPanels,
  sliceComicCanvas,
  type SliceMode,
} from "@/lib/panel-imaging";
import type { ReadingOrder, StoryPanel } from "@/types/story";

interface PanelSlicerProps {
  onPanelsChange: (panels: StoryPanel[], resetBeats: boolean) => void;
  readingOrder?: ReadingOrder;
  onReadingOrderChange?: (order: ReadingOrder) => void;
}

const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_ARCHIVE_BYTES = 100 * 1024 * 1024;
const MAX_SOURCE_EDGE = 2400;
const MAX_PANELS = 100;
const IMAGE_EXTENSION_RE = /\.(png|jpe?g|webp|gif|avif)$/i;
const ARCHIVE_EXTENSION_RE = /\.(cbz|zip)$/i;

function isArchiveFile(file: File): boolean {
  return ARCHIVE_EXTENSION_RE.test(file.name) || /zip|cbz/i.test(file.type);
}

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || IMAGE_EXTENSION_RE.test(file.name);
}

function getMimeTypeFromFilename(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".avif")) return "image/avif";
  return "image/jpeg";
}

async function decodeBlobToCanvas(source: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(source);
  const scale = Math.min(
    1,
    MAX_SOURCE_EDGE / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This browser could not load the comic page.");
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export default function PanelSlicer({
  onPanelsChange,
  readingOrder: controlledReadingOrder,
  onReadingOrderChange,
}: PanelSlicerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const sourceCanvasesRef = useRef<HTMLCanvasElement[]>([]);
  const draggedPanelIdRef = useRef<number | null>(null);
  const sensitivityTimeoutRef = useRef<number | null>(null);
  const prevControlledOrderRef = useRef<ReadingOrder | undefined>(
    controlledReadingOrder,
  );
  const [internalReadingOrder, setInternalReadingOrder] =
    useState<ReadingOrder>("ltr");
  const [rawPanels, setRawPanels] = useState<StoryPanel[]>([]);
  const [isSlicing, setIsSlicing] = useState(false);
  const [hasSource, setHasSource] = useState(false);
  const [sensitivity, setSensitivity] = useState(50);
  const [sliceMode, setSliceMode] = useState<"auto" | "full">("auto");
  const [showSettings, setShowSettings] = useState(false);
  const [dropTargetId, setDropTargetId] = useState<number | null>(null);
  const [isFileDragActive, setIsFileDragActive] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const readingOrder = controlledReadingOrder ?? internalReadingOrder;

  useEffect(
    () => () => {
      if (sensitivityTimeoutRef.current !== null) {
        window.clearTimeout(sensitivityTimeoutRef.current);
      }
    },
    [],
  );

  const rawPanelsRef = useRef<StoryPanel[]>(rawPanels);
  useEffect(() => {
    rawPanelsRef.current = rawPanels;
  }, [rawPanels]);

  useEffect(() => {
    if (
      controlledReadingOrder === undefined ||
      controlledReadingOrder === prevControlledOrderRef.current
    ) {
      return;
    }
    prevControlledOrderRef.current = controlledReadingOrder;
    const currentPanels = rawPanelsRef.current;
    if (currentPanels.length === 0) {
      return;
    }
    const ordered = orderPanels(currentPanels, controlledReadingOrder);
    setRawPanels(ordered);
    onPanelsChange(ordered, false);
  }, [controlledReadingOrder, onPanelsChange]);

  const publishPanels = useCallback(
    (panels: StoryPanel[], resetBeats = true) => {
      const ordered = orderPanels(panels, readingOrder);
      setRawPanels(ordered);
      onPanelsChange(ordered, resetBeats);
    },
    [onPanelsChange, readingOrder],
  );

  const sliceAllCanvases = (
    canvases: HTMLCanvasElement[],
    mode: SliceMode = sliceMode,
    gutterSensitivity = sensitivity,
    existingPanels: StoryPanel[] = [],
  ) => {
    let nextId =
      existingPanels.reduce((max, panel) => Math.max(max, panel.id), 0) + 1;
    let rowOffset =
      existingPanels.length > 0
        ? existingPanels.reduce((max, panel) => Math.max(max, panel.row), -1) +
          1
        : 0;
    const combined: StoryPanel[] = [...existingPanels];
    let hitCap = false;

    for (const canvas of canvases) {
      if (combined.length >= MAX_PANELS) {
        hitCap = true;
        break;
      }

      const pagePanels = sliceComicCanvas(
        canvas,
        mode,
        gutterSensitivity,
      );
      if (pagePanels.length === 0) {
        continue;
      }

      let maxPageRow = 0;
      for (const panel of pagePanels) {
        if (combined.length >= MAX_PANELS) {
          hitCap = true;
          break;
        }
        maxPageRow = Math.max(maxPageRow, panel.row);
        combined.push({
          ...panel,
          id: nextId,
          row: panel.row + rowOffset,
        });
        nextId += 1;
      }
      rowOffset += maxPageRow + 1;
    }

    if (combined.length === 0) {
      setError(
        "No panels were detected. Open Slicer settings to raise Gutter sensitivity or use the 2x2 grid fallback.",
      );
      setNotice("");
      publishPanels([], true);
      return;
    }

    setError("");
    setNotice(
      hitCap
        ? `Reached the ${MAX_PANELS}-panel task limit. The first ${MAX_PANELS} panels are loaded.`
        : "",
    );
    publishPanels(combined, true);
  };

  const handleUpload = async (fileList: FileList | null) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) {
      return;
    }

    for (const file of files) {
      if (isArchiveFile(file)) {
        if (file.size > MAX_ARCHIVE_BYTES) {
          setError(
            `Keep each .cbz / .zip archive under 100 MB (${file.name} is too large).`,
          );
          return;
        }
      } else if (isImageFile(file)) {
        if (file.size > MAX_IMAGE_BYTES) {
          setError(
            `Keep each comic page under 25 MB (${file.name} is too large).`,
          );
          return;
        }
      } else {
        setError(
          "Choose PNG, JPG, WebP, GIF, AVIF images or .cbz / .zip chapter archives.",
        );
        return;
      }
    }

    if (rawPanels.length >= MAX_PANELS) {
      setNotice(
        `Already at the ${MAX_PANELS}-panel limit. Clear or delete panels to add more.`,
      );
      return;
    }

    if (sensitivityTimeoutRef.current !== null) {
      window.clearTimeout(sensitivityTimeoutRef.current);
      sensitivityTimeoutRef.current = null;
    }

    setIsSlicing(true);
    setError("");
    setNotice("");
    try {
      const newCanvases: HTMLCanvasElement[] = [];
      let workingPanels: StoryPanel[] = [...rawPanels];
      let nextId =
        workingPanels.reduce((max, panel) => Math.max(max, panel.id), 0) + 1;
      let rowOffset =
        workingPanels.length > 0
          ? workingPanels.reduce((max, panel) => Math.max(max, panel.row), -1) +
            1
          : 0;
      let hitCap = false;

      const appendCanvas = (canvas: HTMLCanvasElement) => {
        newCanvases.push(canvas);
        const pagePanels = sliceComicCanvas(canvas, sliceMode, sensitivity);
        if (pagePanels.length === 0) {
          return;
        }
        let maxPageRow = 0;
        for (const panel of pagePanels) {
          if (workingPanels.length >= MAX_PANELS) {
            hitCap = true;
            break;
          }
          maxPageRow = Math.max(maxPageRow, panel.row);
          workingPanels = [
            ...workingPanels,
            {
              ...panel,
              id: nextId,
              row: panel.row + rowOffset,
            },
          ];
          nextId += 1;
        }
        rowOffset += maxPageRow + 1;
      };

      for (const file of files) {
        if (workingPanels.length >= MAX_PANELS) {
          hitCap = true;
          break;
        }

        if (isArchiveFile(file)) {
          let entries: Record<string, Uint8Array>;
          try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            entries = unzipSync(bytes);
          } catch {
            throw new Error(
              `${file.name} could not be opened as a .cbz / .zip archive. If it is a .cbr (RAR) file, convert it to .cbz (ZIP) or extract the images.`,
            );
          }

          const imageNames = Object.keys(entries)
            .filter((name) => {
              if (name.endsWith("/")) return false;
              if (name.startsWith("__MACOSX/") || name.includes("/__MACOSX/")) {
                return false;
              }
              const baseName = name.split("/").pop() ?? name;
              if (baseName.startsWith("._")) return false;
              return IMAGE_EXTENSION_RE.test(baseName);
            })
            .sort((a, b) =>
              a.localeCompare(b, undefined, {
                numeric: true,
                sensitivity: "base",
              }),
            );

          if (imageNames.length === 0) {
            throw new Error(
              `No supported images (PNG, JPG, WebP) were found inside ${file.name}.`,
            );
          }

          for (const entryName of imageNames) {
            if (workingPanels.length >= MAX_PANELS) {
              hitCap = true;
              break;
            }
            const entryData = entries[entryName];
            if (!entryData || entryData.byteLength === 0) {
              continue;
            }
            const copy = new Uint8Array(entryData.byteLength);
            copy.set(entryData);
            const blob = new Blob([copy], {
              type: getMimeTypeFromFilename(entryName),
            });
            const canvas = await decodeBlobToCanvas(blob);
            appendCanvas(canvas);
          }
        } else {
          const canvas = await decodeBlobToCanvas(file);
          appendCanvas(canvas);
        }
      }

      sourceCanvasesRef.current = [
        ...sourceCanvasesRef.current,
        ...newCanvases,
      ];
      setHasSource(sourceCanvasesRef.current.length > 0);

      if (workingPanels.length === 0) {
        setError(
          "No panels were detected. Open Slicer settings to raise Gutter sensitivity or use the 2x2 grid fallback.",
        );
        setNotice("");
        publishPanels([], true);
        return;
      }

      setNotice(
        hitCap
          ? `Reached the ${MAX_PANELS}-panel task limit. The first ${MAX_PANELS} panels are loaded.`
          : "",
      );
      publishPanels(workingPanels, true);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The comic pages could not be loaded.",
      );
    } finally {
      setIsSlicing(false);
    }
  };

  const loadSample = () => {
    if (sensitivityTimeoutRef.current !== null) {
      window.clearTimeout(sensitivityTimeoutRef.current);
      sensitivityTimeoutRef.current = null;
    }
    setIsSlicing(true);
    setError("");
    setNotice("");
    try {
      const canvas = drawSampleComicPage();
      sourceCanvasesRef.current = [canvas];
      setHasSource(true);
      sliceAllCanvases([canvas], sliceMode, sensitivity, []);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "The sample could not load.",
      );
    } finally {
      setIsSlicing(false);
    }
  };

  const clearAll = () => {
    if (sensitivityTimeoutRef.current !== null) {
      window.clearTimeout(sensitivityTimeoutRef.current);
      sensitivityTimeoutRef.current = null;
    }
    sourceCanvasesRef.current = [];
    setHasSource(false);
    setError("");
    setNotice("");
    publishPanels([], true);
  };

  const changeReadingOrder = (order: ReadingOrder) => {
    if (controlledReadingOrder === undefined) {
      setInternalReadingOrder(order);
    }
    onReadingOrderChange?.(order);
    const ordered = orderPanels(rawPanels, order);
    setRawPanels(ordered);
    onPanelsChange(ordered, false);
  };

  const reorderPanel = (sourceId: number, targetId: number) => {
    const sourceIndex = rawPanels.findIndex((panel) => panel.id === sourceId);
    const targetIndex = rawPanels.findIndex((panel) => panel.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) {
      return;
    }

    const reordered = [...rawPanels];
    const [draggedPanel] = reordered.splice(sourceIndex, 1);
    if (!draggedPanel) {
      return;
    }
    reordered.splice(targetIndex, 0, draggedPanel);
    setRawPanels(reordered);
    onPanelsChange(reordered, false);
  };

  const deletePanel = (panelId: number) => {
    const remainingPanels = rawPanels.filter((panel) => panel.id !== panelId);
    setRawPanels(remainingPanels);
    onPanelsChange(remainingPanels, false);
    setError("");
    if (remainingPanels.length < MAX_PANELS) {
      setNotice("");
    }
  };

  const changeSliceMode = (nextMode: "auto" | "full") => {
    setSliceMode(nextMode);
    if (sensitivityTimeoutRef.current !== null) {
      window.clearTimeout(sensitivityTimeoutRef.current);
      sensitivityTimeoutRef.current = null;
    }
    if (sourceCanvasesRef.current.length === 0) {
      return;
    }
    setIsSlicing(true);
    try {
      sliceAllCanvases(sourceCanvasesRef.current, nextMode, sensitivity, []);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Panel mode could not be updated.",
      );
    } finally {
      setIsSlicing(false);
    }
  };

  const changeSensitivity = (nextSensitivity: number) => {
    setSensitivity(nextSensitivity);
    if (sliceMode !== "auto") {
      setSliceMode("auto");
    }
    if (sensitivityTimeoutRef.current !== null) {
      window.clearTimeout(sensitivityTimeoutRef.current);
    }

    sensitivityTimeoutRef.current = window.setTimeout(() => {
      sensitivityTimeoutRef.current = null;
      const sources = sourceCanvasesRef.current;
      if (sources.length === 0) {
        return;
      }

      setIsSlicing(true);
      try {
        sliceAllCanvases(sources, "auto", nextSensitivity, []);
      } catch (caught) {
        setError(
          caught instanceof Error
            ? caught.message
            : "Panel detection could not be updated.",
        );
      } finally {
        setIsSlicing(false);
      }
    }, 180);
  };

  const useGridFallback = () => {
    if (sensitivityTimeoutRef.current !== null) {
      window.clearTimeout(sensitivityTimeoutRef.current);
      sensitivityTimeoutRef.current = null;
    }
    if (sourceCanvasesRef.current.length === 0) {
      setError("Upload comic pages or load the sample first.");
      return;
    }
    setIsSlicing(true);
    try {
      sliceAllCanvases(sourceCanvasesRef.current, "grid", sensitivity, []);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "The grid slice failed.",
      );
    } finally {
      setIsSlicing(false);
    }
  };

  const orderedPanels = rawPanels;

  return (
    <section
      className="rounded-xl border border-white/[0.08] bg-[#141417] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-5"
      aria-labelledby="slicer-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-5 items-center rounded border border-[#f5b82e]/30 bg-[#f5b82e]/10 px-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#f5b82e]">
              Bin 01
            </span>
            <h2
              id="slicer-title"
              className="text-sm font-semibold tracking-tight text-zinc-100 sm:text-base"
            >
              Media Bin &amp; Panel Slicer
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            PNG, JPG, WebP, or .cbz / .zip chapter archives (up to {MAX_PANELS} panels), or load the sample.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-white/[0.08] bg-[#0c0c0e] px-2.5 py-1 font-mono text-xs font-medium tabular-nums text-zinc-200">
            {String(orderedPanels.length).padStart(2, "0")} / {MAX_PANELS}
          </span>
          {orderedPanels.length > 0 && (
            <button
              type="button"
              onClick={clearAll}
              disabled={isSlicing}
              className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#0c0c0e] px-2.5 py-1 text-xs font-medium text-zinc-400 transition-colors hover:border-white/[0.16] hover:text-zinc-100 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Compact NLE toolbar */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          className="sr-only"
          type="file"
          multiple
          accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.avif,.cbz,.zip"
          aria-label="Upload comic pages"
          onChange={(event) => {
            void handleUpload(event.currentTarget.files);
            event.currentTarget.value = "";
          }}
        />
        <button
          type="button"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-zinc-100 px-3.5 text-xs font-semibold text-zinc-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => inputRef.current?.click()}
          disabled={isSlicing}
        >
          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          {orderedPanels.length > 0 ? "Add pages" : "Upload pages"}
        </button>

        <button
          type="button"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0c0c0e] px-3 text-xs font-semibold text-zinc-200 transition-colors hover:border-white/[0.18] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          onClick={loadSample}
          disabled={isSlicing}
        >
          <Sparkles className="h-3.5 w-3.5 text-[#f5b82e]" aria-hidden="true" />
          Load Sample Comic
        </button>

        <div
          className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0c0c0e] p-0.5"
          role="group"
          aria-label="Slicing mode"
        >
          <button
            type="button"
            className={`h-full rounded-md px-2.5 text-xs font-semibold transition-colors ${
              sliceMode === "auto"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
            aria-pressed={sliceMode === "auto"}
            onClick={() => changeSliceMode("auto")}
          >
            Auto-slice
          </button>
          <button
            type="button"
            className={`h-full rounded-md px-2.5 text-xs font-semibold transition-colors ${
              sliceMode === "full"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
            aria-pressed={sliceMode === "full"}
            onClick={() => changeSliceMode("full")}
          >
            Full pages
          </button>
        </div>

        <div
          className="inline-flex h-9 items-center rounded-lg border border-white/[0.08] bg-[#0c0c0e] p-0.5 sm:ml-auto"
          role="group"
          aria-label="Reading direction"
        >
          <button
            type="button"
            className={`h-full rounded-md px-2.5 text-xs font-semibold transition-colors ${
              readingOrder === "ltr"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
            aria-pressed={readingOrder === "ltr"}
            onClick={() => changeReadingOrder("ltr")}
          >
            LTR
          </button>
          <button
            type="button"
            className={`h-full rounded-md px-2.5 text-xs font-semibold transition-colors ${
              readingOrder === "rtl"
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
            aria-pressed={readingOrder === "rtl"}
            onClick={() => changeReadingOrder("rtl")}
          >
            RTL
          </button>
        </div>

        <button
          type="button"
          aria-expanded={showSettings}
          onClick={() => setShowSettings((prev) => !prev)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0c0c0e] px-2.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/[0.16] hover:text-zinc-100"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Settings
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showSettings ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Collapsible Slicer Settings */}
      {showSettings && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/[0.08] bg-[#0c0c0e] p-3.5">
          <div className="min-w-[220px] flex-1">
            <div className="flex items-center justify-between gap-3">
              <label
                className="text-xs font-semibold text-zinc-200"
                htmlFor="gutter-sensitivity"
              >
                Gutter sensitivity
              </label>
              <span className="font-mono text-xs tabular-nums text-[#f5b82e]">
                {sensitivity}%
              </span>
            </div>
            <input
              id="gutter-sensitivity"
              className="mt-2 w-full accent-[#f5b82e]"
              type="range"
              min={0}
              max={100}
              step={5}
              value={sensitivity}
              aria-valuetext={`${sensitivity}% gutter sensitivity`}
              onChange={(event) =>
                changeSensitivity(Number(event.target.value))
              }
            />
            <p className="mt-1 text-[11px] text-zinc-400">
              Works for white manga gutters and dark webtoon strips. Raise if panels stay merged.
            </p>
          </div>

          <button
            type="button"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#141417] px-3 text-xs font-medium text-zinc-200 transition-colors hover:border-white/[0.18] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            onClick={useGridFallback}
            disabled={isSlicing || !hasSource}
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            Grid split (2x2 per page)
          </button>
        </div>
      )}

      {error && (
        <p
          className="mt-3 rounded-lg border border-rose-500/30 bg-rose-950/30 px-3 py-2 text-xs text-rose-200"
          role="alert"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          className="mt-3 rounded-lg border border-[#f5b82e]/30 bg-[#f5b82e]/10 px-3 py-2 text-xs text-[#fde68a]"
          role="status"
        >
          {notice}
        </p>
      )}

      {/* Media Well / Panel Grid */}
      {isSlicing ? (
        <div
          className="mt-3.5 flex min-h-36 items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-[#0c0c0e] p-6 text-xs font-medium text-zinc-300"
          role="status"
        >
          <LoaderCircle
            className="h-4 w-4 animate-spin text-[#f5b82e]"
            aria-hidden="true"
          />
          Slicing comic panels...
        </div>
      ) : orderedPanels.length === 0 ? (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            if (!isFileDragActive) {
              setIsFileDragActive(true);
            }
          }}
          onDragLeave={(event) => {
            if (
              isFileDragActive &&
              !event.currentTarget.contains(event.relatedTarget as Node | null)
            ) {
              setIsFileDragActive(false);
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            setIsFileDragActive(false);
            void handleUpload(event.dataTransfer.files);
          }}
          className={`mt-3.5 flex min-h-36 flex-col items-center justify-center rounded-lg border border-dashed p-6 text-center transition-colors ${
            isFileDragActive
              ? "border-[#f5b82e] bg-[#f5b82e]/[0.06]"
              : "border-white/[0.1] bg-[#0c0c0e]/70"
          }`}
        >
          <p className="text-sm font-medium text-zinc-200">
            {isFileDragActive ? "Drop pages or .cbz archive to import" : "Media bin is empty"}
          </p>
          <p className="mt-1 max-w-md text-xs text-zinc-500">
            Drag &amp; drop PNG, JPG, WebP, or .cbz / .zip chapter archives here, or click Load Sample Comic.
          </p>
        </div>
      ) : (
        <div className="mt-3.5 max-h-[360px] overflow-y-auto pr-1">
          <ol
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-5"
            aria-label="Sliced comic panels"
          >
            {orderedPanels.map((panel, index) => (
              <li
                key={panel.id}
                draggable
                onDragStart={(event) => {
                  if (
                    event.target instanceof HTMLElement &&
                    event.target.closest("button")
                  ) {
                    event.preventDefault();
                    return;
                  }
                  draggedPanelIdRef.current = panel.id;
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", String(panel.id));
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  if (dropTargetId !== panel.id) {
                    setDropTargetId(panel.id);
                  }
                }}
                onDragLeave={(event) => {
                  if (
                    dropTargetId === panel.id &&
                    !event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  ) {
                    setDropTargetId(null);
                  }
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const sourceId = Number(
                    event.dataTransfer.getData("text/plain"),
                  );
                  const draggedId =
                    Number.isFinite(sourceId) && sourceId > 0
                      ? sourceId
                      : draggedPanelIdRef.current;
                  if (draggedId !== null) {
                    reorderPanel(draggedId, panel.id);
                  }
                  draggedPanelIdRef.current = null;
                  setDropTargetId(null);
                }}
                onDragEnd={() => {
                  draggedPanelIdRef.current = null;
                  setDropTargetId(null);
                }}
                className={`group overflow-hidden rounded-lg border bg-[#0c0c0e] transition-colors ${
                  dropTargetId === panel.id
                    ? "border-[#f5b82e] ring-1 ring-[#f5b82e]/60"
                    : "border-white/[0.08] hover:border-white/[0.18]"
                }`}
              >
                <div className="flex items-center justify-between gap-1 border-b border-white/[0.06] bg-[#141417] px-2 py-1">
                  <div className="flex min-w-0 items-center gap-1 font-mono text-[11px] font-medium text-zinc-300">
                    <GripVertical
                      className="h-3 w-3 shrink-0 cursor-grab text-zinc-500"
                      aria-hidden="true"
                    />
                    <span className="truncate tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={`Move panel ${index + 1} earlier`}
                      disabled={index === 0}
                      onClick={() =>
                        reorderPanel(
                          panel.id,
                          orderedPanels[index - 1]?.id ?? panel.id,
                        )
                      }
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-400 transition-colors hover:bg-white/[0.08] hover:text-zinc-100 disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={`Move panel ${index + 1} later`}
                      disabled={index === orderedPanels.length - 1}
                      onClick={() =>
                        reorderPanel(
                          panel.id,
                          orderedPanels[index + 1]?.id ?? panel.id,
                        )
                      }
                    >
                      <ArrowDown className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="inline-flex h-5 w-5 items-center justify-center rounded text-rose-300/80 transition-colors hover:bg-rose-950/60 hover:text-rose-200"
                      aria-label={`Delete panel ${index + 1}`}
                      onClick={() => deletePanel(panel.id)}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="relative aspect-[4/5] bg-[#0c0c0e]">
                  <Image
                    src={panel.imageUrl}
                    alt={`Sliced comic panel ${index + 1}`}
                    fill
                    unoptimized
                    draggable={false}
                    sizes="(max-width: 640px) 45vw, 180px"
                    className="object-cover"
                  />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
