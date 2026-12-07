import type { Metadata } from "next";
import GeneratorWorkbench from "@/components/GeneratorWorkbench";

export const metadata: Metadata = {
  title: "Kabelclip-generator",
  description: "Ontwerp een open 3D-printbare kabelclip op maat van je kabel.",
};

export default function KabelclipPage() {
  return <GeneratorWorkbench kind="cable-clip" />;
}
