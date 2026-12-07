"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  KEYCHAIN_DEFAULTS, KEYCHAIN_FONTS, buildKeychain, disposeGroup, fontSpec, keychainStl,
  type KeychainResult, type KeychainSettings,
} from "@/lib/keychain/engine";
import { hasSettingsShape, isHexColor, isRecord } from "@/lib/designValidation";
import { loadBrandWatermark } from "@/lib/brandMark";
import { createPreviewDimensions, disposePreviewDimensions } from "@/lib/previewDimensions";
import { useSessionDraft } from "@/lib/sessionDraft";
import type { Mask } from "@/lib/vase";
import { blobFromBytes, downloadBlob } from "@/lib/stl";
import DesignLibrary from "./DesignLibrary";
import ToolBrand from "./ToolBrand";
import "./KeychainCreator.css";

type NumKey = { [K in keyof KeychainSettings]: KeychainSettings[K] extends number ? K : never }[keyof KeychainSettings];
type StrKey = { [K in keyof KeychainSettings]: KeychainSettings[K] extends string ? K : never }[keyof KeychainSettings];

const DESIGN_STYLES: {
  label: string;
  mode: 1 | 2;
  settings: Partial<KeychainSettings>;
}[] = [
  { label: "Modern label", mode: 2, settings: { shape: "round", rim: "round", le: "round", pat: "none", c1: "#b75a32", c2: "#dda06d" } },
  { label: "Retro badge", mode: 1, settings: { shape: "ellipse", rim: "beads", le: "chamfer", pat: "dots", c1: "#d14f27", c2: "#f1c47b", c3: "#533024", pgr: 115 } },
  { label: "Tech hexagon", mode: 2, settings: { shape: "hex", rim: "dbl", le: "chamfer", pat: "grid", c1: "#dda06d", c2: "#302a23", c3: "#94502f", pgr: 90 } },
  { label: "Speelse ster", mode: 1, settings: { shape: "star", rim: "rim", le: "round", pat: "tiger", c1: "#ff5d8f", c2: "#ffda79", c3: "#542444", pgr: 125 } },
  { label: "Naamlabel", mode: 2, settings: { shape: "label", rim: "chamfer", le: "round", pat: "diag", c1: "#2b6b48", c2: "#dce9ce", c3: "#97c9a1", pgr: 85 } },
];

interface KeychainProject {
  settings: KeychainSettings;
  mode: 1 | 2;
  qualityVersion?: number;
}
const KEYCHAIN_QUALITY_VERSION = 2;
const DEFAULT_KEYCHAIN_PROJECT: KeychainProject = { settings: KEYCHAIN_DEFAULTS, mode: 2, qualityVersion: KEYCHAIN_QUALITY_VERSION };

const KEYCHAIN_RANGES: Partial<Record<keyof KeychainSettings, readonly [number, number]>> = {
  tsz: [40, 160], dep: [1, 10], res: [60, 1000], smo: [1, 5], rnd: [0, 3],
  rbw: [0.1, 1.2], rbh: [0.2, 1.2], psz: [70, 220], pgr: [50, 200],
  pth: [0.1, 1.2], pdt: [60, 1400], pt: [0.3, 3], mm: [10, 300],
};
const PREVIEW_RESOLUTION = 1000;
const PREVIEW_PATTERN_DETAIL = 800;

function isKeychainProject(value: unknown): value is KeychainProject {
  if (!isRecord(value) || !hasSettingsShape(value.settings, KEYCHAIN_DEFAULTS, KEYCHAIN_RANGES)) return false;
  const settings = value.settings;
  return (value.mode === 1 || value.mode === 2)
    && (value.qualityVersion === undefined || value.qualityVersion === KEYCHAIN_QUALITY_VERSION)
    && KEYCHAIN_FONTS.some((font) => font.value === settings.font)
    && ["round", "rect", "ellipse", "circle", "hex", "star", "heart", "label", "contour", "none"].includes(settings.shape)
    && ["none", "chamfer", "round", "rim", "dbl", "beads"].includes(settings.rim)
    && ["none", "chamfer", "round"].includes(settings.le)
    && ["none", "leopard", "tiger", "zebra", "cow", "dots", "diag", "grid"].includes(settings.pat)
    && ["none", "top", "left", "holetop", "holeleft"].includes(settings.eye)
    && isHexColor(settings.c1)
    && isHexColor(settings.c2)
    && isHexColor(settings.c3);
}

interface View {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  pivot: THREE.Group;
  invalidate: () => void;
  group: THREE.Group | null;
  grid: THREE.GridHelper | null;
  dimensions: THREE.Group | null;
}

