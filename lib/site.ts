export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const asset = (path: string) => `${BASE}${path}`;

export interface NavItem { href: string; label: string }

// UITBREIDEN: voeg hier een nieuwe pagina of tool toe. Maak daarna een map app/<naam>/page.tsx.
export const NAV: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/diensten/", label: "Diensten" },
  { href: "/materialen/", label: "Materialen" },
  { href: "/contact/", label: "Contact" },
];

export const TOOLS = [
  {
    href: "/keychain/",
    title: "3D-tekststudio",
    text: "Maak sleutelhangers, naamplaatjes en labels met vormen, patronen en stijlen; bewaar of exporteer je ontwerp.",
  },
  {
    href: "/vaas/",
    title: "Vaas Generator",
    text: "Ontwerp een 3D-printbare vaas met profielen, patronen en tekst; bewaar of exporteer je project.",
  },
  {
    href: "/lithofaan/",
    title: "Lithofaan Generator",
    text: "Zet foto’s om in een lithofaan met verschillende vormen en beeldstijlen; bewaar je modelinstellingen.",
  },
  {
    href: "/doos/",
    title: "Doos- en behuizingsgenerator",
    text: "Ontwerp een maatwerk doos met vakverdeling en deksel; bewaar of exporteer je configuratie.",
  },
  {
    href: "/kabelclip/",
    title: "Kabelclip-generator",
    text: "Maak een kabelclip met instelbare kabelmaat en opening; bewaar of exporteer je configuratie.",
  },
  {
    href: "/plantenpot/",
    title: "Plantenpot-generator",
    text: "Stel een geribbelde of gladde plantenpot samen; bewaar of exporteer je ontwerp.",
  },
  {
    href: "/telefoonstandaard/",
    title: "Telefoonstandaard-generator",
    text: "Ontwerp een telefoonstandaard met ribben en oplaadopties; bewaar of exporteer je configuratie.",
  },
];
