import type { Metadata } from "next";
import GeneratorWorkbench from "@/components/GeneratorWorkbench";

export const metadata: Metadata = {
  title: "Telefoonstandaard-generator",
  description: "Ontwerp een 3D-printbare telefoonstandaard met instelbare afmetingen en kijkhoek.",
};

export default function TelefoonstandaardPage() {
  return <GeneratorWorkbench kind="phone-stand" />;
}
