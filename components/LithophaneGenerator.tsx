'use client'
import { useEffect, useRef, useState } from 'react'
import Viewer from './LithoViewer'
import './LithophaneGenerator.css'
import { DEF, P, Shape, dims, draw, field, build, standMesh, toSTL } from '@/lib/litho'
import { hasSettingsShape, isHexColor, isRecord } from '@/lib/designValidation'
import DesignLibrary from './DesignLibrary'
import ToolBrand from './ToolBrand'
import { useSessionDraft } from '@/lib/sessionDraft'
import { loadSessionImages, saveSessionImages } from '@/lib/sessionUploads'
import { loadBrandWatermark } from '@/lib/brandMark'
import type { Mask } from '@/lib/vase'

type Sl = [keyof P, string, number, number, number, string, Shape[]?]
const SHAPES: [Shape, string][] = [['plane', 'Vlak'], ['arc', 'Boog'], ['cylinder', 'Cilinder'], ['vase', 'Vaas'], ['lamp', 'Lamp']]
const PHOTO_STYLES: { label: string; values: Partial<P> }[] = [
  { label: "Portret met zachte details", values: { shape: "plane", gray: "lum", brightness: 0.02, contrast: 1.15, minT: 0.6, maxT: 3.8, border: 3, frameExtra: 0.8, negative: false } },
  { label: "Zacht nachtlampje", values: { shape: "cylinder", gray: "lum", brightness: 0.08, contrast: 0.85, minT: 0.5, maxT: 2.8, border: 3, frameExtra: 0.8, stand: true, negative: false } },
  { label: "Hoog contrast zwart-wit", values: { shape: "plane", gray: "bw", brightness: 0, contrast: 1.4, minT: 0.5, maxT: 4.5, border: 4, frameExtra: 1, negative: false } },
  { label: "Gebogen fotopaneel", values: { shape: "arc", angle: 180, gray: "lum", brightness: 0, contrast: 1.2, minT: 0.6, maxT: 3.6, border: 3, frameExtra: 0.8, negative: false } },
  { label: "Negatief reliëf", values: { shape: "plane", gray: "lum", brightness: 0, contrast: 1.1, minT: 0.6, maxT: 3.4, border: 3, frameExtra: 0.8, negative: true } },
]
const GROUPS: { t: string; s: Sl[] }[] = [
  { t: 'Model', s: [['width', 'Breedte', 30, 300, 1, 'mm'], ['height', 'Hoogte', 30, 300, 1, 'mm'], ['angle', 'Hoek boog', 30, 340, 5, '°', ['arc']],
    ['bulge', 'Bolling', -0.4, 1, 0.05, '', ['vase']], ['taper', 'Kegelvorm', -0.6, 1.2, 0.05, '', ['lamp']]] },
  { t: 'Dikte en rand', s: [['minT', 'Minimale dikte (licht)', 0.4, 2, 0.1, 'mm'], ['maxT', 'Maximale dikte (donker)', 2, 6, 0.1, 'mm'],
    ['border', 'Randbreedte', 0, 15, 0.5, 'mm'], ['frameExtra', 'Extra randhoogte', 0, 3, 0.1, 'mm']] },
  { t: 'Afbeelding', s: [['brightness', 'Helderheid', -0.5, 0.5, 0.01, ''], ['contrast', 'Contrast', 0.3, 3, 0.05, ''],
    ['zoom', 'Zoom', 1, 3, 0.05, '×'], ['offX', 'Verschuiving X', -1, 1, 0.02, ''], ['offY', 'Verschuiving Y', -1, 1, 0.02, '']] },
  { t: 'Kwaliteit', s: [['previewMmpp', 'Voorvertoning', 0.6, 2.5, 0.1, 'mm/px'], ['mmpp', 'Eindmodel', 0.08, 0.6, 0.02, 'mm/px']] },
]
interface LithoProject {
  settings: P
  light: boolean
  lightColor: string
  materialColor: string
}
const DEFAULT_LITHO_PROJECT: LithoProject = {
  settings: DEF, light: true, lightColor: '#ffe2a8', materialColor: '#e9e9e4',
}
const LITHO_RANGES = Object.fromEntries(
  GROUPS.flatMap((group) => group.s.map(([key, , min, max]) => [key, [min, max]])),
) as Partial<Record<keyof P, readonly [number, number]>>;

function isLithoProject(value: unknown): value is LithoProject {
  if (!isRecord(value) || !hasSettingsShape(value.settings, DEF, LITHO_RANGES)) return false
  return ['plane', 'arc', 'cylinder', 'vase', 'lamp'].includes(value.settings.shape)
    && ['avg', 'lum', 'bw'].includes(value.settings.gray)
    && typeof value.light === 'boolean'
    && isHexColor(value.lightColor)
    && isHexColor(value.materialColor)
}

