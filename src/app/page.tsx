import Link from "next/link";
import {
  AudioLines,
  BookOpen,
  Mic,
  PanelsTopLeft,
  Sparkles,
  Upload,
} from "lucide-react";
import LandingPreviewCard from "@/components/LandingPreviewCard";

const workflow = [
  {
    step: "01",
    icon: PanelsTopLeft,
    title: "Slice up to 100 panels",
    description:
      "Upload one or multiple comic pages. Auto-slice panels in your browser and switch between LTR and RTL order.",
  },
  {
    step: "02",
    icon: Sparkles,
    title: "Draft beats & chapters",
    description:
      "Smart scene matching detects reading direction, keeps chapter continuity across batches, and writes editable narration.",
  },
  {
    step: "03",
    icon: AudioLines,
    title: "Add voice & export",
    description:
      "Use the Creator Voice Library or upload custom audio, preview in Remotion, and download your project bundle.",
  },
];

const capabilities = [
  {
    icon: BookOpen,
    title: "Auto direction & chapter matching",
    description:
      "Detects Right-to-Left manga vs. Left-to-Right comics automatically and tags each beat with its chapter and panels.",
  },
  {
    icon: Mic,
    title: "Creator Voice Library",
    description:
      "Choose from ready-made narrator and character voices with 1-click sample previews and ElevenLabs synthesis.",
  },
  {
    icon: Upload,
    title: "Custom voiceover upload",
    description:
      "Attach your own .mp3, .wav, .m4a, .ogg, or .webm recordings per beat and export them in your project ZIP.",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0c0c0e] text-[#f4f4f6]">
      <header className="border-b border-white/[0.08]">
        <nav
          className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8"
          aria-label="Main navigation"
        >
          <Link className="brand-lockup" href="/" aria-label="StoryCut Studio home">
            <span className="brand-mark">S</span>
            <span>
              <span className="font-display block text-sm font-semibold tracking-tight text-[#f4f4f6]">
                StoryCut
              </span>
              <span className="block text-[11px] text-[#9898a6]">Studio</span>
            </span>
          </Link>
          <div className="hidden items-center gap-7 text-sm text-[#9898a6] md:flex">
            <a className="nav-link" href="#workflow">
              Workflow
            </a>
            <a className="nav-link" href="#capabilities">
              Capabilities
            </a>
            <Link className="nav-link" href="/about">
              About
            </Link>
          </div>
          <Link className="button-primary" href="/studio">
            Open studio
          </Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[minmax(0,1.05fr)_minmax(400px,.95fr)]">
        <div>
          <p className="text-sm font-medium text-[#f5b82e]">
            For indie comic artists, webtoon studios, and visual storytellers
          </p>
          <h1 className="mt-3 max-w-xl text-4xl font-semibold leading-[1.06] tracking-[-0.035em] text-[#f4f4f6] sm:text-5xl lg:text-6xl">
            Turn comic pages into narrated cuts.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[#9898a6] sm:text-lg">
            Upload multiple pages, slice up to 100 panels in your browser,
            detect RTL or LTR reading order, and add ElevenLabs or custom
            voiceovers.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link className="button-primary button-large" href="/studio">
              Try live studio demo
            </Link>
            <a className="button-secondary button-large" href="#workflow">
              See how it works
            </a>
          </div>
          <p className="mt-3.5 text-xs text-[#9898a6]">
            No sign-up required. Load the sample comic in one click.
          </p>
        </div>

        <LandingPreviewCard />
      </section>

      <section id="workflow" className="border-y border-white/[0.08] bg-[#141417]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
          <h2 className="section-heading">
            From still pages to a cut you can hear.
          </h2>
          <ol className="mt-8 grid gap-5 md:grid-cols-3">
            {workflow.map(({ step, icon: Icon, title, description }) => (
              <li key={step} className="workflow-card flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#f5b82e]">
                    STEP {step}
                  </span>
                  <Icon className="h-5 w-5 text-[#9898a6]" aria-hidden="true" />
                </div>
                <div className="mt-5">
                  <h3 className="text-base font-semibold text-[#f4f4f6]">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-[#9898a6]">
                    {description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="capabilities" className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
        <h2 className="section-heading">
          Built for manga, comics, and webtoons.
        </h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {capabilities.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="pro-surface rounded-lg p-5"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded border border-white/[0.12] bg-[#0c0c0e]">
                <Icon className="h-4 w-4 text-[#f5b82e]" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#f4f4f6]">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#9898a6]">
                {description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <footer className="border-t border-white/[0.08] bg-[#0c0c0e]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
          <Link className="brand-lockup" href="/" aria-label="StoryCut Studio home">
            <span className="brand-mark">S</span>
            <span className="font-display text-sm font-semibold text-[#f4f4f6]">
              StoryCut Studio
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-[#9898a6]">
            <Link className="nav-link" href="/about">
              About
            </Link>
            <Link className="nav-link" href="/terms">
              Terms
            </Link>
            <Link className="nav-link" href="/privacy">
              Privacy
            </Link>
            <span>© 2026 StoryCut Studio</span>
          </div>
          <div
            className="flex min-h-10 items-center gap-2.5 rounded border border-white/[0.12] bg-[#141417] px-3.5 text-xs font-medium text-[#f4f4f6] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
            aria-label="Supported by ElevenLabs Grants"
          >
            <AudioLines className="h-4 w-4 text-[#f5b82e]" aria-hidden="true" />
            <span>Supported by ElevenLabs Grants</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
