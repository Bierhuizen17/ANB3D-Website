'use client'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

type G = { pos: Float32Array; col: Float32Array } | null
interface Props { geo: G; stand: Float32Array | null; light: boolean; lightColor: string; matColor: string }

export default function Viewer({ geo, stand, light, lightColor, matColor }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const S = useRef<any>(null)

  useEffect(() => {
    const el = host.current!, r = new THREE.WebGLRenderer({ antialias: true })
    r.setPixelRatio(Math.min(2, devicePixelRatio)); el.appendChild(r.domElement)
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 1, 3000), g = new THREE.Group(); sc.add(g)
    sc.add(new THREE.AmbientLight(0xffffff, 0.8))
    const dl = new THREE.DirectionalLight(0xffffff, 2); dl.position.set(1, 1.5, 2); sc.add(dl)
    const s: any = { g, d: 300, zoom: 1, draw() { cam.position.set(0, 0, s.d / s.zoom); cam.lookAt(0, 0, 0); r.render(sc, cam) } }
    S.current = s
    const fit = () => { const w = el.clientWidth, h = el.clientHeight; r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); s.draw() }
    const ro = new ResizeObserver(fit); ro.observe(el)
    const c = r.domElement; let dr: [number, number] | null = null
    c.onpointerdown = (e) => { dr = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId) }
    c.onpointerup = () => { dr = null }
    c.onpointermove = (e) => { if (!dr) return; g.rotation.y += (e.clientX - dr[0]) * 0.008; g.rotation.x += (e.clientY - dr[1]) * 0.008; dr = [e.clientX, e.clientY]; s.draw() }
    c.onwheel = (e) => { e.preventDefault(); s.zoom = Math.min(6, Math.max(0.3, s.zoom * (e.deltaY < 0 ? 1.1 : 0.9))); s.draw() }
    return () => { ro.disconnect(); r.dispose(); el.removeChild(c) }
  }, [])

  useEffect(() => {
    const s = S.current; if (!s) return
    s.g.children.slice().forEach((o: any) => { s.g.remove(o); o.geometry.dispose(); o.material.dispose() })
    const mk = (pos: Float32Array, col?: Float32Array) => {
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      if (col) {
        const lc = new THREE.Color(lightColor), c3 = new Float32Array(col.length * 3)
        for (let i = 0; i < col.length; i++) { c3[3 * i] = col[i] * lc.r; c3[3 * i + 1] = col[i] * lc.g; c3[3 * i + 2] = col[i] * lc.b }
        ge.setAttribute('color', new THREE.BufferAttribute(c3, 3))
      }
      ge.computeVertexNormals(); return ge
    }
    const std = () => new THREE.MeshStandardMaterial({ color: matColor, roughness: 0.85, side: THREE.DoubleSide })
    if (geo) s.g.add(new THREE.Mesh(mk(geo.pos, light ? geo.col : undefined), light ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) : std()))
    if (stand) s.g.add(new THREE.Mesh(mk(stand), std()))
    const box = new THREE.Box3().setFromObject(s.g), c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3())
    s.g.children.forEach((m: any) => m.position.sub(c))
    s.d = Math.max(z.x, z.y, z.z) * 2.6 + 20; s.draw()
  }, [geo, stand, light, lightColor, matColor])

  return <div ref={host} />
}
