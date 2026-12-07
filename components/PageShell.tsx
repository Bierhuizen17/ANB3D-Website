import type { ReactNode } from "react";

export default function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <main className="site" id="page-main">{children}</main>
      <footer className="sitefoot">CUSTOM / FUNCTIONEEL / UNIEK</footer>
    </>
  );
}
