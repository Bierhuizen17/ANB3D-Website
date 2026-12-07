import type { Metadata } from "next";
import GeneratorWorkbench from "@/components/GeneratorWorkbench";

export const metadata: Metadata = {
  title: "Doos- en behuizingsgenerator",
  description: "Ontwerp een maatwerk doos of eenvoudige behuizing en download het STL-bestand.",
};

export default function DoosPage() {
  return <GeneratorWorkbench kind="box" />;
}
