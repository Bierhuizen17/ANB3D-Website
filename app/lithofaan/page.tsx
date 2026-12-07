import type { Metadata } from "next";
import LithophaneGenerator from "@/components/LithophaneGenerator";

export const metadata: Metadata = {
  title: "Lithofaan Generator",
  description: "Zet foto’s om in 3D-printbare lithofanen en download de STL. ANB3D, 3D print service.",
};

export default function LithofaanPage() {
  return <LithophaneGenerator />;
}
