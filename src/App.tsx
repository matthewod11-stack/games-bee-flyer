import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createInitialGameState, setPaused, startGame } from './game/simulation'
import type { GameState } from './game/types'
import { useInput } from './input/useInput'
import { GameCanvas } from './scene/GameCanvas'
import { ControllerSetup } from './ui/ControllerSetup'
import { useFlightSound } from './scene/useFlightSound'
import { Hud } from './ui/Hud'
import { type GameOptions, OptionsMenu, PauseMenu, StartMenu } from './ui/Menus'

type MenuState = 'start' | 'playing' | 'paused' | 'controller-setup' | 'options'

const defaultOptions: GameOptions = {
  cameraSensitivity: 1,
  reducedMotion: false,
  volume: 0.8,
  debugHud: false,
}

function nextBackMenu(previousMenu: MenuState): MenuState {
  return previousMenu === 'playing' || previousMenu === 'paused' ? 'paused' : 'start'
}

function isTextEditingTarget(target: EventTarget): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return Boolean(
    target.closest(
      'textarea, [contenteditable="true"], input[type="email"], input[type="number"], input[type="password"], input[type="search"], input[type="tel"], input[type="text"], input[type="url"]',
    ),
  )
}

export function App() {
  const input = useInput()
  const [gameState, setGameState] = useState<GameState>(() => createInitialGameState())
  const [menu, setMenu] = useState<MenuState>('start')
  const [options, setOptions] = useState<GameOptions>(defaultOptions)
  useFlightSound(gameState, options.volume)
  const gameStateRef = useRef<GameState>(gameState)
  const menuRef = useRef<MenuState>('start')
  const previousMenuRef = useRef<MenuState>('start')
  const menuMoveYRef = useRef(0)

  const setMenuState = useCallback((nextMenu: MenuState) => {
    menuRef.current = nextMenu
    setMenu(nextMenu)
  }, [])

  const setGameStateRef = useCallback((nextState: GameState | ((current: GameState) => GameState)) => {
    setGameState((current) => {
      const resolved = typeof nextState === 'function' ? nextState(current) : nextState
      gameStateRef.current = resolved
      return resolved
    })
  }, [])

  const beginGame = useCallback(() => {
    const next = startGame(createInitialGameState())
    setGameStateRef(next)
    previousMenuRef.current = 'playing'
    setMenuState('playing')
  }, [setGameStateRef, setMenuState])

  const resumeGame = useCallback(() => {
    setGameStateRef((current) => ({ ...current, flow: 'playing' }))
    previousMenuRef.current = 'playing'
    setMenuState('playing')
  }, [setGameStateRef, setMenuState])

  const pauseGame = useCallback(() => {
    setGameStateRef((current) => setPaused(current, true))
    previousMenuRef.current = 'paused'
    setMenuState('paused')
  }, [setGameStateRef, setMenuState])

  const openControllerSetup = useCallback(() => {
    previousMenuRef.current = menuRef.current
    setMenuState('controller-setup')
  }, [setMenuState])

  const openOptions = useCallback(() => {
    previousMenuRef.current = menuRef.current
    setMenuState('options')
  }, [setMenuState])

  const closeSubmenu = useCallback(() => {
    setMenuState(nextBackMenu(previousMenuRef.current))
  }, [setMenuState])

  const handlePauseAction = useCallback(() => {
    const currentMenu = menuRef.current

    if (currentMenu === 'playing') {
      pauseGame()
      return
    }

    if (currentMenu === 'paused') {
      resumeGame()
    }
  }, [pauseGame, resumeGame])

  const handleSceneStateChange = useCallback(
    (next: GameState) => {
      // A render already in flight can publish after Pause has taken effect.
      if (next.flow === 'playing' && previousMenuRef.current === 'paused') return
      const previous = gameStateRef.current
      gameStateRef.current = next
      setGameState(next)

      if (next.flow === 'start') {
        previousMenuRef.current = 'start'
        setMenuState('start')
        return
      }

      if (next.flow === 'playing') {
        previousMenuRef.current = 'playing'
        setMenuState('playing')
        return
      }

      if (next.flow === 'paused') {
        if (previous.flow === 'paused' && (menuRef.current === 'controller-setup' || menuRef.current === 'options')) {
          return
        }

        previousMenuRef.current = 'paused'
        setMenuState('paused')
      }
    },
    [setMenuState],
  )

  const handleBackAction = useCallback(() => {
    const currentMenu = menuRef.current

    if (currentMenu === 'controller-setup' || currentMenu === 'options') {
      closeSubmenu()
    }
  }, [closeSubmenu])

  const focusMenuAction = useCallback((direction: 1 | -1) => {
    if (menuRef.current === 'playing') {
      return
    }

    const actions = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.menu-layer button:not(:disabled), .menu-layer a[href], .menu-layer input:not(:disabled)',
      ),
    )

    if (actions.length === 0) {
      return
    }

    const activeIndex = actions.findIndex((element) => element === document.activeElement)
    const nextIndex = activeIndex === -1 ? 0 : (activeIndex + direction + actions.length) % actions.length
    actions[nextIndex]?.focus()
  }, [])

  const adjustFocusedRange = useCallback((direction: 1 | -1) => {
    if (menuRef.current === 'playing' || !(document.activeElement instanceof HTMLInputElement)) {
      return false
    }

    const input = document.activeElement
    if (input.type !== 'range' || !input.closest('.menu-layer')) {
      return false
    }

    const step = Number(input.step) || 1
    const min = Number(input.min)
    const max = Number(input.max)
    const current = Number(input.value)
    const next = Math.max(
      Number.isFinite(min) ? min : -Infinity,
      Math.min(Number.isFinite(max) ? max : Infinity, current + direction * step),
    )

    if (input.name === 'camera-sensitivity') {
      setOptions((current) => ({ ...current, cameraSensitivity: next }))
      return true
    }

    if (input.name === 'volume') {
      setOptions((current) => ({ ...current, volume: next }))
      return true
    }

    return true
  }, [])

  const handleConfirmAction = useCallback(() => {
    if (menuRef.current === 'playing') {
      return
    }

    const active = document.activeElement

    if (active instanceof HTMLElement && active.closest('.menu-layer')) {
      active.click()
      return
    }

    if (menuRef.current === 'start') {
      beginGame()
      return
    }

    if (menuRef.current === 'paused') {
      resumeGame()
    }
  }, [beginGame, resumeGame])

  const handleStageKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (isTextEditingTarget(event.target)) {
        return
      }

      if (event.code === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        if (event.repeat) return
        if (menuRef.current === 'controller-setup' || menuRef.current === 'options') {
          handleBackAction()
        } else {
          handlePauseAction()
        }
      }

      if (event.code === 'Backspace') {
        event.preventDefault()
        handleBackAction()
      }
    },
    [handleBackAction, handlePauseAction],
  )

  useEffect(() => {
    let frameId = 0

    const tick = () => {
      const actions = input.actionsRef.current

      if (actions.pause) {
        handlePauseAction()
      }

      if (actions.back) {
        handleBackAction()
      }

      if (actions.confirm) {
        handleConfirmAction()
      }

      const menuMoveX = menuRef.current === 'playing' ? 0 : Math.sign(actions.move.x)
      if (menuMoveX !== 0) {
        adjustFocusedRange(menuMoveX > 0 ? 1 : -1)
      }

      const menuMoveY = menuRef.current === 'playing' ? 0 : Math.sign(actions.move.y)
      if (menuMoveY !== 0 && menuMoveYRef.current === 0) {
        focusMenuAction(menuMoveY > 0 ? -1 : 1)
      }
      menuMoveYRef.current = menuMoveY

      frameId = window.requestAnimationFrame(tick)
    }

    frameId = window.requestAnimationFrame(tick)

    return () => window.cancelAnimationFrame(frameId)
  }, [adjustFocusedRange, focusMenuAction, handleBackAction, handleConfirmAction, handlePauseAction, input.actionsRef])

  return (
    <main className="app-shell" aria-label="Bee Flyer">
      <section
        className={gameState.level.flight ? 'game-stage first-light' : 'game-stage'}
        aria-label="Bee Flyer game stage"
        onKeyDown={handleStageKeyDown}
      >
        <GameCanvas
          state={gameState}
          actionsRef={input.actionsRef}
          onStateChange={handleSceneStateChange}
          cameraSensitivity={options.cameraSensitivity}
          reducedMotion={options.reducedMotion}
          debug={options.debugHud}
        />

        {menu === 'playing' ? <Hud state={gameState} /> : null}

        {menu !== 'playing' ? (
          <div className="menu-layer">
            {menu === 'start' ? (
              <StartMenu
                launch={!!gameState.level.flight}
                onStart={beginGame}
                onControllerSetup={openControllerSetup}
                onOptions={openOptions}
              />
            ) : null}
            {menu === 'paused' ? (
              <PauseMenu
                onResume={resumeGame}
                onStart={beginGame}
                onControllerSetup={openControllerSetup}
                onOptions={openOptions}
              />
            ) : null}
            {menu === 'controller-setup' ? (
              <ControllerSetup controller={input.controller} onBack={closeSubmenu} />
            ) : null}
            {menu === 'options' ? (
              <OptionsMenu options={options} onOptionsChange={setOptions} onBack={closeSubmenu} />
            ) : null}
          </div>
        ) : null}
      </section>
    </main>
  )
}
