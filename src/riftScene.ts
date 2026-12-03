import * as THREE from 'three'
import riftUrl from './assets/rift.png'
import { clusterDeaths, gameToPlane, heatColor } from './pillars'
import { sampleDeaths } from './sampleDeaths'

const RISE_MS = 1400
const STAGGER_MS = 500

// Renders only while columns rise or the tilt eases toward the mouse; idle otherwise.
// Throws if WebGL is unavailable, so the caller can show the flat screenshot instead.
export function mountRiftScene(container: HTMLElement): () => void {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  const canvas = renderer.domElement
  canvas.setAttribute('role', 'img')
  canvas.setAttribute('aria-label', 'Summoner\'s Rift in 3D with sample deaths as glowing columns, tallest where deaths pile up')
  container.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 10)
  camera.position.set(0, 1.15, 1.45)
  camera.lookAt(0, 0.02, 0.14)

  // Turned 45° so the blue base sits nearest the viewer and the river runs across.
  const rig = new THREE.Group()
  rig.rotation.y = Math.PI / 4
  scene.add(rig)

  const texture = new THREE.TextureLoader().load(riftUrl, () => wake())
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
  const map = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: texture, color: 0x8a8a8a }),
  )
  map.rotation.x = -Math.PI / 2
  rig.add(map)

  const glow = glowTexture()
  const clusters = clusterDeaths(sampleDeaths.map(([x, y]) => gameToPlane(x, y)), 0.035)
  const most = Math.max(...clusters.map(c => c.count))
  const columns = clusters.map(c => {
    const t = c.count / most
    const color = new THREE.Color().setRGB(...(heatColor(t).map(v => v / 255) as [number, number, number]), THREE.SRGBColorSpace)

    const geometry = new THREE.CylinderGeometry(0.005 + 0.006 * t, 0.007 + 0.008 * t, 1, 16)
    geometry.translate(0, 0.5, 0) // grow up from the ground
    const column = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 }))
    column.position.set(c.x, 0, c.z)

    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    pool.rotation.x = -Math.PI / 2
    pool.position.set(c.x, 0.001, c.z)
    pool.scale.setScalar(0.06 + 0.12 * t)

    rig.add(column, pool)
    return { column, height: 0.03 + 0.3 * t, delay: (1 - t) * STAGGER_MS }
  })

  let start = 0
  let frame = 0
  const tilt = { x: 0, y: 0 }
  const target = { x: 0, y: 0 }

  function tick(now: number) {
    if (!start) start = now
    const elapsed = reduceMotion ? Infinity : now - start
    for (const { column, height, delay } of columns) {
      const p = Math.min(1, Math.max(0, (elapsed - delay) / RISE_MS))
      column.scale.y = Math.max(0.0001, height * (1 - (1 - p) ** 3))
    }
    tilt.x += (target.x - tilt.x) * 0.08
    tilt.y += (target.y - tilt.y) * 0.08
    rig.rotation.y = Math.PI / 4 + tilt.x * 0.22
    rig.rotation.x = tilt.y * 0.08
    renderer.render(scene, camera)

    const rising = elapsed < RISE_MS + STAGGER_MS
    const easing = Math.abs(target.x - tilt.x) + Math.abs(target.y - tilt.y) > 0.001
    frame = rising || easing ? requestAnimationFrame(tick) : 0
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(tick)
  }

  function onPointerMove(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return
    const r = container.getBoundingClientRect()
    target.x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 2)))
    target.y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / innerHeight))
    wake()
  }
  if (!reduceMotion) addEventListener('pointermove', onPointerMove)

  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = container
    if (!w || !h) return
    renderer.setSize(w, h, false) // CSS sizes the canvas; avoids a resize feedback loop
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (texture.image) renderer.render(scene, camera)
  })
  resize.observe(container)

  return () => {
    cancelAnimationFrame(frame)
    removeEventListener('pointermove', onPointerMove)
    resize.disconnect()
    scene.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose()
        obj.material.dispose()
      }
    })
    texture.dispose()
    glow.dispose()
    renderer.dispose()
    canvas.remove()
  }
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.35)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gradient
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
