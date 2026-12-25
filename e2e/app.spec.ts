import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const grid = (page: Page) => page.getByRole('application')
const status = (page: Page) => page.locator('.status p')

async function newChart(page: Page) {
  await button(page, 'Progetti').click()
  await button(page, 'Nuovo schema').click()
}

/** Saves the recipe and returns its content. */
async function recipe(page: Page) {
  await button(page, 'Scarica').click()
  const download = page.waitForEvent('download')
  await button(page, 'Scarica ricetta').click()
  const file = await download
  const path = await file.path()
  await button(page, 'Chiudi').click()
  return { name: file.suggestedFilename(), path, data: JSON.parse(await readFile(path, 'utf8')) }
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  await page.goto('/')
  await expect(page.locator('[data-ready=true]')).toBeVisible()
})

test('drawing a yarn over explains the extra stitch, a decrease fixes it', async ({ page }) => {
  await newChart(page)
  await button(page, 'Trina').click()
  await page.getByRole('button', { name: 'Gettato' }).click()
  await grid(page).focus()
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter']) await page.keyboard.press(key)
  await expect(status(page)).toContainText('Ferro 2.')
  await page.getByRole('button', { name: '2 insieme a diritto (destra)' }).click()
  await grid(page).focus()
  for (const key of ['ArrowLeft', 'Enter']) await page.keyboard.press(key)
  await expect(status(page)).toContainText('Tutti i ferri tornano')
})

test('a drag is one undo step', async ({ page }) => {
  await newChart(page)
  const box = (await grid(page).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x - 60, y)
  await page.mouse.down()
  await page.mouse.move(x + 60, y, { steps: 4 })
  await page.mouse.up()
  const drawn = (await recipe(page)).data.rows.flat().filter((s: string) => s === 'p').length
  expect(drawn).toBeGreaterThan(2)
  await button(page, 'Annulla').click()
  await expect(button(page, 'Annulla')).toBeDisabled()
  expect((await recipe(page)).data.rows.flat()).not.toContain('p')
})

test('work survives a reload', async ({ page }) => {
  await button(page, 'Schemi pronti').click()
  await button(page, "Nido d'ape").click()
  await page.getByLabel('Nome del progetto').fill('Sciarpa di Natale')
  await page.waitForTimeout(700)
  await page.reload()
  await expect(page.getByLabel('Nome del progetto')).toHaveValue('Sciarpa di Natale')
})

test('a recipe travels between devices', async ({ page, browser }) => {
  await button(page, 'Schemi pronti').click()
  await button(page, 'Rombo aran').click()
  const saved = await recipe(page)
  expect(saved.name).toBe('rombo-aran.knit.json')

  const other = await (await browser.newContext({ locale: 'it-IT' })).newPage()
  await other.goto('http://localhost:4179/')
  await button(other, 'Progetti').click()
  await other.getByLabel('File della ricetta').setInputFiles(saved.path)
  await expect(other.getByLabel('Nome del progetto')).toHaveValue('Rombo aran')
  expect((await recipe(other)).data).toEqual(saved.data)
  await other.context().close()
})

test('a wrong file is explained and changes nothing', async ({ page }) => {
  await button(page, 'Progetti').click()
  await page.getByLabel('File della ricetta').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('ciao') })
  await expect(page.getByRole('alert')).toContainText('non è una ricetta')
})

test('image and PDF downloads are real files', async ({ page }) => {
  await button(page, 'Scarica').click()
  for (const [name, magic] of [['Scarica immagine', '\x89PNG'], ['Scarica PDF', '%PDF']] as const) {
    const download = page.waitForEvent('download')
    await button(page, name).click()
    const content = await readFile(await (await download).path())
    expect(content.subarray(0, 4).toString('latin1')).toBe(magic)
    expect(content.length).toBeGreaterThan(20_000)
  }
})

test('nothing is wider than the screen', async ({ page }) => {
  for (const name of [null, 'Schemi pronti', 'Progetti', 'Imposta', 'Scarica']) {
    if (name) await button(page, name).click()
    const overflow = await page.evaluate(() => {
      const root = document.querySelector('dialog') ?? document.documentElement
      return root.scrollWidth - root.clientWidth
    })
    expect(overflow, name ?? 'editor').toBeLessThanOrEqual(0)
    if (name) await button(page, 'Chiudi').click()
  }
})

test('works offline once visited', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.reload()
  await expect(grid(page)).toBeVisible()
})
