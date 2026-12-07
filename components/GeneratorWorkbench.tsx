"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  buildGeneratorModel,
  DEFAULT_GENERATOR_SETTINGS,
  disposeGeneratorModel,
  generatorStl,
  type GeneratorKind,
  type GeneratorSettings,
} from "@/lib/generatorModels";
import { loadBrandWatermark } from "@/lib/brandMark";
import { createPreviewDimensions, disposePreviewDimensions } from "@/lib/previewDimensions";
import { downloadBlob } from "@/lib/stl";
import { hasSettingsShape, isRecord } from "@/lib/designValidation";
import { useSessionDraft } from "@/lib/sessionDraft";
import type { Mask } from "@/lib/vase";
import DesignLibrary from "./DesignLibrary";
import ToolBrand from "./ToolBrand";
import "./GeneratorWorkbench.css";

type NumericSetting = {
  [K in keyof GeneratorSettings]: GeneratorSettings[K] extends number ? K : never;
}[keyof GeneratorSettings];

interface ControlField {
  key: NumericSetting;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
}

interface WorkbenchConfig {
  title: string;
  fileName: string;
  description: string;
  groups: { title: string; fields: ControlField[] }[];
  presets: { label: string; values: Partial<GeneratorSettings> }[];
  note: string;
}

const CONFIG: Record<GeneratorKind, WorkbenchConfig> = {
  box: {
    title: "Doos- en behuizingsgenerator",
    fileName: "anb3d-doos",
    description: "Stel een open doos samen met vakverdeling in twee richtingen en een verstelbare rand op het losse deksel.",
    groups: [
      {
        title: "Buitenmaten",
        fields: [
          { key: "boxWidth", label: "Breedte", min: 40, max: 180, step: 1, unit: "mm" },
          { key: "boxDepth", label: "Diepte", min: 40, max: 180, step: 1, unit: "mm" },
          { key: "boxHeight", label: "Hoogte", min: 20, max: 120, step: 1, unit: "mm" },
        ],
      },
      {
        title: "Wanden en indeling",
        fields: [
          { key: "boxWall", label: "Wanddikte", min: 1.2, max: 5, step: 0.2, unit: "mm" },
          { key: "boxBase", label: "Bodem- en dekseldikte", min: 1.2, max: 5, step: 0.2, unit: "mm" },
          { key: "boxDividers", label: "Aantal tussenschotten", min: 0, max: 5, step: 1 },
          { key: "boxLidSkirt", label: "Randhoogte los deksel", min: 0, max: 20, step: 1, unit: "mm" },
        ],
      },
    ],
    presets: [
      { label: "Compact opbergdoosje", values: { boxWidth: 70, boxDepth: 55, boxHeight: 28, boxDividers: 0, boxLid: true, boxLidSkirt: 5 } },
      { label: "Organizer met vakken", values: { boxWidth: 120, boxDepth: 80, boxHeight: 42, boxDividers: 3, boxDividerAxis: "width", boxLid: false } },
      { label: "Diepe behuizing", values: { boxWidth: 100, boxDepth: 75, boxHeight: 75, boxDividers: 1, boxDividerAxis: "depth", boxLid: true, boxLidSkirt: 14 } },
    ],
    note: "Het deksel wordt naast de doos gelegd voor het printen. De pasruimte is vast ingesteld op 0,3 mm.",
  },
  "cable-clip": {
    title: "Kabelclip-generator",
    fileName: "anb3d-kabelclip",
    description: "Maak een open kabelclip met instelbare kabelpassing en opening op een vlak montagevlak.",
    groups: [
      {
        title: "Kabel en passing",
        fields: [
          { key: "cableDiameter", label: "Kabeldiameter", min: 3, max: 25, step: 0.5, unit: "mm" },
          { key: "clipClearance", label: "Ruimte rond kabel", min: 0.2, max: 1, step: 0.1, unit: "mm" },
          { key: "clipWall", label: "Dikte van de clip", min: 2, max: 6, step: 0.5, unit: "mm" },
          { key: "clipOpening", label: "Breedte van de opening", min: 45, max: 130, step: 5, unit: "°" },
        ],
      },
      {
        title: "Montagevlak",
        fields: [
          { key: "clipWidth", label: "Breedte montagevlak", min: 14, max: 50, step: 1, unit: "mm" },
          { key: "clipBase", label: "Dikte montagevlak", min: 2, max: 5, step: 0.5, unit: "mm" },
        ],
      },
    ],
    presets: [
      { label: "Dunne kabel", values: { cableDiameter: 4, clipWall: 2.5, clipWidth: 18, clipBase: 2.5, clipOpening: 115 } },
      { label: "Standaard kabel", values: { cableDiameter: 8, clipWall: 3, clipWidth: 22, clipBase: 3, clipOpening: 90 } },
      { label: "Dikke kabel", values: { cableDiameter: 16, clipWall: 5, clipWidth: 36, clipBase: 4, clipOpening: 65 } },
    ],
    note: "Dit model heeft geen schroefgaten. Controleer de passing met je kabel en printerinstellingen.",
  },
  "plant-pot": {
    title: "Plantenpot-generator",
    fileName: "anb3d-plantenpot",
    description: "Ontwerp een pot met instelbare taper, horizontale ribben, wanddikte en drainage.",
    groups: [
      {
        title: "Vorm en afmetingen",
        fields: [
          { key: "potHeight", label: "Hoogte", min: 40, max: 180, step: 1, unit: "mm" },
          { key: "potBottomDiameter", label: "Diameter onder", min: 40, max: 150, step: 1, unit: "mm" },
          { key: "potTopDiameter", label: "Diameter boven", min: 40, max: 180, step: 1, unit: "mm" },
        ],
      },
      {
        title: "Wand, bodem en drainage",
        fields: [
          { key: "potWall", label: "Wanddikte", min: 1.2, max: 4, step: 0.2, unit: "mm" },
          { key: "potBase", label: "Bodem- en wanddikte", min: 1.2, max: 5, step: 0.2, unit: "mm" },
          { key: "potDrain", label: "Diameter drainagegat (0 = dicht)", min: 0, max: 10, step: 0.5, unit: "mm" },
        ],
      },
      {
        title: "Oppervlak",
        fields: [
          { key: "potRibs", label: "Aantal horizontale ribben", min: 0, max: 16, step: 1 },
          { key: "potRelief", label: "Ribbendiepte", min: 0, max: 2.5, step: 0.1, unit: "mm" },
        ],
      },
    ],
    presets: [
      { label: "Kleine gladde pot", values: { potHeight: 60, potBottomDiameter: 55, potTopDiameter: 70, potRibs: 0, potDrain: 4 } },
      { label: "Geribbelde plantenpot", values: { potHeight: 120, potBottomDiameter: 70, potTopDiameter: 100, potRibs: 8, potRelief: 1.6, potDrain: 5 } },
      { label: "Brede lage pot", values: { potHeight: 75, potBottomDiameter: 90, potTopDiameter: 125, potRibs: 5, potRelief: 1.2, potDrain: 6 } },
    ],
    note: "De bodem heeft maximaal één centraal drainagegat. Voor gebruik met water: controleer de waterdichtheid van je print.",
  },
  "phone-stand": {
    title: "Telefoonstandaard-generator",
    fileName: "anb3d-telefoonstandaard",
    description: "Maak een stevige standaard met afgeronde hoeken, optionele rugribben en oplaadvoorzieningen.",
    groups: [
      {
        title: "Afmetingen",
        fields: [
          { key: "standWidth", label: "Breedte", min: 50, max: 180, step: 1, unit: "mm" },
          { key: "standDepth", label: "Diepte voet", min: 60, max: 160, step: 1, unit: "mm" },
          { key: "standHeight", label: "Hoogte rug", min: 50, max: 160, step: 1, unit: "mm" },
        ],
      },
      {
        title: "Steun en rand",
        fields: [
          { key: "standAngle", label: "Achteroverhelling", min: 10, max: 35, step: 1, unit: "°" },
          { key: "standThickness", label: "Dikte", min: 3, max: 10, step: 0.5, unit: "mm" },
          { key: "standLip", label: "Hoogte telefoonrand", min: 6, max: 24, step: 1, unit: "mm" },
          { key: "standRoundness", label: "Afronding hoeken", min: 0, max: 8, step: 0.5, unit: "mm" },
          { key: "standRibs", label: "Aantal rugribben", min: 0, max: 5, step: 1 },
          { key: "standRibDepth", label: "Diepte rugribben", min: 0.5, max: 2.5, step: 0.5, unit: "mm" },
        ],
      },
      {
        title: "Oplaadvoorzieningen",
        fields: [
          { key: "standCableWidth", label: "Breedte kabeluitsparing", min: 8, max: 24, step: 1, unit: "mm" },
          { key: "standPadDiameter", label: "Diameter Qi-oplaadpad", min: 30, max: 70, step: 1, unit: "mm" },
          { key: "standPadDepth", label: "Diepte padhouder", min: 1, max: 6, step: 0.5, unit: "mm" },
        ],
      },
    ],
    presets: [
      { label: "Minimalistisch", values: { standWidth: 75, standDepth: 85, standHeight: 95, standAngle: 20, standRoundness: 1, standRibs: 0, standCableNotch: false, standWirelessPad: false } },
      { label: "Stevige geribbelde steun", values: { standWidth: 100, standDepth: 115, standHeight: 125, standThickness: 7, standRoundness: 4, standRibs: 3, standRibDepth: 1.5 } },
      { label: "Draadloos opladen", values: { standWidth: 110, standDepth: 125, standHeight: 135, standRibs: 2, standWirelessPad: true, standPadDiameter: 55, standCableNotch: true } },
    ],
    note: "De steunplaat blijft dicht achter de ringhouder. De kabeluitsparing zit midden in de telefoonrand; controleer de padhouder op de maat van je Qi-pad. Een afronding van 3 mm is een stevig uitgangspunt.",
  },
};

