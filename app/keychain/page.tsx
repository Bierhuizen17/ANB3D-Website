import type { Metadata } from "next";
import KeychainCreator from "@/components/KeychainCreator";
import { KEYCHAIN_FONTS_HREF } from "@/lib/keychain/engine";

export const metadata: Metadata = {
  title: "3D-tekststudio – Keychain Creator",
  description: "Maak 3D-sleutelhangers en naamplaatjes uit tekst en download ze als STL. Door ANB3D, 3D Print Service.",
};

export default function KeychainPage() {
  return (
    <>
      {/* Lettertypes voor de tekst op de sleutelhanger */}
      <link rel="stylesheet" href={KEYCHAIN_FONTS_HREF} />
      <KeychainCreator />
    </>
  );
}
