import type { Metadata } from "next";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Diensten",
  description: "Custom 3D prints, persoonlijke cadeaus, functionele onderdelen en unieke ontwerpen op maat.",
};

const DIENSTEN = [
  { t: "Custom designs", p: "Van idee tot realiteit. Jouw ontwerp, mijn precisie." },
  { t: "Cadeaus & decoratie", p: "Unieke en persoonlijke cadeaus, voor elke gelegenheid." },
  { t: "Functionele onderdelen", p: "Sterke en praktische onderdelen voor dagelijks gebruik." },
  { t: "Fidget toys", p: "Voor ontspanning, focus en plezier." },
  { t: "Diverse toepassingen", p: "Van praktische items tot unieke hobbyprojecten. Alles is mogelijk!" },
];

export default function Diensten() {
  return (
    <PageShell>
      <div className="pagehead">
        <h1>Wat ik voor je print</h1>
        <p>Van idee tot realiteit. Jouw ontwerp, mijn precisie.</p>
      </div>
      <div className="grid">
        {DIENSTEN.map((d) => (
          <div className="card" key={d.t}><h3>{d.t}</h3><p>{d.p}</p></div>
        ))}
      </div>
    </PageShell>
  );
}
