"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { NAV, TOOLS } from "@/lib/site";

const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);

export default function SiteNav() {
  const path = clean(usePathname() || "/");
  const studioActive = path === "/studio" || TOOLS.some((tool) => clean(tool.href) === path);
  const studioMenu = useRef<HTMLDetailsElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (studioMenu.current) studioMenu.current.open = false;
    setMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <nav className="sitenav" aria-label="Hoofdmenu">
      <div className="nav-in">
        <Link className="brand" href="/">ANB<b>3D</b></Link>
        <button
          className="nav-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label={menuOpen ? "Navigatie sluiten" : "Navigatie openen"}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
        <div className="links" id="primary-navigation" data-open={menuOpen}>
          {NAV.slice(0, 3).map((n) => (
            <Link key={n.href} href={n.href} aria-current={clean(n.href) === path ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
          <details
            ref={studioMenu}
            className="studio-menu"
            onMouseEnter={() => {
              if (studioMenu.current) studioMenu.current.open = true;
            }}
            onMouseLeave={() => {
              if (studioMenu.current) studioMenu.current.open = false;
            }}
          >
            <summary aria-current={studioActive ? "page" : undefined}>3D Ontwerp Studio</summary>
            <div className="studio-dropdown">
              <Link href="/studio/" aria-current={path === "/studio" ? "page" : undefined}>Alle generators</Link>
              {TOOLS.map((tool) => (
                <Link key={tool.href} href={tool.href} aria-current={clean(tool.href) === path ? "page" : undefined}>
                  {tool.title}
                </Link>
              ))}
            </div>
          </details>
          {NAV.slice(3).map((n) => (
            <Link key={n.href} href={n.href} aria-current={clean(n.href) === path ? "page" : undefined}>
              {n.label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
