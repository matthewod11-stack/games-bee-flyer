import { useEffect, useRef } from 'react'

type StartMenuProps = {
  launch?: boolean
  onStart: () => void
  onControllerSetup: () => void
  onOptions: () => void
}

type PauseMenuProps = StartMenuProps & {
  onResume: () => void
}

export type GameOptions = {
  cameraSensitivity: number
  reducedMotion: boolean
  volume: number
  debugHud: boolean
}

type OptionsMenuProps = {
  options: GameOptions
  onOptionsChange: (options: GameOptions) => void
  onBack: () => void
}

function useMenuFocus<T extends HTMLElement>() {
  const focusRef = useRef<T>(null)

  useEffect(() => {
    focusRef.current?.focus()
  }, [])

  return focusRef
}

export function StartMenu({ onStart, onControllerSetup, onOptions, launch }: StartMenuProps) {
  const startRef = useMenuFocus<HTMLButtonElement>()

  return (
    <section className="menu-panel start-panel" aria-labelledby="start-menu-title">
      <h1 id="start-menu-title">Bee Flyer</h1>
      <p>
        {launch
          ? 'Fly out of the hive. Collect the golden pollen, then let go to hover over the poppy.'
          : 'Fly through the gold pollen, then let go. Hover by the poppy for one second.'}
      </p>
      <p className="flight-controls">
        <strong>Fly</strong> <span>Left stick or WASD</span>
        <strong>Rise</strong> <span>Right trigger or Space</span>
        <strong>Dive</strong> <span>Left trigger or Shift</span>
      </p>
      <div className="menu-actions">
        <button ref={startRef} type="button" onClick={onStart}>
          Start
        </button>
        <button type="button" onClick={onControllerSetup}>
          Controller Setup
        </button>
        <button type="button" onClick={onOptions}>
          Options
        </button>
      </div>
    </section>
  )
}

export function PauseMenu({ onResume, onStart, onControllerSetup, onOptions }: PauseMenuProps) {
  const resumeRef = useMenuFocus<HTMLButtonElement>()

  return (
    <section className="menu-panel" aria-labelledby="pause-menu-title">
      <h2 id="pause-menu-title">Paused</h2>
      <div className="menu-actions">
        <button ref={resumeRef} type="button" onClick={onResume}>
          Resume
        </button>
        <button type="button" onClick={onStart}>
          Restart
        </button>
        <button type="button" onClick={onControllerSetup}>
          Controller Setup
        </button>
        <button type="button" onClick={onOptions}>
          Options
        </button>
      </div>
    </section>
  )
}

export function OptionsMenu({ options, onOptionsChange, onBack }: OptionsMenuProps) {
  const backRef = useMenuFocus<HTMLButtonElement>()

  return (
    <section className="menu-panel" aria-labelledby="options-menu-title">
      <h2 id="options-menu-title">Options</h2>
      <div className="option-list">
        <label className="option-row">
          <span>Camera Sensitivity</span>
          <input
            name="camera-sensitivity"
            type="range"
            min="0.5"
            max="1.5"
            step="0.1"
            value={options.cameraSensitivity}
            onChange={(event) => onOptionsChange({ ...options, cameraSensitivity: Number(event.currentTarget.value) })}
          />
        </label>
        <label className="option-row">
          <span>Volume</span>
          <input
            name="volume"
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={options.volume}
            onChange={(event) => onOptionsChange({ ...options, volume: Number(event.currentTarget.value) })}
          />
        </label>
        <label className="option-row option-row-check">
          <input
            name="reduced-motion"
            type="checkbox"
            checked={options.reducedMotion}
            onChange={(event) => onOptionsChange({ ...options, reducedMotion: event.currentTarget.checked })}
          />
          <span>Reduced Motion</span>
        </label>
        <label className="option-row option-row-check">
          <input
            name="debug-hud"
            type="checkbox"
            checked={options.debugHud}
            onChange={(event) => onOptionsChange({ ...options, debugHud: event.currentTarget.checked })}
          />
          <span>Debug HUD</span>
        </label>
      </div>
      <div className="menu-actions">
        <button ref={backRef} type="button" onClick={onBack}>
          Back
        </button>
      </div>
    </section>
  )
}