const save = (b: Blob, n: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
const load = (file: Blob) => new Promise<HTMLImageElement>((resolve, reject) => {
  const url = URL.createObjectURL(file)
  const image = new Image()
  image.onload = () => { URL.revokeObjectURL(url); resolve(image) }
  image.onerror = () => {
    URL.revokeObjectURL(url)
    reject(new Error('Een afbeelding kon niet worden geopend.'))
  }
  image.src = url
})

export default function LithophaneGenerator() {
  const {
    value: project,
    setValue: setProject,
    ready: draftReady,
    message: draftMessage,
    error: draftError,
    sessionId,
  } = useSessionDraft('lithophane', DEFAULT_LITHO_PROJECT, isLithoProject)
  const { settings: p, light, lightColor: lc, materialColor: mc } = project
  const [imgs, setImgs] = useState<HTMLImageElement[]>([])
  const [geo, setGeo] = useState<{ pos: Float32Array; col: Float32Array } | null>(null)
  const [stand, setStand] = useState<Float32Array | null>(null)
  const [watermark, setWatermark] = useState<Mask | null>(null)
  const [watermarkError, setWatermarkError] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploadMessage, setUploadMessage] = useState('Afbeeldingen worden automatisch in deze tab-sessie bewaard.')
  const [uploadError, setUploadError] = useState(false)
  const imageSelectionVersion = useRef(0)
  const set = <K extends keyof P>(k: K, v: P[K]) => setProject((previous) => ({
    ...previous, settings: { ...previous.settings, [k]: v },
  }))

  useEffect(() => {
    if (!sessionId) return
    let cancelled = false
    const selectionVersion = imageSelectionVersion.current
    const restore = async () => {
      try {
        const files = await loadSessionImages(sessionId)
        if (cancelled || selectionVersion !== imageSelectionVersion.current) return
        if (!files.length) return
        const restoredImages = await Promise.all(files.map(load))
        if (cancelled || selectionVersion !== imageSelectionVersion.current) return
        setImgs(restoredImages)
        setUploadMessage('Afbeeldingen uit deze tab-sessie zijn hersteld.')
        setUploadError(false)
      } catch (error) {
        console.error('Eerder gekozen lithofaan-afbeeldingen konden niet worden hersteld.', error)
        if (!cancelled) {
          setUploadMessage('Eerder gekozen afbeeldingen konden niet worden hersteld; selecteer ze opnieuw.')
          setUploadError(true)
        }
      }
    }
    void restore()
    return () => { cancelled = true }
  }, [sessionId])

  useEffect(() => {
    let cancelled = false
    loadBrandWatermark()
      .then((mask) => { if (!cancelled) setWatermark(mask) })
      .catch((error) => {
        console.error('ANB3D-watermerk kon niet worden geladen.', error)
        if (!cancelled) setWatermarkError('Het ANB3D-watermerk kon niet worden geladen.')
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!imgs.length || !watermark) { setGeo(null); setStand(null); return }
    const id = setTimeout(() => {
      const { nx, ny } = dims(p, p.previewMmpp)
      setGeo(build(field(imgs, p, nx, ny), nx, ny, p, watermark)); setStand(p.stand ? standMesh(p) : null)
    }, 150)
    return () => clearTimeout(id)
  }, [imgs, p, watermark])

  async function selectImages(files: File[]) {
    if (!files.length) return
    const version = ++imageSelectionVersion.current
    setUploadMessage('Afbeeldingen worden geladen…')
    setUploadError(false)
    let loadedImages: HTMLImageElement[]
    try {
      loadedImages = await Promise.all(files.map(load))
    } catch (error) {
      console.error('Geselecteerde lithofaan-afbeeldingen konden niet worden geladen.', error)
      if (version === imageSelectionVersion.current) {
        setUploadMessage('Een of meer afbeeldingen konden niet worden geopend.')
        setUploadError(true)
      }
      return
    }
    if (version !== imageSelectionVersion.current) return
    setImgs(loadedImages)
    try {
      await saveSessionImages(sessionId, files)
      if (version === imageSelectionVersion.current) {
        setUploadMessage('Afbeeldingen en instellingen worden in deze tab-sessie bewaard.')
      }
    } catch (error) {
      console.error('Lithofaan-afbeeldingen konden niet voor deze sessie worden bewaard.', error)
      if (version === imageSelectionVersion.current) {
        setUploadMessage('Afbeeldingen zijn geladen, maar konden niet sessie-opgeslagen worden. Verversen kan ze wissen.')
        setUploadError(true)
      }
    }
  }

  async function dl(kind: 'both' | 'apart' | 'jpg') {
    if (kind !== 'jpg' && !watermark) { setWatermarkError('Het ANB3D-watermerk is nog niet beschikbaar.'); return }
    const watermarkSnapshot = watermark
    setBusy(true); await new Promise((r) => setTimeout(r, 30))
    try {
      if (kind === 'jpg') {
        const w = Math.min(4096, Math.round((p.width / 25.4) * 300)), h = Math.round((w * p.height) / p.width)
        const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!, imgs, w, h, p)
        c.toBlob((b) => b && save(b, 'kleurenfoto.jpg'), 'image/jpeg', 0.95)
      } else {
        if (!watermarkSnapshot) return
        const { nx, ny } = dims(p, p.mmpp), g = build(field(imgs, p, nx, ny), nx, ny, p, watermarkSnapshot), st = p.stand ? standMesh(p) : null
        if (kind === 'both') save(toSTL(st ? [g.pos, st] : [g.pos]), 'lithofaan.stl')
        else { save(toSTL([g.pos]), 'lithofaan.stl'); if (st) save(toSTL([st]), 'voet.stl') }
      }
    } finally { setBusy(false) }
  }

  return (
    <div className="litho toolpage">
      <div className="litho-main">
      <div className="view"><Viewer geo={geo} stand={stand} light={light} lightColor={lc} matColor={mc} />
        <div className="hint">{imgs.length ? 'Sleep om te draaien, scroll om te zoomen' : 'Kies links een of meer afbeeldingen'}</div></div>
      <aside>
        <ToolBrand title="Lithofaan Generator" />
        <DesignLibrary
          tool="lithophane"
          data={{ settings: p, light, lightColor: lc, materialColor: mc }}
          validate={isLithoProject}
          onLoad={(project) => {
            setProject(project)
          }}
          note="Instellingen en foto’s worden lokaal in deze tabsessie bewaard; projectbestanden bevatten geen foto’s."
        />
        {draftReady && (
          <p className="session-draft-status" role={draftError ? "alert" : "status"}>
            {draftMessage}
          </p>
        )}
        <h3>1. Afbeeldingen</h3>
        <input
          type="file"
          accept="image/*"
          multiple
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])]
            event.currentTarget.value = ''
            void selectImages(files)
          }}
        />
        <div className="note">Meerdere foto’s worden naast elkaar in één model gezet.</div>
        <div className="note" role={uploadError ? "alert" : "status"}>{uploadMessage}</div>
        <div className="note" role="status">{watermarkError || (watermark ? 'ANB3D-watermerk wordt op de achterzijde verwerkt.' : 'ANB3D-watermerk laden…')}</div>
        <label className="chk" style={{ display: "block" }}>
          Beeldstijl toepassen
          <select
            value=""
            onChange={(e) => {
              const style = PHOTO_STYLES[Number(e.target.value)]
              if (style) setProject((previous) => ({
                ...previous, settings: { ...previous.settings, ...style.values },
              }))
            }}
          >
            <option value="">Kies een basisstijl…</option>
            {PHOTO_STYLES.map((style, index) => <option key={style.label} value={index}>{style.label}</option>)}
          </select>
        </label>
        <h3>2. Grijswaarden</h3>
        <div className="tabs">{([['avg', 'Gemiddeld'], ['lum', 'Luminantie'], ['bw', 'Zwart-wit']] as const).map(([k, l]) =>
          <button key={k} className={p.gray === k ? 'on' : ''} onClick={() => set('gray', k)}>{l}</button>)}</div>
        <label className="chk"><input type="checkbox" checked={p.negative} onChange={(e) => set('negative', e.target.checked)} />Negatief</label>
        <label className="chk"><input type="checkbox" checked={p.flip} onChange={(e) => set('flip', e.target.checked)} />Spiegelen</label>
        <h3>3. Vorm</h3>
        <div className="tabs" style={{ gridTemplateColumns: 'repeat(5,1fr)' }}>{SHAPES.map(([k, l]) =>
          <button key={k} className={p.shape === k ? 'on' : ''} onClick={() => set('shape', k)}>{l}</button>)}</div>
        {GROUPS.map((g) => <div key={g.t}><h3>{g.t}</h3>{g.s.filter((s) => !s[6] || s[6].includes(p.shape)).map(([k, l, mn, mx, st, u]) =>
          <div className="row" key={k}><label>{l}<output>{String(p[k])} {u}</output></label>
            <input type="range" min={mn} max={mx} step={st} value={p[k] as number} onChange={(e) => set(k, +e.target.value as never)} /></div>)}</div>)}
        <h3>Voet</h3>
        <label className="chk"><input type="checkbox" checked={p.stand} onChange={(e) => set('stand', e.target.checked)} disabled={p.shape === 'arc'} />Voet toevoegen {p.shape === 'arc' && '(niet bij boog)'}</label>
        <h3>Voorvertoning</h3>
        <label className="chk"><input type="checkbox" checked={light} onChange={(e) => setProject((previous) => ({ ...previous, light: e.target.checked }))} />Licht achter het model</label>
        <div className="row"><label>Lichtkleur</label><input type="color" value={lc} onChange={(e) => setProject((previous) => ({ ...previous, lightColor: e.target.value }))} /></div>
        <div className="row"><label>Materiaalkleur</label><input type="color" value={mc} onChange={(e) => setProject((previous) => ({ ...previous, materialColor: e.target.value }))} /></div>
        <h3>Downloaden</h3>
        <button className="btn pri" disabled={!imgs.length || !watermark || busy} onClick={() => dl('both')}>{busy ? 'Bezig…' : 'STL (alles samen)'}</button>
        <button className="btn" disabled={!imgs.length || !watermark || busy} onClick={() => dl('apart')}>STL’s los (lithofaan + voet)</button>
        <button className="btn" disabled={!imgs.length || busy} onClick={() => dl('jpg')}>Kleurenfoto (JPG) voor kleurenlithofaan</button>
      </aside>
      </div>
    </div>
  )
}
