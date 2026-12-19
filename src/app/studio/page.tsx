import type { Metadata } from "next";
import StudioWorkspace from "@/components/StudioWorkspace";

export const metadata: Metadata = {
  title: "Studio | StoryCut",
  description: "Turn comic panels into a narrated, cinematic story preview.",
};

export default function StudioPage() {
  return <StudioWorkspace />;
}
