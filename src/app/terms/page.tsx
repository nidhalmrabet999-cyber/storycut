import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms",
  description: "Terms for StoryCut Studio.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#0c0c0e] px-5 py-14 text-[#f4f4f6] sm:px-8">
      <article className="mx-auto max-w-3xl">
        <Link className="nav-link inline-flex items-center gap-2 text-sm text-[#9898a6]" href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to StoryCut
        </Link>
        <p className="eyebrow mt-10">StoryCut Studio — Terms</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Terms of use</h1>
        <p className="mt-5 text-sm leading-7 text-[#9898a6]">
          You retain full rights to artwork and text you provide to StoryCut
          Studio. You are responsible for having permission to use that material
          and for reviewing any generated narration before publishing it.
        </p>
        <h2 className="mt-8 text-lg font-semibold">Connected services</h2>
        <p className="mt-2 text-sm leading-7 text-[#9898a6]">
          When you request automated beat matching or voice generation, the
          required panel thumbnails or narration text are sent to our configured
          vision or ElevenLabs voice providers. Their terms, privacy policies,
          and usage limits apply.
        </p>
        <h2 className="mt-8 text-lg font-semibold">Availability</h2>
        <p className="mt-2 text-sm leading-7 text-[#9898a6]">
          Features may evolve as the studio is updated. Keep your own backup of
          source artwork and exported project ZIP bundles.
        </p>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6 text-xs text-[#9898a6]">
          <div className="flex flex-wrap items-center gap-5">
            <Link className="nav-link" href="/">Home</Link>
            <Link className="nav-link" href="/studio">Studio</Link>
            <Link className="nav-link" href="/about">About</Link>
            <Link className="nav-link" href="/privacy">Privacy</Link>
          </div>
          <span>© 2026 StoryCut Studio</span>
        </footer>
      </article>
    </main>
  );
}
