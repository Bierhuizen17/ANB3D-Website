"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SetStateAction } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  DEFAULTS, FONTS, PRESETS, PRESET_RESET, SLIDERS, buildVase,
  type Params, type VaseMesh,
} from "@/lib/vase";
import { hasSettingsShape, isRecord } from "@/lib/designValidation";
import { useSessionDraft } from "@/lib/sessionDraft";
import { loadImage, makeDeps, type BottomCache } from "@/lib/masks";
import { createPreviewDimensions, disposePreviewDimensions } from "@/lib/previewDimensions";
import { downloadBlob, stlBlob } from "@/lib/stl";
import DesignLibrary from "./DesignLibrary";
import ToolBrand from "./ToolBrand";
import "./VaseGenerator.css";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const LOGO_KEY = "anb3d_logo";
const PREVIEW_SEGMENTS = 640;
const VASE_RANGES = Object.fromEntries(
  SLIDERS.map((slider) => [slider.k, [slider.min, slider.max]]),
) as Partial<Record<keyof Params, readonly [number, number]>>;

function isVaseParams(value: unknown): value is Params {
  if (!hasSettingsShape(value, DEFAULTS, VASE_RANGES) || !isRecord(value)) return false;
  return value.cs === 0 || [3, 4, 5, 6, 8].includes(value.cs as number)
    ? (value.tmode === 1 || value.tmode === -1)
      && ["ribben", "schroef", "ruiten", "noppen", "ringen"].includes(value.pat as string)
      && ["spiraal", "recht", "slinger", "zigzag"].includes(value.rp as string)
      && ["golf", "scherp", "blok"].includes(value.rs as string)
      && FONTS.some((font) => font.name === value.font && font.weight === value.weight)
      && (value.text as string).length <= 24
    : false;
}

interface VaseDraft {
  params: Params;
  preset: string;
  invert: boolean;
}

const DEFAULT_VASE_DRAFT: VaseDraft = { params: DEFAULTS, preset: "klassiek", invert: false };

function isVaseDraft(value: unknown): value is VaseDraft {
  return isRecord(value)
    && isVaseParams(value.params)
    && typeof value.preset === "string"
    && (value.preset === "custom" || Object.prototype.hasOwnProperty.call(PRESETS, value.preset))
    && typeof value.invert === "boolean";
}

interface Scene3D {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  invalidate: () => void;
  grid: THREE.GridHelper;
  material: THREE.MeshStandardMaterial;
  mesh: THREE.Mesh | null;
  dimensions: THREE.Group | null;
}

