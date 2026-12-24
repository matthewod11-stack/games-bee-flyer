import { useEffect, useRef } from 'react'
import type { GameState } from '../game/types'

// Synthesized locally. A controller-only session may stay silent until the
// browser receives a key or pointer gesture. Input never waits for audio.
function openSound() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  const hum = ctx.createOscillator()
  const wing = ctx.createGain()
  hum.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(5), new Float32Array([0, 1, 0.29, 0.12, 0.05])))
  hum.frequency.value = 189
  wing.gain.value = 0.012
  hum.connect(wing).connect(master)
  hum.start()
  function note(frequency: number, delay: number) {
    const start = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.frequency.value = frequency
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(0.069, start + 0.016)
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.52)
    osc.connect(env).connect(master)
    osc.start(start)
    osc.stop(start + 0.55)
  }
  return { ctx, master, hum, wing, note }
}

export function useFlightSound(state: GameState, volume: number) {
  const sound = useRef<ReturnType<typeof openSound> | null>(null)
  const enabled = !!state.level.flight
  useEffect(() => {
    if (!enabled || typeof AudioContext === 'undefined') return
    function unlock() {
      sound.current ??= openSound()
      if (sound.current.ctx.state === 'suspended') void sound.current.ctx.resume()
    }
    function silence() {
      if (document.hidden && sound.current) void sound.current.ctx.suspend()
      else if (sound.current) void sound.current.ctx.resume()
    }
    window.addEventListener('pointerdown', unlock)
    window.addEventListener('keydown', unlock)
    document.addEventListener('visibilitychange', silence)
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
      document.removeEventListener('visibilitychange', silence)
      void sound.current?.ctx.close()
      sound.current = null
    }
  }, [enabled])
  useEffect(() => {
    const s = sound.current
    if (!s) return
    const { x, y, z } = state.bee.velocity
    const effort = Math.min(1, Math.hypot(x, y, z) * 1.35)
    const now = s.ctx.currentTime
    s.master.gain.setTargetAtTime(state.flow === 'playing' ? volume : 0, now, 0.055)
    s.hum.frequency.setTargetAtTime(183 + 39 * effort + 6 * Math.sin(now * 4), now, 0.065)
    s.wing.gain.setTargetAtTime(0.008 + 0.013 * effort, now, 0.08)
  }, [state, volume])
  useEffect(() => {
    const s = sound.current
    if (!s || !state.lastEvent) return
    if (state.lastEvent.type === 'pollen-collected') s.note(1174.66, 0)
    if (state.lastEvent.type === 'flower-completed') {
      ;[783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => s.note(f, i * 0.084))
    }
  }, [state.lastEvent])
}
