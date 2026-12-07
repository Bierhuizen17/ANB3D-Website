"use client";

import Link from "next/link";
import { useState } from "react";
import "./MaterialChooser.css";

type UseCase = "decoratie" | "functioneel" | "twijfel";

const CHOICES: { key: UseCase; label: string }[] = [
  { key: "decoratie", label: "Decoratie of cadeau" },
  { key: "functioneel", label: "Functioneel onderdeel" },
  { key: "twijfel", label: "Ik twijfel" },
];

const ADVICE: Record<UseCase, { material: string; description: string }> = {
  decoratie: {
    material: "PLA",
    description: "Een goede start voor decoratie en cadeaus, met een strakke, gedetailleerde afwerking.",
  },
  functioneel: {
    material: "PETG",
    description: "Geschikt voor functionele onderdelen waarvoor sterkte en slijtvastheid belangrijk zijn.",
  },
  twijfel: {
    material: "Vraag advies",
    description: "De beste keuze hangt af van het gebruik en het ontwerp. Beschrijf je idee, dan denk ik mee.",
  },
};

export default function MaterialChooser() {
  const [useCase, setUseCase] = useState<UseCase>("decoratie");
  const advice = ADVICE[useCase];

  return (
    <section className="material-chooser" aria-labelledby="material-chooser-title">
      <h2 id="material-chooser-title">Hulp bij materiaalkeuze</h2>
      <p>Kies waarvoor je print bedoeld is voor een eerste materiaaladvies.</p>
      <div className="material-choices" role="group" aria-label="Toepassing van de print">
        {CHOICES.map((choice) => (
          <button
            key={choice.key}
            type="button"
            aria-pressed={useCase === choice.key}
            onClick={() => setUseCase(choice.key)}
          >
            {choice.label}
          </button>
        ))}
      </div>
      <div className="material-advice" aria-live="polite">
        <span>Materiaaladvies</span>
        <h3>{advice.material}</h3>
        <p>{advice.description}</p>
        <Link href="/contact/">Vraag naar de mogelijkheden</Link>
      </div>
    </section>
  );
}
