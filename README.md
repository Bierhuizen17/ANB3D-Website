# ANB3D website

Website van **ANB3D – 3D Print Service (Aeron Bierhuizen)**, volledig in Next.js 14 (App Router) + React 18 + TypeScript.

| Route | Inhoud |
|---|---|
| `/` | Welkomstpagina (hoofdsite) met links naar de tools |
| `/diensten/`, `/materialen/`, `/contact/` | Pagina's van de hoofdsite |
| `/keychain/` | 3D-tekststudio (Keychain Creator, STL-export) |
| `/vaas/` | Vaas Generator (STL-export) |
| `/lithofaan/` | Lithofaan Generator (foto naar STL, ook kleurenfoto-export) |

## Lokaal draaien
```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # statische export naar out/
npm run typecheck
```

## Online zetten
Push naar GitHub (`main`) en kies bij Settings → Pages → Source: **GitHub Actions**; `.github/workflows/deploy.yml` doet de rest.
Staat de site op een project-URL (`gebruiker.github.io/repo`), bouw dan met `NEXT_PUBLIC_BASE_PATH=/repo`.

## Een nieuwe pagina of tool toevoegen
1. Maak `app/<naam>/page.tsx`.
2. Voeg de link toe aan `NAV` (en eventueel `TOOLS`) in `lib/site.ts`.

## Structuur
- `components/KeychainCreator.tsx` + `lib/keychain/engine.ts`: UI en geometrie van de sleutelhanger-tool
- `components/VaseGenerator.tsx` + `lib/vase.ts`, `masks.ts`, `stl.ts`: vaas-tool
- `components/LithophaneGenerator.tsx` + `LithoViewer.tsx` + `lib/litho.ts`: lithofaan-tool
- Alle tools gebruiken three.js 0.160 en hun CSS staat onder `.kc`, `.vaas` en `.litho`, zodat ze elkaar niet raken.