export default function KeychainCreator() {
  const {
    value: project,
    setValue: setProject,
    ready: draftReady,
    message: draftMessage,
    error: draftError,
  } = useSessionDraft("keychain", DEFAULT_KEYCHAIN_PROJECT, isKeychainProject);
  const s = project.settings;
  const mode = project.mode;
  const setS = (update: React.SetStateAction<KeychainSettings>) => setProject((previous) => ({
    ...previous,
    settings: typeof update === "function" ? update(previous.settings) : update,
  }));
  const setMode = (update: React.SetStateAction<1 | 2>) => setProject((previous) => ({
    ...previous,
    mode: typeof update === "function" ? update(previous.mode) : update,
  }));

  useEffect(() => {
    if (!draftReady || project.qualityVersion === KEYCHAIN_QUALITY_VERSION) return;
    setProject((previous) => ({
      ...previous,
      settings: {
        ...previous.settings,
        res: Math.max(previous.settings.res, KEYCHAIN_DEFAULTS.res),
        pdt: Math.max(previous.settings.pdt, KEYCHAIN_DEFAULTS.pdt),
      },
      qualityVersion: KEYCHAIN_QUALITY_VERSION,
    }));
    setQualityNotice("Detailniveau verhoogd voor gladdere, beter printbare letterranden.");
  }, [draftReady, project.qualityVersion]);
  const [spin, setSpin] = useState(false);
  const [info, setInfo] = useState("");
  const [labels, setLabels] = useState({ pth: 0, rbw: 0, rbh: 0 });
  const [fontTick, setFontTick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [watermark, setWatermark] = useState<Mask | null>(null);
  const [watermarkError, setWatermarkError] = useState("");
  const [modelError, setModelError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [qualityNotice, setQualityNotice] = useState("");

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef<View | null>(null);
  const result = useRef<KeychainResult | null>(null);
  const cam = useRef({ rx: -0.35, ry: 0.35, dist: 22 });
  const spinRef = useRef(false);
  const invalidateRef = useRef<() => void>(() => {});
  spinRef.current = spin;

  useEffect(() => {
    let cancelled = false;
    loadBrandWatermark()
      .then((mask) => { if (!cancelled) setWatermark(mask); })
      .catch((error) => {
        console.error("ANB3D-watermerk kon niet worden geladen.", error);
        if (!cancelled) setWatermarkError("Het ANB3D-watermerk kon niet worden geladen.");
      });
    return () => { cancelled = true; };
  }, []);

  const num = (k: NumKey) => (e: React.ChangeEvent<HTMLInputElement>) => setS((p) => ({ ...p, [k]: +e.target.value }));
  const str = (k: StrKey) => (e: React.ChangeEvent<HTMLSelectElement | HTMLTextAreaElement | HTMLInputElement>) =>
    setS((p) => ({ ...p, [k]: e.target.value }));

  // ---- three.js opzetten
  useEffect(() => {
    const canvas = canvasRef.current!;
    // Zelfde uiterlijk als de oorspronkelijke versie (three r128): geen kleurconversie, lineaire uitvoer.
    const prevCM = THREE.ColorManagement.enabled;
    THREE.ColorManagement.enabled = false;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x887766, 0.75 * Math.PI));
    const sun = new THREE.DirectionalLight(0xffffff, 0.9 * Math.PI);
    sun.position.set(-6, 10, 12);
    scene.add(sun);
    const pivot = new THREE.Group();
    scene.add(pivot);
    let raf = 0;
    const render = () => {
      raf = 0;
      const c = cam.current;
      if (spinRef.current) c.ry += 0.006;
      pivot.rotation.set(c.rx, c.ry, 0);
      camera.position.set(0, 0, c.dist);
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      if (spinRef.current) invalidateRef.current();
    };
    const invalidate = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };
    invalidateRef.current = invalidate;
    const v: View = { renderer, scene, camera, pivot, invalidate, group: null, grid: null, dimensions: null };
    view.current = v;

    const resize = () => {
      const r = canvas.parentElement!.getBoundingClientRect();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(1, r.height);
      camera.updateProjectionMatrix();
      invalidate();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement!);
    resize();

    let drag: [number, number] | null = null;
    const down = (e: PointerEvent) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = "grabbing"; };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const c = cam.current;
      c.ry += (e.clientX - drag[0]) * 0.01;
      c.rx = Math.max(-1.5, Math.min(1.5, c.rx + (e.clientY - drag[1]) * 0.01));
      drag = [e.clientX, e.clientY];
      invalidate();
    };
    const up = () => { drag = null; canvas.style.cursor = "grab"; };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.current.dist = Math.max(6, Math.min(80, cam.current.dist * (1 + e.deltaY * 0.001)));
      invalidate();
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", wheel, { passive: false });

    // lettertypes zijn soms pas later klaar: dan nog een keer bouwen
    document.fonts?.ready.then(() => setFontTick((n) => n + 1));

    return () => {
      cancelAnimationFrame(raf);
      invalidateRef.current = () => {};
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("wheel", wheel);
      if (v.group) disposeGroup(v.group);
      if (v.grid) {
        pivot.remove(v.grid);
        v.grid.geometry.dispose();
        if (Array.isArray(v.grid.material)) v.grid.material.forEach((material) => material.dispose());
        else v.grid.material.dispose();
      }
      if (v.dimensions) {
        pivot.remove(v.dimensions);
        disposePreviewDimensions(v.dimensions);
      }
      renderer.dispose();
      view.current = null;
      result.current = null;
      THREE.ColorManagement.enabled = prevCM;
    };
  }, []);

  useEffect(() => {
    invalidateRef.current();
  }, [spin]);

  // ---- ontwerp opnieuw bouwen bij elke wijziging (met korte vertraging)
  useEffect(() => {
    let cancelled = false;
    if (!watermark) {
      setBusy(false);
      return;
    }
    setBusy(true);
    const t = setTimeout(async () => {
      try { await document.fonts.load(fontSpec(s), "Aa"); } catch { /* lettertype niet beschikbaar */ }
      if (cancelled || !view.current) return;
      const v = view.current;
      // buildKeychain is zwaar maar synchroon; kleuren moeten zonder kleurconversie worden aangemaakt
      THREE.ColorManagement.enabled = false;
      try {
        const previewSettings = {
          ...s,
          res: Math.min(s.res, PREVIEW_RESOLUTION),
          pdt: Math.min(s.pdt, PREVIEW_PATTERN_DETAIL),
        };
        const r = buildKeychain(previewSettings, mode, watermark);
        if (v.group) { v.pivot.remove(v.group); disposeGroup(v.group); }
        if (v.grid) {
          v.pivot.remove(v.grid);
          v.grid.geometry.dispose();
          if (Array.isArray(v.grid.material)) v.grid.material.forEach((material) => material.dispose());
          else v.grid.material.dispose();
        }
        if (v.dimensions) {
          v.pivot.remove(v.dimensions);
          disposePreviewDimensions(v.dimensions);
        }
        r.group.position.copy(r.center).negate();
        v.pivot.add(r.group);
        v.group = r.group;
        const floorY = -r.size.y / 2;
        v.grid = new THREE.GridHelper(30, 30, 0xdda06d, 0x302a23);
        v.grid.position.y = floorY;
        v.pivot.add(v.grid);
        v.dimensions = createPreviewDimensions(r.size, r.fac);
        v.dimensions.position.y = floorY;
        v.pivot.add(v.dimensions);
        v.invalidate();
        result.current = r;
        cam.current.dist = Math.max(r.size.x, r.size.y) * 1.9 + 4;
        const fastPreview = s.res > PREVIEW_RESOLUTION || s.pdt > PREVIEW_PATTERN_DETAIL;
        setInfo(`Afmeting: ${(r.size.x * r.fac).toFixed(0)} × ${(r.size.y * r.fac).toFixed(0)} × ${(r.size.z * r.fac).toFixed(1)} mm${fastPreview ? " · snelle preview" : ""}`);
        setLabels({ pth: r.mmPatternThickness, rbw: r.mmRimWidth, rbh: r.mmRimHeight });
        setModelError("");
      } catch (error) {
        console.error("Het 3D-model kon niet worden opgebouwd.", error);
        setModelError("Het model kon niet worden opgebouwd. Controleer de instellingen en probeer opnieuw.");
      } finally {
        setBusy(false);
      }
    }, s.res > 400 ? 250 : 30);
    return () => { cancelled = true; clearTimeout(t); };
  }, [s, mode, fontTick, watermark]);

  const download = async () => {
    const r = result.current;
    if (!r || busy) return;
    if (!watermark) {
      setWatermarkError("Het ANB3D-watermerk is nog niet beschikbaar.");
      return;
    }
    setBusy(true);
    setDownloadError("");
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    try {
      const needsFullBuild = s.res > PREVIEW_RESOLUTION || s.pdt > PREVIEW_PATTERN_DETAIL;
      const exportResult = needsFullBuild ? buildKeychain(s, mode, watermark) : r;
      const name = (s.txt.trim().split("\n")[0] || "ontwerp").replace(/[^\w-]+/g, "-").slice(0, 30) || "ontwerp";
      downloadBlob(blobFromBytes(keychainStl(exportResult), "model/stl"), `${name}.stl`);
    } catch (error) {
      console.error("Het STL-bestand kon niet worden gemaakt.", error);
      setDownloadError("Het STL-bestand kon niet worden gemaakt. Controleer de instellingen en probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  const fonts = useMemo(
    () => KEYCHAIN_FONTS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>),
    [],
  );

  return (
    <div className="kc toolpage">
      <div className="kc-stage">
        <canvas ref={canvasRef} aria-label="3D-voorbeeld: sleep om te draaien, scroll om te zoomen" />
        <div className="kc-info">{busy ? "Bezig met bouwen…" : info}</div>
      </div>
      <aside className="kc-panel">
        <ToolBrand title="3D-tekststudio" />
        <DesignLibrary
          tool="keychain"
          data={{ settings: s, mode }}
          validate={isKeychainProject}
          onLoad={(project) => {
            setProject(project);
          }}
          note="Tekst, kleuren en vorm worden bewaard; het ANB3D-watermerk blijft automatisch."
        />
        {draftReady && (
          <p className="session-draft-status" role={draftError ? "alert" : "status"}>
            {draftMessage}
          </p>
        )}

        <label>Ontwerpstijl toepassen
          <select
            value=""
            onChange={(e) => {
              const style = DESIGN_STYLES[Number(e.target.value)];
              if (!style) return;
              setS((previous) => ({ ...previous, ...style.settings }));
              setMode(style.mode);
            }}
          >
            <option value="">Kies een basisstijl…</option>
            {DESIGN_STYLES.map((style, index) => <option key={style.label} value={index}>{style.label}</option>)}
          </select>
        </label>

        <label>Tekst (meerdere regels kan)
          <textarea rows={2} value={s.txt} onChange={str("txt")} />
        </label>
        <label>Lettertype
          <select value={s.font} onChange={str("font")}>{fonts}</select>
        </label>
        <label className="row">
          <input type="checkbox" checked={s.bold} onChange={(e) => setS((p) => ({ ...p, bold: e.target.checked }))} /> Vetgedrukt
        </label>
        <label><span>Tekstgrootte <b>{s.tsz}%</b></span>
          <input type="range" min={40} max={160} step={5} value={s.tsz} onChange={num("tsz")} />
        </label>

        <div className="seg" role="group" aria-label="Stijl">
          <button aria-pressed={mode === 1} onClick={() => setMode(1)}>Blokjes</button>
          <button aria-pressed={mode === 2} onClick={() => setMode(2)}>Glad reliëf</button>
        </div>

        <label><span>Hoogte van de letters <b>{s.dep}</b></span>
          <input type="range" min={1} max={10} step={0.5} value={s.dep} onChange={num("dep")} />
        </label>
        <label><span>Detailniveau <b>{s.res}{s.res > 700 ? " (kan traag zijn)" : ""}</b></span>
          <input type="range" min={60} max={1000} step={20} value={s.res} onChange={num("res")} />
        </label>
        {qualityNotice && <p className="kc-foot" role="status">{qualityNotice}</p>}
        <label><span>Gladheid <b>{s.smo}</b></span>
          <input type="range" min={1} max={5} step={1} value={s.smo} onChange={num("smo")} />
        </label>
        <label><span>Ronding randen en letters <b>{s.rnd}</b></span>
          <input type="range" min={0} max={3} step={1} value={s.rnd} onChange={num("rnd")} />
        </label>

        <div className="two">
          <label>Kleur letters<input type="color" value={s.c1} onChange={str("c1")} /></label>
          <label>Kleur plaat<input type="color" value={s.c2} onChange={str("c2")} /></label>
        </div>

        <label>Vorm van de plaat
          <select value={s.shape} onChange={str("shape")}>
            <option value="round">Afgeronde rechthoek</option>
            <option value="rect">Rechthoek</option>
            <option value="ellipse">Ovaal</option>
            <option value="circle">Cirkel</option>
            <option value="hex">Zeshoek</option>
            <option value="star">Ster</option>
            <option value="heart">Hart</option>
            <option value="label">Label met punt</option>
            <option value="contour">Contour (volgt de tekst)</option>
            <option value="none">Geen plaat</option>
          </select>
        </label>
        <label><span>Plaatgrootte <b>{s.psz}%</b></span>
          <input type="range" min={70} max={220} step={5} value={s.psz} onChange={num("psz")} />
        </label>
        <label>Randafwerking
          <select value={s.rim} onChange={str("rim")}>
            <option value="none">Geen</option>
            <option value="chamfer">Afgeschuind</option>
            <option value="round">Afgerond</option>
            <option value="rim">Opstaande rand</option>
            <option value="dbl">Dubbele rand</option>
            <option value="beads">Parelrand</option>
          </select>
        </label>
        <div className="two">
          <label><span>Randbreedte <b>{labels.rbw.toFixed(1)} mm</b></span>
            <input type="range" min={0.1} max={1.2} step={0.05} value={s.rbw} onChange={num("rbw")} />
          </label>
          <label><span>Randhoogte <b>{labels.rbh.toFixed(1)} mm</b></span>
            <input type="range" min={0.2} max={1.2} step={0.05} value={s.rbh} onChange={num("rbh")} />
          </label>
        </div>
        <label>Letterrand
          <select value={s.le} onChange={str("le")}>
            <option value="none">Recht</option>
            <option value="chamfer">Afgeschuind</option>
            <option value="round">Afgerond</option>
          </select>
        </label>

        <label>Patroonlaag
          <select value={s.pat} onChange={str("pat")}>
            <option value="none">Geen</option>
            <option value="leopard">Panterprint</option>
            <option value="tiger">Tijgerstrepen</option>
            <option value="zebra">Zebra</option>
            <option value="cow">Koeienvlekken</option>
            <option value="dots">Stippen</option>
            <option value="diag">Diagonale strepen</option>
            <option value="grid">Ruitjes</option>
          </select>
        </label>
        <div className="two">
          <label>Kleur patroon<input type="color" value={s.c3} onChange={str("c3")} /></label>
          <label><span>Grootte <b>{s.pgr}%</b></span>
            <input type="range" min={50} max={200} step={10} value={s.pgr} onChange={num("pgr")} />
          </label>
        </div>
        <label><span>Patroondikte <b>{labels.pth.toFixed(1)} mm</b></span>
          <input type="range" min={0.1} max={1.2} step={0.05} value={s.pth} onChange={num("pth")} />
        </label>
        <label className="row">
          <input type="checkbox" checked={s.pau} onChange={(e) => setS((p) => ({ ...p, pau: e.target.checked }))} /> Patroondetail gelijk aan de letters
        </label>
        <label><span>Patroondetail <b>{s.pdt}</b></span>
          <input type="range" min={60} max={1400} step={20} value={s.pdt} disabled={s.pau} onChange={num("pdt")} />
        </label>

        <div className="two">
          <label>Ophangoog
            <select value={s.eye} onChange={str("eye")}>
              <option value="none">Geen</option>
              <option value="top">Ring boven</option>
              <option value="left">Ring links</option>
              <option value="holetop">Alleen gat boven</option>
              <option value="holeleft">Alleen gat links</option>
            </select>
          </label>
          <label>Plaatdikte
            <input type="number" min={0.3} max={3} step={0.1} defaultValue={KEYCHAIN_DEFAULTS.pt}
              onChange={(e) => setS((p) => ({ ...p, pt: parseFloat(e.target.value) || 0 }))} />
          </label>
        </div>
        <label>Breedte van het ontwerp in mm
          <input type="number" min={10} max={300} defaultValue={KEYCHAIN_DEFAULTS.mm}
            onChange={(e) => setS((p) => ({ ...p, mm: parseFloat(e.target.value) || 0 }))} />
        </label>

        <button className="go ghost" onClick={() => { cam.current.ry += Math.PI; }}>Bekijk de onderkant (stempel)</button>
        <button className="go" onClick={download} disabled={busy || !result.current}>{busy ? "Model verwerken…" : "Download .stl"}</button>
        <label className="row">
          <input type="checkbox" checked={spin} onChange={(e) => setSpin(e.target.checked)} /> Laat het ontwerp langzaam draaien
        </label>
        <div className="kc-foot" role="status">{watermarkError || modelError || (watermark ? "Elk model krijgt automatisch het ANB3D-watermerk op de onderkant" : "ANB3D-watermerk laden…")}</div>
        {(s.res > PREVIEW_RESOLUTION || s.pdt > PREVIEW_PATTERN_DETAIL) && <div className="kc-foot">Preview vereenvoudigd voor snelheid; de STL gebruikt de volledige detailinstelling.</div>}
        {downloadError && <div className="kc-foot kc-error" role="alert">{downloadError}</div>}
        <div className="kc-foot">Aeron Bierhuizen</div>
      </aside>
    </div>
  );
}
