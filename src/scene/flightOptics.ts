import { smooth } from '../game/metricFlight'

// Metres and radians. Limit the offset in portrait so the wings stay in frame.
export function flightFraming(reveal: number, flowerDistance: number, speed: number, aspect: number) {
  const close = 1 - smooth((flowerDistance - 0.07) / 0.27)
  const narrow = 1 - smooth((aspect - 0.46) / 0.6)
  const width = Math.min(1, aspect / 1.48) * (1 - 0.38 * narrow)
  const back = reveal * (0.043 + 0.011 * narrow - close * 0.004 + 0.009 * Math.min(1, speed))
  const angle = width * (0.34 + close * 0.31)
  return {
    back,
    side: back * Math.tan(angle),
    rise: reveal * (0.008 + close * 0.027),
    yaw: -reveal * width * (0.075 + close * 0.32),
    tilt: 0.078 - reveal * (0.156 + close * 0.49),
  }
}

export function defocusPixels(range: number, height: number) {
  const macro = 1 - smooth((range - 0.08) / 0.95)
  return Math.min(8, ((1.65 + 3.5 * macro) * height) / 720)
}
