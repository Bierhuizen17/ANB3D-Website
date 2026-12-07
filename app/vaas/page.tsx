import type { Metadata } from "next";
import VaseGenerator from "@/components/VaseGenerator";
import { GOOGLE_FONTS_HREF } from "@/lib/vase";

export const metadata: Metadata = {
  title: "Vaas Generator",
  description: "Ontwerp je eigen 3D-printbare vaas en download de STL. ANB3D, 3D print service van Aeron Bierhuizen.",
};

export default function VaasPage() {
  return (
    <>
      {/* Lettertypes voor de tekst op de vaas */}
      <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      <VaseGenerator />
    </>
  );
}