function isWorkbenchSettings(value: unknown, kind: GeneratorKind): value is GeneratorSettings {
  const ranges = Object.fromEntries(
    CONFIG[kind].groups.flatMap((group) => group.fields.map((field) => [field.key, [field.min, field.max]])),
  ) as Partial<Record<NumericSetting, readonly [number, number]>>;
  if (!hasSettingsShape(value, DEFAULT_GENERATOR_SETTINGS, ranges)) return false;
  return value.boxDividerAxis === "width" || value.boxDividerAxis === "depth";
}

interface WorkbenchDraft {
  settings: GeneratorSettings;
  boxLid: boolean;
}

function isWorkbenchDraft(value: unknown, kind: GeneratorKind): value is WorkbenchDraft {
  return isRecord(value)
    && typeof value.boxLid === "boolean"
    && isWorkbenchSettings(value.settings, kind)
    && value.settings.boxLid === value.boxLid;
}

interface Scene3D {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  invalidate: () => void;
  model: THREE.Group | null;
  dimensions: THREE.Group | null;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 1 }).format(value);
}

export default function GeneratorWorkbench({ kind }: { kind: GeneratorKind }) {
  const config = CONFIG[kind];
  const validateDraft = useCallback(
    (value: unknown): value is WorkbenchDraft => isWorkbenchDraft(value, kind),
    [kind],
  );
  const {
    value: draft,
    setValue: setDraft,
    ready: draftReady,
    message: draftMessage,
    error: draftError,
  } = useSessionDraft(kind, {
    settings: DEFAULT_GENERATOR_SETTINGS,
    boxLid: DEFAULT_GENERATOR_SETTINGS.boxLid,
  }, validateDraft);
  const { settings, boxLid } = draft;
  const [previewSettings, setPreviewSettings] = useState(settings);
  const [previewBoxLid, setPreviewBoxLid] = useState(boxLid);
  const [selectedPreset, setSelectedPreset] = useState("");
  const [watermark, setWatermark] = useState<Mask | null>(null);
  const [previewError, setPreviewError] = useState("");
  const [modelInfo, setModelInfo] = useState("Model wordt opgebouwd…");
  const [downloadError, setDownloadError] = useState("");
  const previewUpdating = settings !== previewSettings || boxLid !== previewBoxLid;
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene3D | null>(null);
  const modelRef = useRef<THREE.Group | null>(null);
  const framedModel = useRef(false);
  const framedSize = useRef(new THREE.Vector3());

  useEffect(() => {
    let cancelled = false;
    loadBrandWatermark()
      .then((mask) => { if (!cancelled) setWatermark(mask); })
      .catch((error) => {
        console.error("ANB3D-watermerk kon niet worden geladen.", error);
        if (!cancelled) setPreviewError("Het ANB3D-watermerk kon niet worden geladen.");
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let view: Scene3D;
    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x05080f, 0);
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 5000);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.mouseButtons.MIDDLE = THREE.MOUSE.PAN;
      controls.enablePan = true;
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.minDistance = 15;
      controls.maxDistance = 1200;

      scene.add(new THREE.HemisphereLight(0xffe9d2, 0x24170f, 1.3));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
      keyLight.position.set(180, 240, 200);
      scene.add(keyLight);
      const copperLight = new THREE.DirectionalLight(0xdda06d, 0.7);
      copperLight.position.set(-160, 80, -130);
      scene.add(copperLight);

      const grid = new THREE.GridHelper(300, 30, 0xdda06d, 0x302a23);
      grid.position.y = -0.1;
      scene.add(grid);
      let frame = 0;
      const render = () => {
        frame = 0;
        controls.update();
        grid.visible = camera.position.y >= grid.position.y;
        renderer.render(scene, camera);
      };
      const invalidate = () => {
        if (!frame) frame = requestAnimationFrame(render);
      };
      controls.addEventListener("change", invalidate);
      view = { renderer, scene, camera, controls, invalidate, model: null, dimensions: null };
      sceneRef.current = view;
      framedModel.current = false;
      framedSize.current.set(0, 0, 0);

      const resize = () => {
        const width = Math.max(1, mount.clientWidth);
        const height = Math.max(1, mount.clientHeight);
        renderer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        invalidate();
      };
      const observer = new ResizeObserver(resize);
      observer.observe(mount);
      resize();

      return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        controls.removeEventListener("change", invalidate);
        controls.dispose();
        if (view.model) {
          scene.remove(view.model);
          disposeGeneratorModel(view.model);
        }
        if (view.dimensions) {
          scene.remove(view.dimensions);
          disposePreviewDimensions(view.dimensions);
        }
        renderer.dispose();
        renderer.domElement.remove();
        sceneRef.current = null;
        modelRef.current = null;
      };
    } catch (error) {
      console.error("3D-preview kon niet worden gestart.", error);
      setPreviewError("De 3D-preview kon niet worden gestart. Controleer of WebGL in je browser beschikbaar is.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPreviewSettings(settings);
      setPreviewBoxLid(boxLid);
    }, 75);
    return () => window.clearTimeout(timer);
  }, [settings, boxLid]);

  useEffect(() => {
    const view = sceneRef.current;
    if (!view || !watermark) return;

    const previousSize = framedSize.current.clone();
    const cameraPose = framedModel.current
      ? {
          position: view.camera.position.clone(),
          target: view.controls.target.clone(),
        }
      : null;
    let next: THREE.Group;
    try {
      next = buildGeneratorModel(kind, { ...previewSettings, boxLid: previewBoxLid }, watermark);
    } catch (error) {
      console.error("Het 3D-model kon niet worden opgebouwd.", error);
      setPreviewError("Het model kon niet worden opgebouwd. Pas de instellingen aan en probeer opnieuw.");
      return;
    }

    const bounds = new THREE.Box3().setFromObject(next);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    next.position.set(-center.x, -bounds.min.y, -center.z);
    next.updateMatrixWorld(true);
    view.scene.add(next);
    view.model = next;
    modelRef.current = next;
    const dimensions = createPreviewDimensions(size);
    view.dimensions = dimensions;
    view.scene.add(dimensions);
    const maxDimension = Math.max(size.x, size.y, size.z, 1);

    if (cameraPose) {
      const previousMax = Math.max(previousSize.x, previousSize.y, previousSize.z, 1);
      const scale = maxDimension / previousMax;
      const previousTarget = new THREE.Vector3(0, previousSize.y / 2, 0);
      const target = new THREE.Vector3(0, size.y / 2, 0)
        .add(cameraPose.target.clone().sub(previousTarget).multiplyScalar(scale));
      const cameraOffset = cameraPose.position.clone().sub(cameraPose.target).multiplyScalar(scale);
      view.controls.target.copy(target);
      view.camera.position.copy(target).add(cameraOffset);
      view.controls.update();
    } else if (!framedModel.current) {
      const target = new THREE.Vector3(0, size.y / 2, 0);
      view.controls.target.copy(target);
      view.camera.position.set(maxDimension * 1.5, maxDimension * 1.2, maxDimension * 1.8);
      view.camera.near = Math.max(0.1, maxDimension / 1000);
      view.camera.far = maxDimension * 20;
      view.camera.lookAt(target);
      view.camera.updateProjectionMatrix();
      view.controls.update();
      framedModel.current = true;
    }
    framedSize.current.copy(size);
    view.invalidate();

    setModelInfo(
      `Modelafmetingen: ${formatNumber(size.x)} × ${formatNumber(size.z)} × ${formatNumber(size.y)} mm`,
    );
    setPreviewError("");
    setDownloadError("");

    return () => {
      view.scene.remove(next);
      if (view.model === next) view.model = null;
      if (modelRef.current === next) modelRef.current = null;
      if (view.dimensions === dimensions) {
        view.scene.remove(dimensions);
        disposePreviewDimensions(dimensions);
        view.dimensions = null;
      }
      disposeGeneratorModel(next);
    };
  }, [kind, previewSettings, previewBoxLid, watermark]);

  const updateSetting = (key: NumericSetting, value: number) => {
    setDraft((previous) => ({
      ...previous,
      settings: { ...previous.settings, [key]: value },
    }));
  };

  const applyPreset = (index: number) => {
    const values = config.presets[index]?.values;
    if (!values) return;
    setDraft((previous) => {
      const nextSettings = { ...previous.settings, ...values };
      return { settings: nextSettings, boxLid: nextSettings.boxLid };
    });
  };

  const download = () => {
    const model = modelRef.current;
    if (!model) {
      setDownloadError("Er is nog geen model beschikbaar om te downloaden.");
      return;
    }

    try {
      downloadBlob(generatorStl(model), `${config.fileName}.stl`);
      setDownloadError("");
    } catch (error) {
      console.error("STL-bestand kon niet worden gemaakt.", error);
      setDownloadError("Het STL-bestand kon niet worden gemaakt. Probeer het opnieuw.");
    }
  };

  return (
    <main className="generator-workbench">
      <div className="generator-preview" ref={mountRef}>
        <div className="generator-status" aria-live="polite">
          {previewError || (previewUpdating ? "Voorvertoning wordt bijgewerkt…" : modelInfo)}
        </div>
        <p className="generator-hint">Sleep om te draaien. Middelste muisknop + slepen om te verplaatsen. Scroll of knijp om in en uit te zoomen. Maten in mm.</p>
      </div>

      <aside className="generator-panel">
        <ToolBrand title={config.title} />
        <p className="generator-description">{config.description}</p>
        <label className="generator-preset">
          Ontwerpstijl
          <select
            value={selectedPreset}
            onChange={(event) => {
              const value = event.target.value;
              setSelectedPreset("");
              if (value !== "") applyPreset(Number(value));
            }}
          >
            <option value="">Kies een basisontwerp…</option>
            {config.presets.map((preset, index) => <option key={preset.label} value={index}>{preset.label}</option>)}
          </select>
        </label>
        <DesignLibrary
          tool={kind}
          data={{ ...settings, boxLid }}
          validate={(value): value is GeneratorSettings => isWorkbenchSettings(value, kind)}
          onLoad={(value) => {
            setDraft({ settings: value, boxLid: value.boxLid });
            setSelectedPreset("");
          }}
          note="Bewaar je instellingen lokaal of exporteer ze als projectbestand."
        />
        {draftReady && (
          <p className="session-draft-status" role={draftError ? "alert" : "status"}>
            {draftMessage}
          </p>
        )}

        {config.groups.map((group) => (
          <section className="generator-controls" key={group.title}>
            <h2>{group.title}</h2>
            {group.fields.map((field) => (
              <label className="generator-range" key={field.key} htmlFor={`${kind}-${field.key}`}>
                <span>
                  {field.label}
                  <output>{formatNumber(settings[field.key])} {field.unit}</output>
                </span>
                <input
                  id={`${kind}-${field.key}`}
                  type="range"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={settings[field.key]}
                  disabled={field.key === "boxLidSkirt" && !boxLid}
                  onChange={(event) => updateSetting(field.key, Number(event.target.value))}
                />
              </label>
            ))}
            {kind === "box" && group.title === "Wanden en indeling" && (
              <label className="generator-preset">
                Richting tussenschotten
                <select
                  value={settings.boxDividerAxis}
                  onChange={(event) => setDraft((previous) => ({
                    ...previous,
                    settings: {
                      ...previous.settings,
                      boxDividerAxis: event.target.value as GeneratorSettings["boxDividerAxis"],
                    },
                  }))}
                >
                  <option value="width">Verdelen over de breedte</option>
                  <option value="depth">Verdelen over de diepte</option>
                </select>
              </label>
            )}
          </section>
        ))}

        {kind === "box" && (
          <label className="generator-check">
            <input
              type="checkbox"
              checked={boxLid}
              onChange={(event) => setDraft((previous) => ({
                boxLid: event.target.checked,
                settings: { ...previous.settings, boxLid: event.target.checked },
              }))}
            />
            Los deksel toevoegen
          </label>
        )}
        {kind === "phone-stand" && (
          <>
            <label className="generator-check">
              <input
                type="checkbox"
                checked={settings.standCableNotch}
                onChange={(event) => setDraft((previous) => ({
                  ...previous,
                  settings: { ...previous.settings, standCableNotch: event.target.checked },
                }))}
              />
              Kabeluitsparing in telefoonrand
            </label>
            <label className="generator-check">
              <input
                type="checkbox"
                checked={settings.standWirelessPad}
                onChange={(event) => setDraft((previous) => ({
                  ...previous,
                  settings: { ...previous.settings, standWirelessPad: event.target.checked },
                }))}
              />
              Ringhouder voor Qi-oplaadpad
            </label>
          </>
        )}

        <button className="generator-download" type="button" onClick={download} disabled={!modelRef.current || !watermark || previewUpdating}>
          {!watermark ? "Watermerk laden…" : previewUpdating ? "Voorvertoning bijwerken…" : "Download STL"}
        </button>
        {downloadError && <p className="generator-error" role="alert">{downloadError}</p>}
        <p className="generator-note">
          ANB3D-watermerk op de onderzijde{kind === "box" ? " van de doos; het losse deksel blijft ongemarkeerd." : "."}
        </p>
        <p className="generator-note">{config.note}</p>
        <p className="generator-note">STL wordt in millimeters geëxporteerd. Controleer passing en printbaarheid in je slicer.</p>
      </aside>
    </main>
  );
}
