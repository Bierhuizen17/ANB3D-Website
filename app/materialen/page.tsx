import type { Metadata } from "next";
import PageShell from "@/components/PageShell";
import MaterialChooser from "@/components/MaterialChooser";

export const metadata: Metadata = {
  title: "Materialen",
  description: "Ontdek de beschikbare 3D-printmaterialen PLA en PETG bij ANB3D.",
};

const MATERIALEN = [
  { t: "PLA", l: ["Mooie afwerking", "Strak en gedetailleerd", "Perfect voor decoratie en gadgets"] },
  { t: "PETG", l: ["Sterk en duurzaam", "Slijtvast", "Geschikt voor functionele onderdelen"] },
];

export default function Materialen() {
  return (
    <PageShell>
      <div className="pagehead">
        <h1>Beschikbare materialen</h1>
        <p>Andere materialen zijn op aanvraag mogelijk.</p>
      </div>
      <div className="grid mat">
        {MATERIALEN.map((m) => (
          <div className="card" key={m.t}>
            <h3>{m.t}</h3>
            <ul>{m.l.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        ))}
      </div>
      <MaterialChooser />
    </PageShell>
  );
}
