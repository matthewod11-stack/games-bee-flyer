import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { actionsFromPressedKeys, createKeyboardState, keyboardReducer } from './keyboard'
import { applyDeadzone, mapStandardGamepad } from './gamepad'
import { useInput } from './useInput'

function standardGamepad(overrides: Partial<Gamepad> = {}): Gamepad {
  return {
    id: 'Test Pad',
    index: 0,
    connected: true,
    mapping: 'standard',
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({
      pressed: false,
      touched: false,
      value: 0,
    })),
    timestamp: 1,
    vibrationActuator: null,
    ...overrides,
  } as unknown as Gamepad
}

function setGetGamepads(getGamepads: (() => (Gamepad | null)[]) | undefined): void {
  Object.defineProperty(navigator, 'getGamepads', {
    configurable: true,
    value: getGamepads,
  })
}

function setupAnimationFrame() {
  let nextFrameId = 1
  const callbacks = new Map<number, FrameRequestCallback>()

  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const frameId = nextFrameId
    nextFrameId += 1
    callbacks.set(frameId, callback)
    return frameId
  })
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((frameId) => {
    callbacks.delete(frameId)
  })

  return {
    queuedCount: () => callbacks.size,
    flushOne: () => {
      const [frameId, callback] = callbacks.entries().next().value ?? []
      if (frameId === undefined || callback === undefined) {
        return
      }

      callbacks.delete(frameId)
      callback(performance.now())
    },
  }
}

afterEach(() => {
  vi.restoreAllMocks()
  setGetGamepads(undefined)
})

