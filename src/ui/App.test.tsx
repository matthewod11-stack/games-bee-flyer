import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App'
import { createInitialGameState } from '../game/simulation'
import type { GameState, InputActions } from '../game/types'

const inputMock = vi.hoisted(() => ({
  snapshot: {
    actionsRef: {
      current: {
        move: { x: 0, y: 0 },
        ascend: false,
        descend: false,
        pause: false,
        confirm: false,
        back: false,
        reset: false,
      },
    },
    controller: {
      connected: false,
      id: 'No controller detected',
      mapping: '',
      index: -1,
      axes: [],
      buttons: [],
    },
  },
  gameCanvasProps: null as null | {
    state: GameState
    actionsRef: React.MutableRefObject<InputActions>
    onStateChange: (state: GameState) => void
    cameraSensitivity?: number
    reducedMotion?: boolean
    debug?: boolean
  },
}))

vi.mock('../input/useInput', () => ({
  useInput: () => inputMock.snapshot,
}))

vi.mock('../scene/GameCanvas', () => ({
  GameCanvas: (props: {
    state: GameState
    actionsRef: React.MutableRefObject<InputActions>
    onStateChange: (state: GameState) => void
    cameraSensitivity?: number
    reducedMotion?: boolean
    debug?: boolean
  }) => {
    inputMock.gameCanvasProps = props
    return <div data-testid="game-canvas" aria-hidden="true" />
  },
}))

function emptyActions(): InputActions {
  return {
    move: { x: 0, y: 0 },
    ascend: false,
    descend: false,
    pause: false,
    confirm: false,
    back: false,
    reset: false,
  }
}

