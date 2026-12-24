import { describe, expect, it } from 'vitest'
import { flightFraming, defocusPixels } from './flightOptics'

describe('flight optics', () => {
  it('keeps the viewpoint inside the slot until the reveal', () => {
    const view = flightFraming(0, 1, 0, 1.78)
    for (const offset of [view.back, view.side, view.yaw, view.rise]) expect(offset).toBeCloseTo(0)
    expect(view.tilt).toBeGreaterThan(0)
  })

  it('opens a three-quarter view near the flower and preserves forward aim at speed', () => {
    const close = flightFraming(1, 0.06, 0, 1.78)
    const cruise = flightFraming(1, 2, 2, 1.78)
    expect(close.side / close.back).toBeGreaterThan(0.5)
    expect(close.back).toBeLessThan(cruise.back)
    expect(Math.abs(cruise.yaw)).toBeLessThan(0.08)
    expect(close.tilt).toBeLessThan(cruise.tilt)
  })

  it('keeps the subject inside the frame on phones and desktops', () => {
    for (const aspect of [0.46, 0.75, 1, 1.78, 2.4]) {
      for (const range of [0.04, 0.14, 0.24, 3]) {
        const v = flightFraming(1, range, 0, aspect)
        const angle = Math.atan2(-v.side, v.back) - v.yaw
        const x = 0.5 + Math.tan(angle) / (2 * aspect * Math.tan((49 * Math.PI) / 360))
        expect(x).toBeGreaterThan(0.28)
        expect(x).toBeLessThan(0.5)
      }
    }
  })

  it('leaves room for the extended wings and the delivery message on narrow screens', () => {
    const phone = flightFraming(1, 0.05, 0, 0.46)
    const desktop = flightFraming(1, 0.05, 0, 1.78)
    expect(phone.back).toBeGreaterThan(desktop.back + 0.009)
    expect(Math.atan2(phone.side, phone.back) + phone.yaw).toBeLessThan(0.06)
  })

  it('softens the distant background most at a bloom and caps large screens', () => {
    expect(defocusPixels(0.05, 720)).toBeGreaterThan(defocusPixels(4, 720))
    expect(defocusPixels(4, 720)).toBeGreaterThan(0.5)
    expect(defocusPixels(0, 3200)).toBeLessThanOrEqual(8)
  })
})