export default function VaseGenerator() {
  const {
    value: draft,
    setValue: setDraft,
    ready: draftReady,
    message: draftMessage,
    error: draftError,
  } = useSessionDraft("vase", DEFAULT_VASE_DRAFT, isVaseDraft);
  const { params: p, preset, invert } = draft;
  const setP = (update: SetStateAction<Params>) => setDraft((previous) => ({
    ...previous,
    params: typeof update === "function" ? update(previous.params) : update,
  }));
  const setPreset = (value: string) => setDraft((previous) => ({ ...previous, preset: value }));
  const setInvert = (update: SetStateAction<boolean>) => setDraft((previous) => ({
    ...previous,
    invert: typeof update === "function" ? update(previous.invert) : update,
  }));
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [customLogo, setCustomLogo] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [tris, setTris] = useState(0);
  const [fontTick, setFontTick] = useState(0);
  const [msg, setMsg] = useState("");

  const mountRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const three = useRef<Scene3D | null>(null);
  const data = useRef<VaseMesh | null>(null);
  const cache = useRef<BottomCache | null>(null);

  const set = <K extends keyof Params>(k: K, v: Params[K]) => setP((prev) => ({ ...prev, [k]: v }));

  // ---- three.js opzetten
  useEffect(() => {
    const mount = mountRef.current!;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 1, 3000);
    camera.position.set(260, 150, 330);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffe9d2, 0x24170f, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(150, 250, 200); scene.add(key);
    const rim = new THREE.DirectionalLight(0xc46d40, 0.5); rim.position.set(-200, 50, -150); scene.add(rim);
    const grid = new THREE.GridHelper(300, 30, 0xdda06d, 0x302a23);
    scene.add(grid);
    const material = new THREE.MeshStandardMaterial({
      color: 0xd8c5b5, metalness: 0.55, roughness: 0.35, side: THREE.DoubleSide,
    });
    let raf = 0;
    const render = () => {
      raf = 0;
      controls.update();
      renderer.render(scene, camera);
    };
    const invalidate = () => {
      if (!raf) raf = requestAnimationFrame(render);
    };
    controls.addEventListener("change", invalidate);
    three.current = { renderer, scene, camera, controls, invalidate, grid, material, mesh: null, dimensions: null };

    const resize = () => {
      const w = Math.max(1, mount.clientWidth), h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      invalidate();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.removeEventListener("change", invalidate);
      controls.dispose();
      three.current?.mesh?.geometry.dispose();
      if (three.current?.dimensions) {
        scene.remove(three.current.dimensions);
        disposePreviewDimensions(three.current.dimensions);
      }
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) grid.material.forEach((item) => item.dispose());
      else grid.material.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      three.current = null;
    };
  }, []);

  // ---- logo laden (eigen upload uit localStorage, anders het ANB3D-masker)
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(LOGO_KEY); } catch { /* geen opslag beschikbaar */ }
    const src = saved ?? `${BASE}/anb3d-watermark-mask.png`;
    if (saved) setCustomLogo(saved);
    loadImage(src).then(setLogo).catch(() => setLogo(null));
  }, []);

  // ---- lettertype laden voordat er gebouwd wordt
  useEffect(() => {
    if (!document.fonts?.load) return;
    document.fonts.load(`${p.weight} 40px "${p.font}"`, p.text || "ABC").then(() => setFontTick((n) => n + 1), () => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.font, p.weight]);

  // ---- mesh opnieuw opbouwen (met korte vertraging tijdens slepen)
  useEffect(() => {
    setBusy(true);
    const t = setTimeout(() => {
      const s = three.current;
      if (!s) return;
      const previewParams = { ...p, seg: Math.min(p.seg, PREVIEW_SEGMENTS) };
      const mesh = buildVase(previewParams, makeDeps(logo, invert, cache));
      data.current = mesh;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(mesh.pos, 3));
      g.setIndex(new THREE.BufferAttribute(mesh.idx, 1));
      g.computeVertexNormals();
      g.computeBoundingBox();
      if (s.mesh) { s.mesh.geometry.dispose(); s.scene.remove(s.mesh); }
      if (s.dimensions) {
        s.scene.remove(s.dimensions);
        disposePreviewDimensions(s.dimensions);
      }
      s.mesh = new THREE.Mesh(g, s.material);
      s.mesh.position.y = -p.h / 2;
      s.grid.position.y = -p.h / 2;
      s.scene.add(s.mesh);
      const bounds = g.boundingBox!;
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      s.dimensions = createPreviewDimensions(size);
      s.dimensions.position.set(center.x, -p.h / 2, center.z);
      s.scene.add(s.dimensions);
      s.invalidate();
      setTris(mesh.idx.length / 3);
      setBusy(false);
    }, 60);
    return () => clearTimeout(t);
  }, [p, logo, invert, fontTick]);

  const applyPreset = (name: string) => {
    setPreset(name);
    setP((prev) => ({ ...prev, ...PRESET_RESET, ...PRESETS[name].p }));
  };

  const randomize = () => {
    const R = (a: number, b: number) => Math.round(a + Math.random() * (b - a));
    setP((prev) => ({
      ...prev,
      mix: Math.random() < 0.25 ? 100 : 0,
      rb: R(20, 50), rt: R(15, 50), belly: R(-15, 35), neck: R(0, 25),
      ribs: R(0, 14), rd: R(1, 6), tw: R(-180, 180),
    }));
  };

  const onLogoFile = useCallback((file: File | undefined) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      const url = String(r.result);
      loadImage(url).then((im) => {
        setLogo(im);
        setCustomLogo(url);
        try { localStorage.setItem(LOGO_KEY, url); } catch { /* te groot voor opslag */ }
      });
    };
    r.readAsDataURL(file);
  }, []);

  const resetLogo = () => {
    try { localStorage.removeItem(LOGO_KEY); } catch { /* */ }
    setCustomLogo(null);
    loadImage(`${BASE}/anb3d-watermark-mask.png`).then(setLogo);
  };

  const download = async () => {
    if (!data.current || busy) { setMsg("Even wachten tot het model klaar is."); return; }
    setBusy(true);
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    try {
      const mesh = p.seg > PREVIEW_SEGMENTS ? buildVase(p, makeDeps(logo, invert, cache)) : data.current;
      downloadBlob(stlBlob(mesh.pos, mesh.idx), "anb3d-vaas.stl");
      setMsg("STL gedownload op de ingestelde detailkwaliteit.");
    } catch (error) {
      console.error("Het vaas-STL-bestand kon niet worden gemaakt.", error);
      setMsg("Het STL-bestand kon niet worden gemaakt. Controleer de instellingen en probeer opnieuw.");
    } finally {
      setBusy(false);
    }
  };

  const sliders = (group: 0 | 1) =>
    SLIDERS.filter((s) => s.group === group).map((s) => (
      <div className="row" key={s.k}>
        <label htmlFor={`s_${s.k}`}>{s.label}</label>
        <output>{p[s.k]}</output>
        <input
          id={`s_${s.k}`} type="range" min={s.min} max={s.max} step={s.step} value={p[s.k]}
          onChange={(e) => set(s.k, +e.target.value as never)}
        />
      </div>
    ));

  return (
    <div className="vaas">
      <div className="stage">
        <div className="view" ref={mountRef}>
          <div className="info">
            {busy
              ? "Bezig met bouwen…"
              : `${tris.toLocaleString("nl-NL")} previewdriehoeken${p.seg > PREVIEW_SEGMENTS ? ` · STL op ${p.seg} segmenten` : ""}`}
          </div>
        </div>

        <div className="panel">
          <ToolBrand title="Vaas Generator" />
          <div className="g">
            <select value={preset} onChange={(e) => applyPreset(e.target.value)} aria-label="Preset">
              {preset === "custom" && <option value="custom">Eigen ontwerp</option>}
              {Object.entries(PRESETS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
            <button onClick={randomize}>Willekeurig</button>
          </div>
          <DesignLibrary
            tool="vase"
            data={p}
            validate={isVaseParams}
            onLoad={(value) => {
              setP(value);
              setPreset("custom");
            }}
            note="Profiel en tekst worden bewaard; een eigen logo wordt niet in het projectbestand opgenomen."
          />
          {draftReady && (
            <p className="session-draft-status" role={draftError ? "alert" : "status"}>
              {draftMessage}
            </p>
          )}

          <div className="g">
            <select value={p.cs} onChange={(e) => set("cs", +e.target.value)} aria-label="Doorsnede">
              <option value={0}>Doorsnede: rond</option>
              <option value={3}>Driehoek</option>
              <option value={4}>Vierkant</option>
              <option value={5}>Vijfhoek</option>
              <option value={6}>Zeshoek</option>
              <option value={8}>Achthoek</option>
            </select>
            <select value={p.pat} onChange={(e) => set("pat", e.target.value as Params["pat"])} aria-label="Patroon">
              <option value="ribben">Patroon: ribben</option>
              <option value="schroef">Schroef / spiraal</option>
              <option value="ruiten">Ruiten</option>
              <option value="noppen">Noppen</option>
              <option value="ringen">Ringen</option>
            </select>
          </div>

          <div className="g">
            <select value={p.rp} onChange={(e) => set("rp", e.target.value as Params["rp"])} aria-label="Ribpad">
              <option value="spiraal">Ribben: spiraal</option>
              <option value="recht">Ribben: recht</option>
              <option value="slinger">Ribben: slinger</option>
              <option value="zigzag">Ribben: zigzag</option>
            </select>
            <select value={p.rs} onChange={(e) => set("rs", e.target.value as Params["rs"])} aria-label="Profiel">
              <option value="golf">Profiel: golf</option>
              <option value="scherp">Profiel: scherp</option>
              <option value="blok">Profiel: blok</option>
            </select>
          </div>

          {sliders(0)}

          <h2>Tekst</h2>
          <div className="g">
            <input
              type="text" className="wide" placeholder="Tekst op de vaas" maxLength={24}
              value={p.text} onChange={(e) => set("text", e.target.value)}
            />
            <select value={p.tmode} onChange={(e) => set("tmode", +e.target.value as 1 | -1)} aria-label="Tekststand">
              <option value={1}>Tekst verhoogd</option>
              <option value={-1}>Tekst ingegraveerd</option>
            </select>
            <select
              value={p.font} aria-label="Lettertype"
              onChange={(e) => {
                const f = FONTS.find((x) => x.name === e.target.value)!;
                setP((prev) => ({ ...prev, font: f.name, weight: f.weight }));
              }}
            >
              {FONTS.map((f) => <option key={f.name} value={f.name}>{f.name}</option>)}
            </select>
            <select
              className="wide" value={p.panel ? 1 : 0} aria-label="Tekstvlak"
              onChange={(e) => set("panel", e.target.value === "1")}
            >
              <option value={0}>Tekst gebogen rond de vaas</option>
              <option value={1}>Vlak tekstvlak met rechte tekst</option>
            </select>
          </div>
          {sliders(1)}

          <h2>Logo watermerk</h2>
          <div className="g">
            <button onClick={() => fileRef.current?.click()}>Eigen logo uploaden</button>
            <button onClick={() => setInvert((v) => !v)}>Logo omkeren</button>
            {customLogo && <button className="wide" onClick={resetLogo}>Terug naar ANB3D-logo</button>}
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onLogoFile(e.target.files?.[0])} />

          <button className="primary" onClick={download} disabled={busy}>Download STL</button>
          <p className="msg">{msg || "Sleep om te draaien, scroll of knijp om te zoomen. Afmetingen in mm."}</p>
        </div>
      </div>
    </div>
  );
}
