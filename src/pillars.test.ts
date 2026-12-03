import { describe, it, expect } from 'vitest'
import { clusterDeaths, gameToPlane, heatColor } from './pillars'

describe('gameToPlane', () => {
  it('puts the blue base corner near the viewer on the left', () => {
    const [x, z] = gameToPlane(-120, -120)
    expect(x).toBeCloseTo(-0.5)
    expect(z).toBeCloseTo(0.5)
  })
})

describe('clusterDeaths', () => {
  it('merges nearby deaths into one column and keeps loners apart', () => {
    const clusters = clusterDeaths([[0, 0], [0.01, 0], [0, 0.01], [0.4, 0.4]], 0.05)
    expect(clusters).toHaveLength(2)
    expect(clusters[0].count).toBe(3)
    expect(clusters[1]).toEqual({ x: 0.4, z: 0.4, count: 1 })
  })

  it('counts every death exactly once', () => {
    const points: [number, number][] = Array.from({ length: 30 }, (_, i) => [Math.sin(i) * 0.3, Math.cos(i * 1.7) * 0.3])
    const total = clusterDeaths(points, 0.08).reduce((s, c) => s + c.count, 0)
    expect(total).toBe(30)
  })
})

describe('heatColor', () => {
  it('matches the results page scale at both ends', () => {
    expect(heatColor(0)).toEqual([90, 10, 30])
    expect(heatColor(1)).toEqual([255, 240, 190])
  })
})
