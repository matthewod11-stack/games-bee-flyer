import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createInitialGameState } from '../game/simulation'
import { emptyControllerStatus } from '../input/gamepad'
import { ControllerSetup } from './ControllerSetup'
import { Hud } from './Hud'
import { type GameOptions, OptionsMenu, StartMenu } from './Menus'

const defaultOptions: GameOptions = {
  cameraSensitivity: 1,
  reducedMotion: false,
  volume: 0.8,
  debugHud: false,
}

describe('HUD and menus', () => {
  it('renders compact pollen and score chips', () => {
    const initialState = createInitialGameState()
    const state = {
      ...initialState,
      bee: { ...initialState.bee, carriedPollen: 3 },
      score: 250,
    }

    render(<Hud state={state} />)

    expect(screen.getByRole('region', { name: 'Game HUD' })).toBeInTheDocument()
    expect(screen.getByText('Pollen 3/5')).toBeInTheDocument()
    expect(screen.getByText('Score 250')).toBeInTheDocument()
    expect(screen.getByLabelText('Pollen sense heat map')).toBeInTheDocument()
  })

  it('renders every incomplete flower signal in pollen sense', () => {
    const initialState = createInitialGameState()
    const extraFlowers = [
      {
        ...initialState.level.flowers[0],
        id: 'flower-mint',
        species: 'Coyote mint',
        position: { x: 13, y: 1.5, z: 11 },
      },
      {
        ...initialState.level.flowers[1],
        id: 'flower-yarrow',
        species: 'Common yarrow',
        position: { x: -13, y: 1.5, z: -9 },
      },
    ]
    const state = {
      ...initialState,
      level: {
        ...initialState.level,
        flowers: [...initialState.level.flowers, ...extraFlowers],
      },
    }

    const { container } = render(<Hud state={state} />)
    const heatMap = within(container).getByLabelText('Pollen sense heat map')

    for (const flower of state.level.flowers.filter((candidate) => !candidate.completed)) {
      const signal = within(heatMap).getByRole('img', { name: `${flower.species} signal` })

      expect(signal).toBeInTheDocument()
      expect(signal).toHaveAttribute('title', flower.species)
    }
  })

  it('renders delivery progress without live-region semantics', () => {
    const initialState = createInitialGameState()
    const flower = initialState.level.flowers[0]
    const state = {
      ...initialState,
      level: {
        ...initialState.level,
        flowers: initialState.level.flowers.map((candidate) =>
          candidate.id === flower.id ? { ...candidate, deliveryProgress: 0.42 } : candidate,
        ),
      },
    }

    render(<Hud state={state} />)

    const prompt = screen.getByText('Delivering to California poppy 42%')
    expect(prompt).toBeInTheDocument()
    expect(prompt).not.toHaveAttribute('role', 'status')
    expect(prompt).not.toHaveAttribute('aria-live')
  })

  it('renders controller-first setup status', () => {
    render(<ControllerSetup controller={emptyControllerStatus()} />)

    expect(screen.getByRole('heading', { name: 'Controller Setup' })).toBeInTheDocument()
    const status = screen.getByText('No controller detected')
    expect(status).toHaveAttribute('role', 'status')
    expect(status).toHaveAttribute('aria-live', 'polite')
    expect(screen.getByText('8BitDo SN30 Pro setup')).toBeInTheDocument()
    expect(screen.getByText(/Apple\/macOS pairing mode/)).toBeInTheDocument()
    expect(screen.getByText(/left stick to thrust and turn/i)).toBeInTheDocument()
    expect(screen.getByText(/right trigger to lift/i)).toBeInTheDocument()
    expect(screen.getByText(/left trigger to descend/i)).toBeInTheDocument()
    expect(screen.getByText(/release both triggers to hover/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open official Apple/macOS pairing guide' })).toHaveAttribute(
      'href',
      'https://manual.8bitdo.com/sn30pro/sn30pro_bluetooth_apple.html',
    )
  })

  it('renders the start menu actions', () => {
    render(<StartMenu onStart={() => undefined} onControllerSetup={() => undefined} onOptions={() => undefined} />)

    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Controller Setup' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Options' })).toBeInTheDocument()
  })

  it('matches the options camera sensitivity range spec', () => {
    render(<OptionsMenu options={defaultOptions} onOptionsChange={() => undefined} onBack={() => undefined} />)

    const sensitivity = screen.getByLabelText('Camera Sensitivity')
    const volume = screen.getByLabelText('Volume')

    expect(sensitivity).toHaveAttribute('type', 'range')
    expect(sensitivity).toHaveAttribute('min', '0.5')
    expect(sensitivity).toHaveAttribute('max', '1.5')
    expect(sensitivity).toHaveAttribute('step', '0.1')
    expect(sensitivity).toHaveValue('1')
    expect(volume).toHaveAttribute('type', 'range')
    expect(volume).toHaveAttribute('min', '0')
    expect(volume).toHaveAttribute('max', '1')
    expect(volume).toHaveValue('0.8')
  })
})

it('centers the radar on the bee and removes collected pollen', () => {
  const state = createInitialGameState()
  const { rerender, container } = render(<Hud state={state} />)
  const bee = within(container).getByLabelText('Your bee')
  const poppy = within(container).getByLabelText('California poppy signal')
  const start = poppy.style.left
  expect(within(container).getAllByLabelText('Pollen')).toHaveLength(5)
  state.bee.position.x += 3
  state.level.pollen[0].collected = true
  state.bee.carriedPollen = 1
  rerender(<Hud state={state} />)
  expect(bee.style.left).toBe('50%')
  expect(poppy.style.left).not.toBe(start)
  expect(within(container).getAllByLabelText('Pollen')).toHaveLength(4)
  expect(within(container).getByText(/poppy ·/i)).toBeInTheDocument()
})
