import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test('Kampagnenstart, Waffen, Karte, Pause, Speichern und Laden', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const click = (id: string) => page.locator('[data-id="' + id + '"]').click()
  await page.goto('/')
  await click('settings')
  await page.locator('select').selectOption('0')
  await click('back')
  await click('keys')
  await click('key-map')
  await page.keyboard.press('k')
  await click('back')
  await page.reload()
  await click('new')
  await click('start-0')
  const hud = page.locator('#hud')
  await expect(hud).toContainText('Puls-Laser')
  await page.keyboard.press('3')
  await expect(hud).toContainText('Gatling')
  await page.keyboard.press('k')
  await expect(page.locator('.astral-map')).toBeVisible()
  await page.keyboard.press('k')
  await expect(hud).toBeVisible()
  await page.keyboard.press('Escape')
  await click('save')
  await click('write-1')
  await click('home')
  await click('load')
  await click('read-1')
  await expect(hud).toBeVisible()
  await expect(hud).toContainText('Gatling')
  await page.keyboard.press('Escape')
  await click('settings')
  await expect(page.locator('select')).toHaveValue('0')
  expect(errors).toEqual([])
})
test('Editor importiert, ändert, widerruft und exportiert das Original', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/editor.html')
  await page.locator('#import-file').setInputFiles('public/levels/mine.json')
  await expect(page.locator('#entries')).toContainText(
    '' + JSON.parse(await readFile('public/levels/mine.json', 'utf8')).rooms[0].name,
  )
  await page.locator('#add').click()
  await page.locator('#undo').click()
  await expect(page.locator('#redo')).toBeEnabled()
  const ready = page.waitForEvent('download')
  await page.locator('#export').click()
  const file = await ready
  expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toEqual(
    JSON.parse(await readFile('public/levels/mine.json', 'utf8')),
  )
  expect(errors).toEqual([])
})

const pilotSaves = process.env.PILOT_SAVE_DIR
if (pilotSaves) {
  test('Spielstand vor dem letzten Ausgang importieren und den Abspann erreichen', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const click = (id: string) => page.locator('[data-id="' + id + '"]').click()
    await page.goto('/')
    await click('settings')
    await page.locator('select').selectOption('0')
    await click('back')
    await click('load')
    const chooser = page.waitForEvent('filechooser')
    await click('import')
    await (await chooser).setFiles(pilotSaves + '/singularity.json')
    await expect(page.locator('h2')).toHaveText('Kampagne abgeschlossen', { timeout: 120_000 })
    await expect.poll(() => page.evaluate(() => document.pointerLockElement === null)).toBe(true)
    await click('credits')
    await expect(page.locator('h2')).toHaveText('Abspann')
    expect(await page.evaluate(() => localStorage.getItem('astral.1.completed'))).toBe('1')
    expect(errors).toEqual([])
  })
}
