import type { Metadata } from "next";
import GeneratorWorkbench from "@/components/GeneratorWorkbench";

export const metadata: Metadata = {
  title: "Plantenpot-generator",
  description: "Ontwerp een 3D-printbare plantenpot met instelbare maten, wanddikte en drainage.",
};

export default function PlantenpotPage() {
  return <GeneratorWorkbench kind="plant-pot" />;
}