describe('App menu flow', () => {
  let rafCallbacks: FrameRequestCallback[]

  beforeEach(() => {
    inputMock.snapshot.actionsRef.current = emptyActions()
    inputMock.gameCanvasProps = null
    rafCallbacks = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      rafCallbacks.push(callback)
      return rafCallbacks.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined)
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  function runNextFrame() {
    const callback = rafCallbacks.shift()

    if (!callback) {
      throw new Error('Expected a queued animation frame')
    }

    act(() => callback(0))
  }

  it('transitions from start menu to HUD play state', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Start' }))

    expect(screen.getByText('Pollen 0/5')).toBeInTheDocument()
    expect(screen.getByText('Score 0')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument()
  })

  it('uses confirm input to start from the focused start action', () => {
    render(<App />)

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), confirm: true }
    runNextFrame()

    expect(screen.getByText('Pollen 0/5')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument()
  })

  it('returns to the start menu when the scene resets game state', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Pollen 0/5')).toBeInTheDocument()

    if (!inputMock.gameCanvasProps) {
      throw new Error('Expected GameCanvas props to be captured')
    }

    act(() => {
      inputMock.gameCanvasProps?.onStateChange(createInitialGameState())
    })

    expect(screen.getByRole('heading', { name: 'Bee Flyer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
    expect(screen.queryByText('Pollen 0/5')).not.toBeInTheDocument()
  })

  it('keeps the menu synced when the scene reports playing then paused flow', () => {
    render(<App />)

    if (!inputMock.gameCanvasProps) {
      throw new Error('Expected GameCanvas props to be captured')
    }

    const playing = { ...createInitialGameState(), flow: 'playing' as const }

    act(() => {
      inputMock.gameCanvasProps?.onStateChange(playing)
    })

    expect(screen.getByText('Pollen 0/5')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument()

    act(() => {
      inputMock.gameCanvasProps?.onStateChange({ ...playing, flow: 'paused' as const })
    })

    expect(screen.getByRole('heading', { name: 'Paused' })).toBeInTheDocument()
    expect(screen.queryByText('Pollen 0/5')).not.toBeInTheDocument()
  })

  it('returns from controller setup to start when opened from start', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Controller Setup' }))
    expect(screen.getByRole('heading', { name: 'Controller Setup' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByRole('heading', { name: 'Bee Flyer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })

  it('returns from options to start when opened from start', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Options' }))
    expect(screen.getByRole('heading', { name: 'Options' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Back' })).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByRole('heading', { name: 'Bee Flyer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })

  it('uses menu movement and confirm input to open controller setup', () => {
    render(<App />)

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), move: { x: 0, y: -1 } }
    runNextFrame()
    expect(screen.getByRole('button', { name: 'Controller Setup' })).toHaveFocus()

    inputMock.snapshot.actionsRef.current = emptyActions()
    runNextFrame()

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), confirm: true }
    runNextFrame()

    expect(screen.getByRole('heading', { name: 'Controller Setup' })).toBeInTheDocument()
  })

  it('wires options to the scene canvas', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Options' }))
    fireEvent.change(screen.getByLabelText('Camera Sensitivity'), { target: { value: '1.4' } })
    fireEvent.click(screen.getByLabelText('Reduced Motion'))
    fireEvent.click(screen.getByLabelText('Debug HUD'))

    expect(inputMock.gameCanvasProps?.cameraSensitivity).toBe(1.4)
    expect(inputMock.gameCanvasProps?.reducedMotion).toBe(true)
    expect(inputMock.gameCanvasProps?.debug).toBe(true)
  })

  it('uses horizontal menu input to adjust focused range options', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Options' }))
    const sensitivity = screen.getByLabelText('Camera Sensitivity')
    sensitivity.focus()

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), move: { x: 1, y: 0 } }
    runNextFrame()

    expect(inputMock.gameCanvasProps?.cameraSensitivity).toBe(1.1)

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), move: { x: -1, y: 0 } }
    runNextFrame()

    expect(inputMock.gameCanvasProps?.cameraSensitivity).toBe(1)
  })

  it('does not let a delayed flight frame dismiss the pause menu', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    inputMock.snapshot.actionsRef.current = { ...emptyActions(), pause: true }
    runNextFrame()
    act(() => {
      inputMock.gameCanvasProps?.onStateChange({ ...createInitialGameState(), flow: 'playing' })
    })
    expect(screen.getByRole('heading', { name: 'Paused' })).toBeInTheDocument()
  })

  it('uses input pause pulses to pause and resume play', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), pause: true }
    runNextFrame()

    expect(screen.getByRole('heading', { name: 'Paused' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resume' })).toHaveFocus()

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), pause: true }
    runNextFrame()

    expect(screen.getByText('Pollen 0/5')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Paused' })).not.toBeInTheDocument()
  })

  it('returns from paused submenus back to paused', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    inputMock.snapshot.actionsRef.current = { ...emptyActions(), pause: true }
    runNextFrame()

    fireEvent.click(screen.getByRole('button', { name: 'Options' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))

    expect(screen.getByRole('heading', { name: 'Paused' })).toBeInTheDocument()
  })

  it('uses input back pulses to close start submenus', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Controller Setup' }))
    expect(screen.getByRole('heading', { name: 'Controller Setup' })).toBeInTheDocument()

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), back: true }
    runNextFrame()

    expect(screen.getByRole('heading', { name: 'Bee Flyer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })

  it('uses input back pulses to close paused submenus back to pause', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    inputMock.snapshot.actionsRef.current = { ...emptyActions(), pause: true }
    runNextFrame()

    inputMock.snapshot.actionsRef.current = emptyActions()
    fireEvent.click(screen.getByRole('button', { name: 'Options' }))
    expect(screen.getByRole('heading', { name: 'Options' })).toBeInTheDocument()

    inputMock.snapshot.actionsRef.current = { ...emptyActions(), back: true }
    runNextFrame()

    expect(screen.getByRole('heading', { name: 'Paused' })).toBeInTheDocument()
  })

  it('handles Escape from focused menu controls', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Options' }))
    const sensitivity = screen.getByLabelText('Camera Sensitivity')
    sensitivity.focus()

    fireEvent.keyDown(sensitivity, { code: 'Escape', key: 'Escape' })

    expect(screen.getByRole('heading', { name: 'Bee Flyer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })

  it('handles Backspace from focused menu controls', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Options' }))
    const sensitivity = screen.getByLabelText('Camera Sensitivity')
    sensitivity.focus()

    fireEvent.keyDown(sensitivity, { code: 'Backspace', key: 'Backspace' })

    expect(screen.getByRole('heading', { name: 'Bee Flyer' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
  })
})
