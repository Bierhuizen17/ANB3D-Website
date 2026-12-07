import type { Metadata } from "next";
import PageShell from "@/components/PageShell";

export const metadata: Metadata = {
  title: "Contact",
  description: "Vraag een offerte aan voor een custom 3D-print bij ANB3D.",
};

export default function Contact() {
  return (
    <PageShell>
      <div className="pagehead">
        <h1>Vraag een offerte aan!</h1>
        <p>Stuur je STL-bestand of idee door en ik laat je snel weten wat de mogelijkheden zijn.</p>
      </div>
      <a className="contact-row" href="https://www.facebook.com/ANB3DPrinting" rel="noopener noreferrer" aria-label="Open ANB3D op Facebook">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.3v7A10 10 0 0 0 22 12z" />
        </svg>
        ANB3DPrinting
      </a>
      <a className="contact-row" href="mailto:ANB3DPrinting@hotmail.com">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm9 7L4 7.5V8l8 5 8-5v-.5z" />
        </svg>
        ANB3DPrinting@hotmail.com
      </a>
    </PageShell>
  );
}
