import { useEffect, useRef } from 'react'
import type { ControllerStatus } from '../input/gamepad'

type ControllerSetupProps = {
  controller: ControllerStatus
  onBack?: () => void
}

function formatReadout(values: number[]): string {
  return values.length > 0 ? values.map((value) => value.toFixed(2)).join(', ') : 'None'
}

export function ControllerSetup({ controller, onBack }: ControllerSetupProps) {
  const panelRef = useRef<HTMLElement>(null)
  const backRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (onBack) {
      backRef.current?.focus()
      return
    }

    panelRef.current?.focus()
  }, [onBack])

  return (
    <section
      ref={panelRef}
      className="menu-panel controller-panel"
      aria-labelledby="controller-setup-title"
      tabIndex={onBack ? undefined : -1}
    >
      <h1 id="controller-setup-title">Controller Setup</h1>
      <p className="controller-status" role="status" aria-live="polite">
        {!controller.connected
          ? 'No controller detected'
          : controller.mapping === 'standard'
            ? 'Controller detected'
            : 'Raw input only. Use the keyboard or reconnect in a standard mode.'}
      </p>

      <dl className="controller-readout" aria-label="Controller readout">
        <div>
          <dt>ID</dt>
          <dd>{controller.connected ? controller.id : 'Unavailable until a controller connects'}</dd>
        </div>
        <div>
          <dt>Mapping</dt>
          <dd>{controller.mapping || 'Unmapped'}</dd>
        </div>
        <div>
          <dt>Axes</dt>
          <dd>{formatReadout(controller.axes)}</dd>
        </div>
        <div>
          <dt>Buttons</dt>
          <dd>{formatReadout(controller.buttons)}</dd>
        </div>
      </dl>

      <div className="controller-guide">
        <h2>8BitDo SN30 Pro setup</h2>
        <p>
          Use the official Apple/macOS pairing mode for your macOS version, pair it in Bluetooth settings, then press
          any face button so the browser can detect it. Use the D-pad or left stick to thrust and turn, right trigger to lift,
          left trigger to descend, release both triggers to hover, Start for pause, the bottom face button to confirm,
          and the right face button to go back on a standard mapping.
        </p>
        <a href="https://manual.8bitdo.com/sn30pro/sn30pro_bluetooth_apple.html" target="_blank" rel="noreferrer">
          Open official Apple/macOS pairing guide
        </a>
      </div>

      {onBack ? (
        <div className="menu-actions">
          <button ref={backRef} type="button" onClick={onBack}>
            Back
          </button>
        </div>
      ) : null}
    </section>
  )
}
