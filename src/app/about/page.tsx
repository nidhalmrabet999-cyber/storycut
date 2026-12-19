import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, AudioLines, PanelsTopLeft, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "About",
  description: "About StoryCut Studio and its visual storytelling workflow.",
};

const workflow = [
  {
    icon: PanelsTopLeft,
    title: "Keep the art in your hands",
    description:
      "Panel detection, crop adjustments, and reading-order edits happen in the browser.",
  },
  {
    icon: Sparkles,
    title: "Shape the story",
    description:
      "When requested, resized panel previews and your prompt are used to draft editable story beats.",
  },
  {
    icon: AudioLines,
    title: "Preview and export",
    description:
      "Remotion animates the beats; the project ZIP contains the timeline, panel images, and generated audio.",
  },
];

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#0c0c0e] px-5 py-14 text-[#f4f4f6] sm:px-8">
      <article className="mx-auto max-w-4xl">
        <Link className="nav-link inline-flex items-center gap-2 text-sm text-[#9898a6]" href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to StoryCut
        </Link>
        <p className="eyebrow mt-10">StoryCut Studio</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
          A production desk for stories told in panels.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-7 text-[#9898a6]">
          StoryCut helps comic artists, webtoon creators, and visual storytellers
          turn a page into an editable, narrated video preview while keeping
          creative decisions in the creator&apos;s hands.
        </p>

        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {workflow.map(({ icon: Icon, title, description }, index) => (
            <li key={title} className="workflow-card">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-[#f5b82e]">
                  STEP 0{index + 1}
                </span>
                <Icon className="h-5 w-5 text-[#9898a6]" aria-hidden="true" />
              </div>
              <h2 className="mt-6 text-base font-semibold text-[#f4f4f6]">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-[#9898a6]">
                {description}
              </p>
            </li>
          ))}
        </ol>

        <section className="pro-surface mt-10 rounded-lg p-5 sm:p-7">
          <h2 className="text-lg font-semibold text-[#f4f4f6]">Studio status</h2>
          <p className="mt-3 text-sm leading-7 text-[#9898a6]">
            Projects run directly in your browser with local session state and
            portable ZIP bundle exports. Connected provider keys are kept
            securely on the server.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link className="button-primary" href="/studio">
              Open the studio
            </Link>
            <Link className="button-secondary" href="/privacy">
              Read privacy notes
            </Link>
          </div>
        </section>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6 text-xs text-[#9898a6]">
          <div className="flex flex-wrap items-center gap-5">
            <Link className="nav-link" href="/">Home</Link>
            <Link className="nav-link" href="/studio">Studio</Link>
            <Link className="nav-link" href="/terms">Terms</Link>
            <Link className="nav-link" href="/privacy">Privacy</Link>
          </div>
          <span>© 2026 StoryCut Studio</span>
        </footer>
      </article>
    </main>
  );
}