describe('input mapping', () => {
  it('maps keyboard flight keys to actions', () => {
    let state = createKeyboardState()
    state = keyboardReducer(state, { code: 'KeyW', pressed: true })
    state = keyboardReducer(state, { code: 'KeyD', pressed: true })
    state = keyboardReducer(state, { code: 'Space', pressed: true })

    expect(state.actions.move).toEqual({ x: 1, y: 1 })
    expect(state.actions.ascend).toBe(true)
  })

  it('applies stick deadzone', () => {
    expect(applyDeadzone(0.05)).toBe(0)
    expect(applyDeadzone(0.5)).toBeGreaterThan(0.3)
    expect(applyDeadzone(-0.5)).toBeLessThan(-0.3)
    expect(applyDeadzone(2)).toBe(1)
    expect(applyDeadzone(-2)).toBe(-1)
  })

  it('derives keyboard actions from the active pressed key set', () => {
    expect(actionsFromPressedKeys(new Set(['KeyW', 'ArrowUp'])).move.y).toBe(1)
    expect(actionsFromPressedKeys(new Set(['KeyW', 'KeyS'])).move.y).toBe(0)
    expect(actionsFromPressedKeys(new Set(['KeyA', 'ArrowRight'])).move.x).toBe(0)
    expect(actionsFromPressedKeys(new Set(['ShiftLeft', 'ControlRight'])).descend).toBe(true)
  })

  it('keeps keyboard aliases active after one alias is released', () => {
    const pressedKeys = new Set(['KeyW', 'ArrowUp'])
    pressedKeys.delete('KeyW')

    expect(actionsFromPressedKeys(pressedKeys).move).toEqual({ x: 0, y: 1 })
  })

  it('keeps keyboard actions idle after stray releases and duplicate modifier release', () => {
    const pressedKeys = new Set<string>()
    pressedKeys.delete('KeyS')
    pressedKeys.add('ShiftLeft')
    pressedKeys.add('ControlLeft')
    pressedKeys.delete('ShiftLeft')

    expect(actionsFromPressedKeys(new Set<string>()).move).toEqual({ x: 0, y: 0 })
    expect(actionsFromPressedKeys(pressedKeys).descend).toBe(true)
  })

  it('keeps reducer alias state active until all aliases are released', () => {
    let state = createKeyboardState()
    state = keyboardReducer(state, { code: 'KeyW', pressed: true })
    state = keyboardReducer(state, { code: 'ArrowUp', pressed: true })
    state = keyboardReducer(state, { code: 'KeyW', pressed: false })

    expect(state.actions.move).toEqual({ x: 0, y: 1 })

    state = keyboardReducer(state, { code: 'ArrowUp', pressed: false })

    expect(state.actions.move).toEqual({ x: 0, y: 0 })
  })

  it('keeps reducer opposing keys neutral and ignores stray keyup', () => {
    let state = createKeyboardState()
    state = keyboardReducer(state, { code: 'KeyS', pressed: false })
    state = keyboardReducer(state, { code: 'KeyW', pressed: true })
    state = keyboardReducer(state, { code: 'KeyS', pressed: true })

    expect(state.actions.move).toEqual({ x: 0, y: 0 })

    state = keyboardReducer(state, { code: 'KeyS', pressed: false })

    expect(state.actions.move).toEqual({ x: 0, y: 1 })
  })

  it('leaves reducer state unchanged for unmapped keys', () => {
    const state = createKeyboardState()

    expect(keyboardReducer(state, { code: 'KeyZ', pressed: true })).toBe(state)
    expect(keyboardReducer(state, { code: 'KeyZ', pressed: false })).toBe(state)
  })

  it('prevents default browser behavior for mapped keyboard events', () => {
    renderHook(() => useInput())

    const keydown = new KeyboardEvent('keydown', { code: 'Space', cancelable: true })
    const keyup = new KeyboardEvent('keyup', { code: 'Space', cancelable: true })

    act(() => {
      window.dispatchEvent(keydown)
      window.dispatchEvent(keyup)
    })

    expect(keydown.defaultPrevented).toBe(true)
    expect(keyup.defaultPrevented).toBe(true)
  })

  it('does not capture mapped keys from editable targets', () => {
    const frames = setupAnimationFrame()
    const input = document.createElement('input')
    document.body.appendChild(input)
    const { result } = renderHook(() => useInput())

    const keydown = new KeyboardEvent('keydown', { code: 'Space', cancelable: true, bubbles: true })
    const keyup = new KeyboardEvent('keyup', { code: 'Space', cancelable: true, bubbles: true })

    act(() => {
      input.dispatchEvent(keydown)
      input.dispatchEvent(keyup)
      frames.flushOne()
    })

    expect(keydown.defaultPrevented).toBe(false)
    expect(keyup.defaultPrevented).toBe(false)
    expect(result.current.actionsRef.current.ascend).toBe(false)

    input.remove()
  })

  it('does not queue command pulses from interactive targets', () => {
    const frames = setupAnimationFrame()
    const button = document.createElement('button')
    document.body.appendChild(button)
    const { result } = renderHook(() => useInput())

    const keydown = new KeyboardEvent('keydown', { code: 'Enter', cancelable: true, bubbles: true })
    const keyup = new KeyboardEvent('keyup', { code: 'Enter', cancelable: true, bubbles: true })

    act(() => {
      button.dispatchEvent(keydown)
      button.dispatchEvent(keyup)
      frames.flushOne()
    })

    expect(keydown.defaultPrevented).toBe(false)
    expect(keyup.defaultPrevented).toBe(false)
    expect(result.current.actionsRef.current.confirm).toBe(false)

    button.remove()
  })

  it.each([[12, 0, 1], [13, 0, -1], [14, -1, 0], [15, 1, 0]])(
    'flies and navigates with D-pad button %i', (index, x, y) => {
      const pad = standardGamepad()
      Object.assign(pad.buttons[index], { pressed: true })
      expect(mapStandardGamepad(pad).actions.move).toEqual({ x, y })
    },
  )

  it('displays raw readings without interpreting them as standard controls', () => {
    const pad = standardGamepad({ mapping: '', axes: [1, -1] })
    Object.assign(pad.buttons[0], { pressed: true, value: 1 })
    const { actions, status } = mapStandardGamepad(pad)
    expect(status.buttons[0]).toBe(1)
    expect(actions.confirm).toBe(false)
    expect(actions.move).toEqual({ x: 0, y: 0 })
  })

  it.each(['blur', 'disconnect'])('requires neutral after %s', (reason) => {
    const frames = setupAnimationFrame()
    const pad = standardGamepad({ axes: [0, -1] })
    setGetGamepads(() => [pad])
    const { result } = renderHook(() => useInput())
    const poll = () => act(() => frames.flushOne())
    poll()
    expect(result.current.actionsRef.current.move.y).toBe(1)
    if (reason === 'blur') window.dispatchEvent(new Event('blur'))
    else setGetGamepads(() => [])
    poll()
    expect(result.current.actionsRef.current.move.y).toBe(0)
    window.dispatchEvent(new Event('focus'))
    setGetGamepads(() => [pad])
    poll()
    expect(result.current.actionsRef.current.move.y).toBe(0)
    Object.assign(pad.axes, { 1: 0 })
    poll()
    Object.assign(pad.axes, { 1: -1 })
    poll()
    expect(result.current.actionsRef.current.move.y).toBe(1)
  })

  it('maps a standard gamepad to flight actions', () => {
    const gamepad = standardGamepad({
      id: '8BitDo SN30 Pro',
      axes: [0.75, -0.5, 0, 0],
      buttons: Array.from({ length: 17 }, (_, index) => ({
        pressed: index === 7,
        touched: index === 7,
        value: index === 7 ? 1 : 0,
      })),
    })

    const mapped = mapStandardGamepad(gamepad)

    expect(mapped.actions.move.x).toBeGreaterThan(0.5)
    expect(mapped.actions.move.y).toBeGreaterThan(0.3)
    expect(mapped.actions.ascend).toBe(true)
    expect(mapped.status.id).toContain('8BitDo')
  })

  it('maps analog right trigger values to lift effort', () => {
    const gamepad = standardGamepad({
      id: 'Analog Trigger Pad',
      buttons: Array.from({ length: 17 }, (_, index) => ({
        pressed: false,
        touched: index === 7,
        value: index === 7 ? 1 : 0,
      })),
    })

    const mapped = mapStandardGamepad(gamepad)

    expect(mapped.actions.ascend).toBe(true)
  })

  it('maps analog left trigger values to accelerated descend', () => {
    const gamepad = standardGamepad({
      id: 'Analog Trigger Pad',
      buttons: Array.from({ length: 17 }, (_, index) => ({
        pressed: false,
        touched: index === 6,
        value: index === 6 ? 1 : 0,
      })),
    })

    const mapped = mapStandardGamepad(gamepad)

    expect(mapped.actions.descend).toBe(true)
  })

  it('normalizes controller status jitter while preserving action precision', () => {
    const first = mapStandardGamepad(
      standardGamepad({
        axes: [0.501, -0.504, 0, 0],
        buttons: Array.from({ length: 17 }, (_, index) => ({
          pressed: false,
          touched: false,
          value: index === 7 ? 0.504 : 0,
        })),
      }),
    )
    const second = mapStandardGamepad(
      standardGamepad({
        axes: [0.504, -0.501, 0, 0],
        buttons: Array.from({ length: 17 }, (_, index) => ({
          pressed: false,
          touched: false,
          value: index === 7 ? 0.501 : 0,
        })),
      }),
    )

    expect(first.status.axes).toEqual(second.status.axes)
    expect(first.status.buttons).toEqual(second.status.buttons)
    expect(first.actions.move.x).not.toBe(first.status.axes[0])
  })

  it('maps sparse controller button status values as zero', () => {
    const buttons = Array.from({ length: 17 }, () => undefined) as unknown as GamepadButton[]
    const mapped = mapStandardGamepad(standardGamepad({ buttons }))

    expect(mapped.status.buttons).toEqual(Array.from({ length: 17 }, () => 0))
  })

  it('keeps hook idle when gamepad polling is unavailable', () => {
    const frames = setupAnimationFrame()
    setGetGamepads(undefined)

    const { result } = renderHook(() => useInput())

    act(() => {
      frames.flushOne()
    })

    expect(result.current.actionsRef.current).toEqual(createKeyboardState().actions)
    expect(result.current.controller.connected).toBe(false)
  })

  it('lets gamepad axes override keyboard axes while booleans are merged', () => {
    const frames = setupAnimationFrame()
    setGetGamepads(() => [
      standardGamepad({
        axes: [0.75, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, index) => ({
          pressed: index === 1,
          touched: false,
          value: index === 1 ? 1 : 0,
        })),
      }),
    ])

    const { result } = renderHook(() => useInput())

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', cancelable: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', cancelable: true }))
      frames.flushOne()
    })

    expect(result.current.actionsRef.current.move.x).toBeGreaterThan(0.5)
    expect(result.current.actionsRef.current.ascend).toBe(true)
    expect(result.current.actionsRef.current.back).toBe(true)
  })

  it('clears published keyboard movement immediately on blur', () => {
    const frames = setupAnimationFrame()
    const { result } = renderHook(() => useInput())

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', cancelable: true }))
      frames.flushOne()
    })

    expect(result.current.actionsRef.current.move).toEqual({ x: 0, y: 1 })

    act(() => {
      window.dispatchEvent(new Event('blur'))
    })

    expect(result.current.actionsRef.current.move).toEqual({ x: 0, y: 0 })
  })

  it('clears queued keyboard command pulses on blur before the next poll', () => {
    const frames = setupAnimationFrame()
    const { result } = renderHook(() => useInput())

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }))
      window.dispatchEvent(new Event('blur'))
    })

    expect(result.current.actionsRef.current.pause).toBe(false)

    act(() => {
      frames.flushOne()
    })

    expect(result.current.actionsRef.current.pause).toBe(false)
  })

  it('releases held gameplay keys from interactive keyup targets', () => {
    const frames = setupAnimationFrame()
    const button = document.createElement('button')
    document.body.appendChild(button)
    const { result } = renderHook(() => useInput())

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', cancelable: true }))
      frames.flushOne()
    })

    expect(result.current.actionsRef.current.move).toEqual({ x: 0, y: 1 })

    const keyup = new KeyboardEvent('keyup', { code: 'KeyW', cancelable: true, bubbles: true })
    act(() => {
      button.dispatchEvent(keyup)
      frames.flushOne()
    })

    expect(keyup.defaultPrevented).toBe(false)
    expect(result.current.actionsRef.current.move).toEqual({ x: 0, y: 0 })

    button.remove()
  })

  it('pulses keyboard command buttons only on press edges', () => {
    const frames = setupAnimationFrame()
    const { result } = renderHook(() => useInput())

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }))
      frames.flushOne()
    })
    expect(result.current.actionsRef.current.pause).toBe(true)

    act(() => {
      frames.flushOne()
    })
    expect(result.current.actionsRef.current.pause).toBe(false)

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Escape', cancelable: true }))
      frames.flushOne()
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }))
      frames.flushOne()
    })
    expect(result.current.actionsRef.current.pause).toBe(true)
  })

  it('keeps held flight controls active while command pulses expire', () => {
    const frames = setupAnimationFrame()
    const { result } = renderHook(() => useInput())

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', cancelable: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', cancelable: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }))
      frames.flushOne()
    })

    expect(result.current.actionsRef.current.move).toEqual({ x: 0, y: 1 })
    expect(result.current.actionsRef.current.ascend).toBe(true)
    expect(result.current.actionsRef.current.pause).toBe(true)

    act(() => {
      frames.flushOne()
    })

    expect(result.current.actionsRef.current.move).toEqual({ x: 0, y: 1 })
    expect(result.current.actionsRef.current.ascend).toBe(true)
    expect(result.current.actionsRef.current.pause).toBe(false)
  })

  it('pulses gamepad command buttons only on press edges', () => {
    const frames = setupAnimationFrame()
    let pressed = true
    setGetGamepads(() => [
      standardGamepad({
        buttons: Array.from({ length: 17 }, (_, index) => ({
          pressed: index === 9 && pressed,
          touched: false,
          value: index === 9 && pressed ? 1 : 0,
        })),
      }),
    ])
    const { result } = renderHook(() => useInput())

    act(() => {
      frames.flushOne()
    })
    expect(result.current.actionsRef.current.pause).toBe(true)

    act(() => {
      frames.flushOne()
    })
    expect(result.current.actionsRef.current.pause).toBe(false)

    pressed = false
    act(() => {
      frames.flushOne()
    })
    pressed = true
    act(() => {
      frames.flushOne()
    })
    expect(result.current.actionsRef.current.pause).toBe(true)
  })

  it('pulses confirm back and reset commands on keyboard press edges', () => {
    const commandKeys = [
      ['Enter', 'confirm'],
      ['Backspace', 'back'],
      ['KeyR', 'reset'],
    ] as const

    for (const [code, field] of commandKeys) {
      const frames = setupAnimationFrame()
      const { result, unmount } = renderHook(() => useInput())

      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
        frames.flushOne()
      })
      expect(result.current.actionsRef.current[field]).toBe(true)

      act(() => {
        frames.flushOne()
      })
      expect(result.current.actionsRef.current[field]).toBe(false)

      unmount()
      vi.restoreAllMocks()
    }
  })

  it('queues quick keyboard command taps until the next poll', () => {
    const commandKeys = [
      ['Escape', 'pause'],
      ['Enter', 'confirm'],
      ['Backspace', 'back'],
      ['KeyR', 'reset'],
    ] as const

    for (const [code, field] of commandKeys) {
      const frames = setupAnimationFrame()
      const { result, unmount } = renderHook(() => useInput())

      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true }))
        window.dispatchEvent(new KeyboardEvent('keyup', { code, cancelable: true }))
      })

      expect(result.current.actionsRef.current[field]).toBe(false)

      act(() => {
        frames.flushOne()
      })
      expect(result.current.actionsRef.current[field]).toBe(true)

      act(() => {
        frames.flushOne()
      })
      expect(result.current.actionsRef.current[field]).toBe(false)

      unmount()
      vi.restoreAllMocks()
    }
  })

  it('ignores non-finite gamepad button values for commands and status', () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const gamepad = standardGamepad({
        buttons: Array.from({ length: 17 }, (_, index) => ({
          pressed: false,
          touched: false,
          value: index === 9 ? value : 0,
        })),
      })

      const mapped = mapStandardGamepad(gamepad)

      expect(mapped.actions.pause).toBe(false)
      expect(mapped.status.buttons[9]).toBe(0)
    }
  })

  it('selects the first connected controller during hook polling', () => {
    const frames = setupAnimationFrame()
    setGetGamepads(() => [
      standardGamepad({ id: 'Disconnected Pad', index: 0, connected: false }),
      standardGamepad({ id: 'Connected Pad', index: 1 }),
      standardGamepad({ id: 'Later Connected Pad', index: 2 }),
    ])

    const { result } = renderHook(() => useInput())

    act(() => {
      frames.flushOne()
    })

    expect(result.current.controller.id).toBe('Connected Pad')
    expect(result.current.controller.index).toBe(1)
  })

  it('does not update visible controller state for equivalent quantized status', () => {
    const frames = setupAnimationFrame()
    let axes: number[] = [0.501, -0.504, 0, 0]
    setGetGamepads(() => [standardGamepad({ axes })])

    const { result } = renderHook(() => useInput())

    act(() => {
      frames.flushOne()
    })
    const controller = result.current.controller
    axes = [0.504, -0.501, 0, 0]

    act(() => {
      frames.flushOne()
    })

    expect(result.current.controller).toBe(controller)
  })

  it('cancels pending polling when the hook unmounts', () => {
    const frames = setupAnimationFrame()
    const { unmount } = renderHook(() => useInput())

    expect(frames.queuedCount()).toBe(1)

    unmount()

    expect(frames.queuedCount()).toBe(0)
  })
})
