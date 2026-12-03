// Same bounds as the results site's canvasMath.js.
const MIN_X = -120, MAX_X = 14870
const MIN_Y = -120, MAX_Y = 14980

// Game coords to a unit square centered on 0: x to the right, z toward the viewer.
export function gameToPlane(x: number, y: number): [number, number] {
  return [(x - MIN_X) / (MAX_X - MIN_X) - 0.5, 0.5 - (y - MIN_Y) / (MAX_Y - MIN_Y)]
}

export type Cluster = { x: number; z: number; count: number }

// Greedy: the point with the most neighbours takes them all, then repeat on what's left.
// Gives one clean column per hotspot instead of a bundle of overlapping ones.
export function clusterDeaths(points: [number, number][], radius: number): Cluster[] {
  const near = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= radius
  let left = points
  const clusters: Cluster[] = []
  while (left.length) {
    const center = left.reduce((best, p) =>
      left.filter(q => near(p, q)).length > left.filter(q => near(best, q)).length ? p : best)
    const members = left.filter(q => near(center, q))
    clusters.push({
      x: members.reduce((s, q) => s + q[0], 0) / members.length,
      z: members.reduce((s, q) => s + q[1], 0) / members.length,
      count: members.length,
    })
    left = left.filter(q => !near(center, q))
  }
  return clusters
}

// The results page's heat scale, t from 0 to 1, as sRGB 0-255.
const STOPS: [number, [number, number, number]][] = [
  [0, [90, 10, 30]],
  [110 / 255, [220, 40, 40]],
  [190 / 255, [255, 160, 40]],
  [1, [255, 240, 190]],
]

export function heatColor(t: number): [number, number, number] {
  const clamped = Math.min(1, Math.max(0, t))
  const i = STOPS.findIndex(([stop]) => stop >= clamped)
  if (i <= 0) return STOPS[0][1]
  const [t1, c1] = STOPS[i - 1]
  const [t2, c2] = STOPS[i]
  const r = (clamped - t1) / (t2 - t1)
  return [0, 1, 2].map(k => Math.round(c1[k] + (c2[k] - c1[k]) * r)) as [number, number, number]
}
