import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import { TOOLS } from "@/lib/site";

export const metadata: Metadata = {
  title: "3D Ontwerp Studio",
  description: "Ontwerp zelf 3D-printbare modellen met de gratis generators van ANB3D.",
};

export default function StudioPage() {
  return (
    <PageShell>
      <header className="pagehead">
        <h1>3D Ontwerp Studio</h1>
        <p>Kies een generator, stel je ontwerp samen en download het model als STL.</p>
      </header>
      <div className="grid">
        {TOOLS.map((tool) => (
          <Link key={tool.href} href={tool.href} className="card">
            <h3>{tool.title}</h3>
            <p>{tool.text}</p>
            <span className="go">Open de generator →</span>
          </Link>
        ))}
      </div>
    </PageShell>
  );
}
