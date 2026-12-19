import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy",
  description: "Privacy notes for StoryCut Studio.",
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#0c0c0e] px-5 py-14 text-[#f4f4f6] sm:px-8">
      <article className="mx-auto max-w-3xl">
        <Link className="nav-link inline-flex items-center gap-2 text-sm text-[#9898a6]" href="/">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to StoryCut
        </Link>
        <p className="eyebrow mt-10">StoryCut Studio — Privacy notes</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">Privacy</h1>
        <p className="mt-5 text-sm leading-7 text-[#9898a6]">
          Uploaded pages are sliced locally in your browser and are not sent to
          external servers unless you request automated panel matching.
        </p>
        <h2 className="mt-8 text-lg font-semibold">Provider requests</h2>
        <p className="mt-2 text-sm leading-7 text-[#9898a6]">
          When you request beat matching, resized panel thumbnails and your
          prompt are sent to the configured vision service. When you request
          voice synthesis, narration text is sent to ElevenLabs. API keys stay
          on the server in deployment secrets, never in browser code. Review
          each provider&apos;s retention and privacy terms before sending
          unpublished work.
        </p>
        <h2 className="mt-8 text-lg font-semibold">Local session state</h2>
        <p className="mt-2 text-sm leading-7 text-[#9898a6]">
          The studio keeps working project state in your browser session;
          refreshing the page clears the unsaved story. To enforce voice
          rate limits, the server reads a client IP from trusted proxy headers
          and keeps request timestamps in process memory for a rolling-hour
          window.
        </p>
        <h2 className="mt-8 text-lg font-semibold">Third-party trackers</h2>
        <p className="mt-2 text-sm leading-7 text-[#9898a6]">
          StoryCut Studio adds no advertising trackers. Provider requests are
          subject to each provider&apos;s own retention policies.
        </p>

        <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6 text-xs text-[#9898a6]">
          <div className="flex flex-wrap items-center gap-5">
            <Link className="nav-link" href="/">Home</Link>
            <Link className="nav-link" href="/studio">Studio</Link>
            <Link className="nav-link" href="/about">About</Link>
            <Link className="nav-link" href="/terms">Terms</Link>
          </div>
          <span>© 2026 StoryCut Studio</span>
        </footer>
      </article>
    </main>
  );
}
