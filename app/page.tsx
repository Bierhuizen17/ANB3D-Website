import Link from "next/link";
import PageShell from "@/components/PageShell";
import { TOOLS, asset } from "@/lib/site";

export default function Home() {
  return (
    <PageShell>
      <div className="home-page">
        <div className="home-geometry" aria-hidden="true">
          <svg className="home-geo home-geo-cube" viewBox="0 0 100 100">
            <path d="M50 8 88 29 50 50 12 29 50 8ZM12 29v42l38 21 38-21V29M50 50v42M12 29l38 21 38-21" />
          </svg>
          <svg className="home-geo home-geo-hex" viewBox="0 0 100 100">
            <path d="M50 8 86 29v42L50 92 14 71V29L50 8ZM50 25 71 37v26L50 75 29 63V37l21-12Z" />
          </svg>
          <svg className="home-geo home-geo-orbit" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="36" />
            <path d="m50 14 31 54H19L50 14ZM24 26l52 48" />
            <circle cx="50" cy="50" r="8" />
          </svg>
          <svg className="home-geo home-geo-cube home-geo-cube-2" viewBox="0 0 100 100">
            <path d="M50 8 88 29 50 50 12 29 50 8ZM12 29v42l38 21 38-21V29M50 50v42M12 29l38 21 38-21" />
          </svg>
          <svg className="home-geo home-geo-hex home-geo-hex-2" viewBox="0 0 100 100">
            <path d="M50 8 86 29v42L50 92 14 71V29L50 8ZM50 25 71 37v26L50 75 29 63V37l21-12Z" />
          </svg>
          <svg className="home-geo home-geo-orbit home-geo-orbit-2" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="36" />
            <path d="m50 14 31 54H19L50 14ZM24 26l52 48" />
            <circle cx="50" cy="50" r="8" />
          </svg>
          <svg className="home-geo home-geo-prism" viewBox="0 0 100 100">
            <path d="m50 10 40 72H10L50 10ZM50 10v72M30 46h40" />
          </svg>
          <svg className="home-geo home-geo-ring" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="38" />
            <circle cx="50" cy="50" r="23" />
            <path d="M50 12v15M88 50H73M50 88V73M12 50h15" />
          </svg>
          <svg className="home-geo home-geo-hex home-geo-hex-hero" viewBox="0 0 100 100">
            <path d="M50 8 86 29v42L50 92 14 71V29L50 8ZM50 25 71 37v26L50 75 29 63V37l21-12Z" />
          </svg>
          <svg className="home-geo home-geo-orbit home-geo-orbit-hero" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="36" />
            <path d="m50 14 31 54H19L50 14ZM24 26l52 48" />
            <circle cx="50" cy="50" r="8" />
          </svg>
        </div>
      <div className="hero">
        <div>
          <h1 className="sr-only">ANB3D 3D printservice van Aeron Bierhuizen</h1>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="hero-logo" src={asset("/anb3d-logo.png")} width={900} height={739}
            alt="ANB3D – Aeron Bierhuizen, 3D Print Service" decoding="async" fetchPriority="high"
          />
          <div className="slogan">Jouw idee,<span>onze creatie!</span></div>
        </div>
        <svg className="cube" viewBox="0 0 200 200" aria-hidden="true">
          <defs>
            <linearGradient id="cube-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#dda06d" />
              <stop offset="1" stopColor="#7d3d24" />
            </linearGradient>
          </defs>
          <g stroke="#05080f" strokeWidth="2">
            <path d="M100 30 170 65 100 100 30 65Z" fill="#edb17f" />
            <path d="M30 65 100 100V180L30 145Z" fill="url(#cube-grad)" />
            <path d="M170 65 100 100V180L170 145Z" fill="#94502f" />
          </g>
          <g stroke="#ffffff22"><path d="M30 90 100 125M30 115 100 150M170 90 100 125M170 115 100 150" /></g>
        </svg>
      </div>

      <div className="band">
        <div>
          <h2>3D PRINTS <em>OP MAAT</em></h2>
          <p>
            Ben je op zoek naar een uniek product, een handig onderdeel of een persoonlijk cadeau? Ik print jouw
            3D-model in hoge kwaliteit, precies zoals jij het wilt!
          </p>
          <Link className="cta" href="/contact/">Vraag een offerte aan!</Link>
        </div>
        <div className="usp">
          <div>
            <svg viewBox="0 0 48 48"><path d="M24 5 41 14v20L24 43 7 34V14zM7 14l17 9 17-9M24 23v20" /></svg>
            <h3>Jouw eigen STL-bestand</h3><p>Stuur je bestand in en ik regel de rest.</p>
          </div>
          <div>
            <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="18" /><circle cx="24" cy="24" r="10" /><circle cx="24" cy="24" r="2" /></svg>
            <h3>Hoge kwaliteit</h3><p>Strakke afwerking en sterke prints.</p>
          </div>
          <div>
            <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="7" /><path d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5" /></svg>
            <h3>Diverse materialen</h3><p>PLA en PETG, ander materiaal op aanvraag.</p>
          </div>
          <div>
            <svg viewBox="0 0 48 48"><path d="M24 4 8 10v14c0 10 7 17 16 20 9-3 16-10 16-20V10z" /></svg>
            <h3>Betrouwbare service</h3><p>Duidelijke communicatie en snelle levering.</p>
          </div>
        </div>
      </div>

      <h2 className="section-title">Ontwerp zelf je 3D-print</h2>
      <p className="section-sub">Gratis tools van ANB3D: ontwerp in de browser en download direct een STL voor je slicer.</p>
      <div className="grid">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="card">
            <h3>{t.title}</h3>
            <p>{t.text}</p>
            <span className="go">Open de tool →</span>
          </Link>
        ))}
      </div>
      <section className="faq" aria-labelledby="faq-title">
        <h2 className="section-title" id="faq-title">Veelgestelde vragen</h2>
        <p className="section-sub">Praktische antwoorden over een 3D-print laten maken.</p>
        <div className="faq-list">
          <details className="faq-item">
            <summary>Kan ik mijn eigen 3D-model aanleveren?</summary>
            <p>Ja. Stuur je STL-bestand mee met je aanvraag. Heb je nog geen bestand, beschrijf dan je idee.</p>
          </details>
          <details className="faq-item">
            <summary>Welke materialen zijn beschikbaar?</summary>
            <p>PLA en PETG zijn beschikbaar. Andere materialen zijn op aanvraag mogelijk.</p>
          </details>
          <details className="faq-item">
            <summary>Kan ik zelf een ontwerp maken?</summary>
            <p>Gebruik de gratis ontwerptools op deze website en download je ontwerp direct als STL.</p>
          </details>
          <details className="faq-item">
            <summary>Hoe vraag ik een offerte aan?</summary>
            <p>Stuur je STL-bestand of een beschrijving van je idee via de contactpagina. Vermeld waar je het model voor wilt gebruiken.</p>
          </details>
        </div>
        <Link className="faq-contact" href="/contact/">Nog een vraag? Neem contact op →</Link>
      </section>
      </div>
    </PageShell>
  );
}
