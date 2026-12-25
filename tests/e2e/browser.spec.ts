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
  await expect(page.locator('h2')).toHaveText('Niemand bleibt unter Tage')
  await click('brief')
  await expect(page.locator('h2')).toHaveText('Verlorener Außenposten')
  await expect(page.locator('.line b').first()).toHaveText('Kommandantin Voss')
  await click('launch')
  const hud = page.locator('#hud')
  await expect(hud).toContainText('Puls-Laser')
  const comms = page.locator('#comms')
  await expect(comms).toContainText('Kommandantin Voss')
  await page.keyboard.press('t')
  await expect(comms).toBeHidden()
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
  await click('back')
  await click('home')
  await click('chronicle')
  await click('chronicle-0')
  await expect(page.locator('article')).toContainText('Ich bin im Ohr, Falke 07.')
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

test('Editor übernimmt jedes Element und die Texte der Mission ohne Verlust', async ({ page }) => {
  for (const id of ['shaft', 'warden']) {
    const source = JSON.parse(await readFile(`public/levels/${id}.json`, 'utf8'))
    await page.goto('/editor.html')
    await page.locator('#import-file').setInputFiles(`public/levels/${id}.json`)
    await expect(page.locator('#entries')).toContainText(source.rooms[0].name)
    await page.evaluate(() => {
      const submit = () => document.querySelector<HTMLFormElement>('#details')!.requestSubmit()
      for (const tab of ['room', 'link', 'item', 'enemy']) {
        document.querySelector<HTMLElement>(`[data-tab="${tab}"]`)!.click()
        const count = document.querySelectorAll('[data-entry]').length
        for (let i = 0; i < count; i++) {
          document.querySelector<HTMLElement>(`[data-entry="${i}"]`)!.click()
          submit()
        }
      }
      document.querySelector<HTMLElement>('#metadata')!.click()
      submit()
    })
    const ready = page.waitForEvent('download')
    await page.locator('#export').click()
    expect(JSON.parse(await readFile(await (await ready).path(), 'utf8'))).toEqual(source)
  }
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
    await (await chooser).setFiles(pilotSaves + '/warden.json')
    await expect(page.locator('h2')).toHaveText('Hohe Warte', { timeout: 120_000 })
    await expect(page.locator('.tag')).toContainText('Kampagne abgeschlossen')
    await expect.poll(() => page.evaluate(() => document.pointerLockElement === null)).toBe(true)
    for (let i = 0; i < 6; i++) await click('epilogue-' + i)
    await expect(page.locator('h2')).toHaveText('Alles im Lot')
    await click('credits')
    await expect(page.locator('h2')).toHaveText('Abspann')
    await expect(page.locator('.names')).toContainText('Tomas Voss')
    expect(await page.evaluate(() => localStorage.getItem('astral.1.completed'))).toBe('1')
    expect(errors).toEqual([])
  })
}
