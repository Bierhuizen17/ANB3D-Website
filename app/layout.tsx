import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteNav from "@/components/SiteNav";
import { asset } from "@/lib/site";

export const metadata: Metadata = {
  title: { default: "ANB3D – 3D Print Service", template: "%s | ANB3D" },
  description:
    "ANB3D, 3D print service van Aeron Bierhuizen. Custom prints, cadeaus en functionele onderdelen, plus de gratis 3D Ontwerp Studio met STL-generators.",
  icons: { icon: asset("/anb3d-emblem.png") },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090909",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Exo+2:ital,wght@0,600;0,800;1,700&family=Barlow:wght@400;500;600&display=swap"
        />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Ga naar hoofdinhoud</a>
        <SiteNav />
        <div id="main-content" tabIndex={-1}>{children}</div>
      </body>
    </html>
  );
}
