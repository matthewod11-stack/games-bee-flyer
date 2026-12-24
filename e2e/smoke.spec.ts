import { expect, test } from '@playwright/test'

test('loads start menu and controller setup', async ({ page, baseURL }) => {
  const title = page.waitForResponse((response) => response.url().endsWith('/morning.jpg'))
  await page.goto('./')
  const image = await title
  expect(image.url()).toBe(new URL('assets/first-light/morning.jpg', baseURL).href)
  expect(image.status()).toBe(200)
  expect(image.headers()['content-type']).toContain('image/jpeg')
  const dimensions = await page.evaluate(async (url) => {
    const rendered = getComputedStyle(document.querySelector('.menu-layer')!).backgroundImage
    if (!rendered.includes(url)) return [0, 0]
    const picture = new Image()
    picture.src = url
    await picture.decode()
    return [picture.naturalWidth, picture.naturalHeight]
  }, image.url())
  expect(dimensions).toEqual([1920, 1080])
  await test.info().attach('first-light-title', { body: await page.screenshot(), contentType: 'image/png' })

  await expect(page.getByRole('heading', { name: 'Bee Flyer' })).toBeVisible()
  await expect(page.getByText(/Fly out of the hive/)).toBeVisible()
  await page.getByRole('button', { name: 'Controller Setup' }).click()
  await expect(page.getByRole('heading', { name: 'Controller Setup' })).toBeVisible()
  await expect(page.getByText('8BitDo SN30 Pro setup')).toBeVisible()
})

test('starts the game and shows compact HUD', async ({ page }) => {
  await page.goto('./')

  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('canvas')).toBeVisible()
  await expect(page.getByLabel('Game HUD')).toBeVisible()
  await expect(page.getByText('Pollen 0/5')).toBeVisible()
  await expect(page.getByLabel('Pollen sense heat map')).toBeVisible()

  const canvasBox = await page.locator('canvas').boundingBox()
  expect(canvasBox?.width).toBeGreaterThan(300)
  expect(canvasBox?.height).toBeGreaterThan(300)

  const screenshot = await page.screenshot({ fullPage: true })
  test.info().attach('full-yard-visual-pass-gameplay.png', {
    body: screenshot,
    contentType: 'image/png',
  })
})

test('opens pause menu from gameplay', async ({ page }) => {
  await page.goto('./')

  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByLabel('Game HUD')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible()
})

for (const control of ['keyboard', 'simulated standard gamepad']) {
  test(`first flower with ${control}`, async ({ page, baseURL }) => {
    test.setTimeout(60000)
    const pad = control !== 'keyboard'
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    const assets = new Set<string>()
    page.on('response', (response) => {
      const url = new URL(response.url())
      if (
        url.origin !== new URL(baseURL!).origin ||
        (url.protocol !== 'blob:' && !url.href.startsWith(baseURL!)) ||
        response.status() >= 400
      )
        errors.push(response.url())
      if (url.pathname.includes('/assets/first-light/')) assets.add(url.pathname.split('/').at(-1)!)
    })
    if (pad) {
      await page.addInitScript(() => {
        const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0, touched: false }))
        const gamepad = { connected: true, id: 'Test pad', mapping: 'standard', index: 0, axes: [0, 0, 0, 0], buttons }
        Object.defineProperty(navigator, 'getGamepads', { value: () => [gamepad] })
      })
    }
    const button = (index: number, pressed: boolean) =>
      page.evaluate(
        ({ index, pressed }) => {
          Object.assign(navigator.getGamepads()[0]!.buttons[index], { pressed, value: Number(pressed) })
        },
        { index, pressed },
      )
    const move = (y: number) =>
      page.evaluate((y) => {
        Object.assign(navigator.getGamepads()[0]!.axes, { 1: y })
      }, y)

    await page.goto('./')
    await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeFocused()
    if (pad) await button(0, true)
    else await page.keyboard.press('Enter')
    await expect(page.getByLabel('Game HUD')).toBeVisible({ timeout: 15000 })
    if (pad) await button(0, false)
    const start = Date.now()
    if (pad) await move(-1)
    else await page.keyboard.down('w')
    // The one-second delivery can finish between backed-off locator polls.
    // Observe the same visible count on each frame before releasing thrust.
    await page.waitForFunction(
      () => {
        const counter = document.querySelector<HTMLElement>('.hud-pollen')
        return counter?.innerText === 'Pollen 1/5' && counter.checkVisibility({ visibilityProperty: true })
      },
      undefined,
      { polling: 'raf', timeout: 20000 },
    )
    const pickup = Date.now() - start
    if (pad) await move(0)
    else await page.keyboard.up('w')
    await expect(page.getByText('Score 100')).toBeVisible({ timeout: 15000 })
    console.log(control, 'pickup ms', pickup, 'first score ms', Date.now() - start)
    await expect(page.getByText('California poppy pollinated!')).toBeVisible()
    await expect(page.getByText('Pollen 0/5')).toBeVisible()
    if (pad) {
      await test.info().attach('first-delivery', { body: await page.screenshot(), contentType: 'image/png' })
      // Climb until the next pollen is below us, then descend back through the poppy.
      await button(7, true)
      await expect(page.locator('.delivery-prompt')).toHaveText(/^Dive · Pollen/)
      await button(7, false)
      await button(6, true)
      await page.waitForFunction(
        () => document.querySelector('.delivery-prompt')?.textContent === 'California poppy pollinated!',
        undefined,
        { timeout: 10000 },
      )
      await button(6, false)
      await button(9, true)
    } else await page.keyboard.press('Escape')
    await expect(page.getByRole('heading', { name: 'Paused' })).toBeVisible()
    if (pad) {
      await button(9, false)
      await button(13, true)
      await expect(page.getByRole('button', { name: 'Restart' })).toBeFocused()
      await button(13, false)
      await button(0, true)
    } else await page.getByRole('button', { name: 'Restart' }).click()
    await expect(page.getByText('Score 0')).toBeVisible()
    expect(errors).toEqual([])
    expect([...assets].sort()).toEqual([
      'bark_brown_02.jpg',
      'brick_villa_floor.jpg',
      'garden.glb',
      'morning.jpg',
      'reflections.jpg',
      'rough_wood.jpg',
      'sunlight.jpg',
      'weathered_brown_planks.jpg',
    ])
  })
}
