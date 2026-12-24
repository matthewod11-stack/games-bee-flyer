import { useEffect, useRef, useState } from 'react'
import type { InputActions } from '../game/types'
import { createEmptyActions } from './actions'
import { type ControllerStatus, emptyControllerStatus, pollFirstGamepad } from './gamepad'
import { createKeyboardState, isMappedKeyboardCode, keyboardCommandForCode, keyboardReducer } from './keyboard'

export type InputSnapshot = {
  actionsRef: React.MutableRefObject<InputActions>
  controller: ControllerStatus
}

type CommandField = 'pause' | 'confirm' | 'back' | 'reset'
type CommandState = Record<CommandField, boolean>

const COMMAND_FIELDS: CommandField[] = ['pause', 'confirm', 'back', 'reset']
const INTERACTIVE_TARGET_SELECTOR = [
  'input',
  'textarea',
  'select',
  'button',
  'a[href]',
  '[contenteditable]',
  '[role="button"]',
  '[role="link"]',
  '[role="textbox"]',
  '[role="combobox"]',
].join(',')

function mergeActions(keyboard: InputActions, gamepad: InputActions): InputActions {
  const hasGamepadX = gamepad.move.x !== 0
  const hasGamepadY = gamepad.move.y !== 0

  return {
    move: {
      x: hasGamepadX ? gamepad.move.x : keyboard.move.x,
      y: hasGamepadY ? gamepad.move.y : keyboard.move.y,
    },
    ascend: keyboard.ascend || gamepad.ascend,
    descend: keyboard.descend || gamepad.descend,
    pause: keyboard.pause || gamepad.pause,
    confirm: keyboard.confirm || gamepad.confirm,
    back: keyboard.back || gamepad.back,
    reset: keyboard.reset || gamepad.reset,
  }
}

function commandStateFromActions(actions: InputActions): CommandState {
  return {
    pause: actions.pause,
    confirm: actions.confirm,
    back: actions.back,
    reset: actions.reset,
  }
}

function withCommandEdges(
  actions: InputActions,
  previousCommands: CommandState,
  queuedKeyboardCommands: CommandState,
): InputActions {
  const edged = { ...actions }

  for (const field of COMMAND_FIELDS) {
    edged[field] = queuedKeyboardCommands[field] || (actions[field] && !previousCommands[field])
  }

  return edged
}

function sameStatus(a: ControllerStatus, b: ControllerStatus): boolean {
  return (
    a.connected === b.connected &&
    a.id === b.id &&
    a.mapping === b.mapping &&
    a.index === b.index &&
    a.axes.length === b.axes.length &&
    a.buttons.length === b.buttons.length &&
    a.axes.every((axis, index) => axis === b.axes[index]) &&
    a.buttons.every((button, index) => button === b.buttons[index])
  )
}

function shouldIgnoreKeyboardEvent(event: KeyboardEvent): boolean {
  const target = event.target

  if (!(target instanceof Element)) {
    return false
  }

  return Boolean(target.closest(INTERACTIVE_TARGET_SELECTOR))
}

export function useInput(): InputSnapshot {
  const keyboardStateRef = useRef(createKeyboardState())
  const gamepadActionsRef = useRef<InputActions>(createEmptyActions())
  const previousCommandsRef = useRef<CommandState>(commandStateFromActions(createEmptyActions()))
  const queuedKeyboardCommandsRef = useRef<CommandState>(commandStateFromActions(createEmptyActions()))
  const actionsRef = useRef<InputActions>(createEmptyActions())
  const controllerRef = useRef<ControllerStatus>(emptyControllerStatus())
  const [controller, setController] = useState<ControllerStatus>(controllerRef.current)

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined
    }

    const publishActions = () => {
      const merged = mergeActions(keyboardStateRef.current.actions, gamepadActionsRef.current)
      actionsRef.current = withCommandEdges(merged, previousCommandsRef.current, queuedKeyboardCommandsRef.current)
      previousCommandsRef.current = commandStateFromActions(merged)
      queuedKeyboardCommandsRef.current = commandStateFromActions(createEmptyActions())
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyboardEvent(event)) {
        return
      }

      if (isMappedKeyboardCode(event.code)) {
        event.preventDefault()
      }
      if (event.repeat) {
        return
      }

      const command = keyboardCommandForCode(event.code)
      if (command) {
        queuedKeyboardCommandsRef.current = {
          ...queuedKeyboardCommandsRef.current,
          [command]: true,
        }
      }

      keyboardStateRef.current = keyboardReducer(keyboardStateRef.current, {
        code: event.code,
        pressed: true,
      })
    }
    const onKeyUp = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyboardEvent(event) && !keyboardStateRef.current.pressedKeys.has(event.code)) {
        return
      }

      if (isMappedKeyboardCode(event.code) && !shouldIgnoreKeyboardEvent(event)) {
        event.preventDefault()
      }

      keyboardStateRef.current = keyboardReducer(keyboardStateRef.current, {
        code: event.code,
        pressed: false,
      })
    }
    let focused = true
    let waitForNeutral = false
    const onFocus = () => {
      focused = true
    }
    const onBlur = () => {
      focused = false
      waitForNeutral = true
      gamepadActionsRef.current = createEmptyActions()
      keyboardStateRef.current = createKeyboardState()
      queuedKeyboardCommandsRef.current = commandStateFromActions(createEmptyActions())
      publishActions()
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)

    let frameId = 0
    const poll = () => {
      const getGamepads =
        typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
          ? () => navigator.getGamepads()
          : undefined
      const gamepad = pollFirstGamepad(getGamepads)

      const { actions, status } = gamepad
      const prior = controllerRef.current
      if (prior.connected && (!status.connected || prior.index !== status.index || prior.id !== status.id)) {
        waitForNeutral = true
      }
      if (focused && waitForNeutral && status.mapping === 'standard') {
        const { move, ...buttons } = actions
        waitForNeutral = Boolean(move.x || move.y || Object.values(buttons).some(Boolean))
      }
      gamepadActionsRef.current = focused && !waitForNeutral ? actions : createEmptyActions()
      publishActions()

      if (!sameStatus(controllerRef.current, gamepad.status)) {
        controllerRef.current = gamepad.status
        setController(gamepad.status)
      }

      frameId = window.requestAnimationFrame(poll)
    }

    frameId = window.requestAnimationFrame(poll)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
      window.cancelAnimationFrame(frameId)
    }
  }, [])

  return { actionsRef, controller }
}
