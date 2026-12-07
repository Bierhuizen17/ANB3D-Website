"use client";

import { useEffect, useRef, useState } from "react";
import { isRecord } from "@/lib/designValidation";
import "./DesignLibrary.css";

interface SavedDesign<T> {
  id: string;
  name: string;
  savedAt: number;
  data: T;
}

interface DesignFile<T> {
  format: "anb3d-design";
  version: 1;
  tool: string;
  name: string;
  data: T;
}

interface DesignLibraryProps<T extends object> {
  tool: string;
  data: T;
  validate: (value: unknown) => value is T;
  onLoad: (data: T) => void;
  note?: string;
}

const MAX_DESIGNS = 50;

function isSavedDesign<T>(
  value: unknown,
  validate: (candidate: unknown) => candidate is T,
): value is SavedDesign<T> {
  return isRecord(value)
    && typeof value.id === "string"
    && value.id.length > 0
    && typeof value.name === "string"
    && value.name.length > 0
    && typeof value.savedAt === "number"
    && Number.isFinite(value.savedAt)
    && validate(value.data);
}

function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export default function DesignLibrary<T extends object>({
  tool,
  data,
  validate,
  onLoad,
  note = "Ontwerpen worden alleen in deze browser opgeslagen.",
}: DesignLibraryProps<T>) {
  const [designs, setDesigns] = useState<SavedDesign<T>[]>([]);
  const [name, setName] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const validateRef = useRef(validate);
  validateRef.current = validate;
  const storageKey = `anb3d-design-library:${tool}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed) || parsed.length > MAX_DESIGNS || !parsed.every((item) => isSavedDesign(item, validateRef.current))) {
          throw new Error("De opgeslagen ontwerpbibliotheek bevat ongeldige gegevens.");
        }
        setDesigns(parsed);
      }
    } catch (reason) {
      console.error("Ontwerpbibliotheek kon niet worden geladen.", reason);
      setError(reason instanceof Error ? reason.message : "Ontwerpbibliotheek kon niet worden geladen.");
    } finally {
      setReady(true);
    }
  }, [storageKey]);

  const persist = (next: SavedDesign<T>[]) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setDesigns(next);
      setError("");
      setStatus("");
      return true;
    } catch (reason) {
      console.error("Ontwerp kon niet in de browser worden opgeslagen.", reason);
      setError("Opslaan is niet gelukt. Controleer de beschikbare browseropslag.");
      return false;
    }
  };

  const saveCurrent = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Geef het ontwerp eerst een naam.");
      return;
    }
    if (!validate(data)) {
      setError("De huidige instellingen zijn ongeldig en kunnen niet worden opgeslagen.");
      return;
    }
    if (designs.length >= MAX_DESIGNS) {
      setError(`Je kunt maximaal ${MAX_DESIGNS} ontwerpen per generator bewaren.`);
      return;
    }

    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const entry = { id, name: cleanName.slice(0, 60), savedAt: Date.now(), data: copy(data) };
    if (persist([...designs, entry])) {
      setSelectedId(id);
      setStatus(`‘${entry.name}’ opgeslagen.`);
    }
  };

  const loadSelected = () => {
    const design = designs.find((item) => item.id === selectedId);
    if (!design || !validate(design.data)) {
      setError("Selecteer een geldig ontwerp om te laden.");
      return;
    }
    onLoad(copy(design.data));
    setError("");
    setStatus(`‘${design.name}’ geladen.`);
  };

  const deleteSelected = () => {
    const design = designs.find((item) => item.id === selectedId);
    if (!design) return;
    const next = designs.filter((item) => item.id !== selectedId);
    if (persist(next)) {
      setSelectedId("");
      setStatus(`‘${design.name}’ verwijderd.`);
    }
  };

  const exportCurrent = () => {
    if (!validate(data)) {
      setError("De huidige instellingen zijn ongeldig en kunnen niet worden geëxporteerd.");
      return;
    }
    const project: DesignFile<T> = {
      format: "anb3d-design",
      version: 1,
      tool,
      name: name.trim().slice(0, 60) || "ANB3D ontwerp",
      data: copy(data),
    };
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const fileName = project.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "") || "anb3d-ontwerp";
    anchor.href = url;
    anchor.download = `${fileName}.anb3d.json`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setError("");
    setStatus("Projectbestand geëxporteerd.");
  };

  const importFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("Het projectbestand is groter dan 1 MB.");
      const parsed: unknown = JSON.parse(await file.text());
      if (
        !isRecord(parsed)
        || parsed.format !== "anb3d-design"
        || parsed.version !== 1
        || parsed.tool !== tool
        || typeof parsed.name !== "string"
        || !validate(parsed.data)
      ) {
        throw new Error("Dit projectbestand is ongeldig of hoort bij een andere generator.");
      }
      if (designs.length >= MAX_DESIGNS) throw new Error(`Je kunt maximaal ${MAX_DESIGNS} ontwerpen per generator bewaren.`);

      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const entry = {
        id,
        name: parsed.name.trim().slice(0, 60) || "Geïmporteerd ontwerp",
        savedAt: Date.now(),
        data: copy(parsed.data),
      };
      if (persist([...designs, entry])) {
        setSelectedId(id);
        setStatus(`‘${entry.name}’ geïmporteerd.`);
      }
    } catch (reason) {
      console.error("Projectbestand kon niet worden geïmporteerd.", reason);
      setError(reason instanceof Error ? reason.message : "Projectbestand kon niet worden geïmporteerd.");
    } finally {
      input.value = "";
    }
  };

  return (
    <section className="design-library" aria-label="Ontwerpbibliotheek">
      <h2>Mijn ontwerpen</h2>
      <p>{note}</p>
      <div className="design-library-save">
        <input
          aria-label="Naam van ontwerp"
          maxLength={60}
          placeholder="Geef je ontwerp een naam"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button type="button" onClick={saveCurrent} disabled={!ready}>Bewaar</button>
      </div>
      <label className="design-library-select">
        Opgeslagen ontwerpen
        <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={!ready || designs.length === 0}>
          <option value="">Selecteer een ontwerp…</option>
          {designs.map((design) => <option key={design.id} value={design.id}>{design.name}</option>)}
        </select>
      </label>
      <div className="design-library-actions">
        <button type="button" onClick={loadSelected} disabled={!selectedId}>Laden</button>
        <button type="button" onClick={deleteSelected} disabled={!selectedId}>Verwijderen</button>
        <button type="button" onClick={exportCurrent}>Project exporteren</button>
        <button type="button" onClick={() => fileRef.current?.click()}>Project importeren</button>
      </div>
      <input ref={fileRef} type="file" accept=".json,.anb3d.json,application/json" hidden onChange={importFile} />
      {error && <p className="design-library-message error" role="alert">{error}</p>}
      {status && <p className="design-library-message" role="status">{status}</p>}
    </section>
  );
}
