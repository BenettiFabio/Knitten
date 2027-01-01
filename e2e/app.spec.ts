import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** Small screens keep these behind the Menu button. */
async function menu(page: Page, name: string) {
  await page.locator('[data-ready=true]').waitFor()
  const opener = button(page, 'Menu')
  if (await opener.isVisible()) {
    await opener.click()
    await page.getByRole('dialog', { name: 'Menu' }).getByText(name, { exact: true }).click()
  } else await button(page, name).click()
}
/** A busy computer can take longer to start the app than an expectation waits. */
const isReady = (page: Page) => page.locator('[data-ready=true]').waitFor({ timeout: 20_000 })
const grid = (page: Page) => page.getByRole('application')
const status = (page: Page) => page.locator('.status p')

async function newChart(page: Page) {
  await menu(page, 'Progetti')
  await button(page, 'Nuovo schema').click()
}

/** Saves the recipe and returns its content. */
async function recipe(page: Page) {
  await menu(page, 'Scarica')
  const download = page.waitForEvent('download')
  await button(page, 'Scarica ricetta').click()
  const file = await download
  const path = await file.path()
  await button(page, 'Chiudi').click()
  return { name: file.suggestedFilename(), path, data: JSON.parse(await readFile(path, 'utf8')) }
}

/** Waits until something with this name has really been written to the device. */
async function waitUntilSaved(page: Page, store: 'projects' | 'motifs' | 'patterns', name: string) {
  await expect
    .poll(() =>
      page.evaluate(
        (from) =>
          new Promise<string[]>((resolve, reject) => {
            const request = indexedDB.open('knitting-project')
            request.onerror = () => reject(request.error)
            request.onsuccess = () => {
              const all = request.result.transaction(from).objectStore(from).getAll()
              all.onsuccess = () => {
                request.result.close()
                resolve(all.result.map((v: { name: string }) => v.name))
              }
            }
          }),
        store,
      ),
    )
    .toContain(name)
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
  await menu(page, 'Schemi pronti')
  await button(page, "Nido d'ape").click()
  await page.getByLabel('Nome del progetto').fill('Sciarpa di Natale')
  await waitUntilSaved(page, 'projects', 'Sciarpa di Natale')
  await page.reload()
  await expect(page.getByLabel('Nome del progetto')).toHaveValue('Sciarpa di Natale')
})

test('a recipe travels between devices', async ({ page, browser }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Rombo aran').click()
  const saved = await recipe(page)
  expect(saved.name).toBe('rombo-aran.knit.json')

  const other = await (await browser.newContext({ locale: 'it-IT' })).newPage()
  await other.goto('http://localhost:4179/')
  await menu(other, 'Progetti')
  await other.getByLabel('File della ricetta').setInputFiles(saved.path)
  await expect(other.getByLabel('Nome del progetto')).toHaveValue('Rombo aran')
  expect((await recipe(other)).data).toEqual(saved.data)
  await other.context().close()
})

test('a wrong file is explained and changes nothing', async ({ page }) => {
  await menu(page, 'Progetti')
  await page.getByLabel('File della ricetta').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('ciao') })
  await expect(page.getByRole('alert')).toContainText('non è una ricetta')
})

test('image and PDF downloads are real files', async ({ page }) => {
  await menu(page, 'Scarica')
  for (const [name, magic] of [['Scarica immagine', '\x89PNG'], ['Scarica PDF', '%PDF']] as const) {
    const download = page.waitForEvent('download')
    await button(page, name).click()
    const content = await readFile(await (await download).path())
    expect(content.subarray(0, 4).toString('latin1')).toBe(magic)
    expect(content.length).toBeGreaterThan(20_000)
  }
})

test('downloads work when the site is out of reach or was just updated', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'it-IT', serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.goto('http://localhost:4179/')
  await expect(page.locator('[data-ready=true]')).toBeVisible()
  await context.route('**/*', (route) => route.abort())
  await menu(page, 'Scarica')
  for (const what of ['immagine', 'PDF']) {
    const download = page.waitForEvent('download')
    await button(page, `Scarica ${what}`).click()
    expect((await readFile(await (await download).path())).length).toBeGreaterThan(20_000)
  }
  await context.close()
})

test('a phone short of memory still gets a smaller image', async ({ page }) => {
  await page.evaluate(() => {
    const real = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (done, ...rest) {
      if (this.width * this.height > 2.6e6) done(null)
      else real.call(this, done, ...rest)
    }
  })
  await menu(page, 'Imposta')
  for (const side of ['Maglie', 'Ferri']) {
    await page.getByLabel(side, { exact: true }).fill('120')
    await page.getByLabel(side, { exact: true }).press('Enter')
  }
  await button(page, 'Chiudi').click()
  await menu(page, 'Scarica')
  const download = page.waitForEvent('download')
  await button(page, 'Scarica immagine').click()
  expect((await download).suggestedFilename()).toMatch(/png$/)
})

test('crochet: draw, read, work, and go back to knitting', async ({ page, browser }) => {
  await menu(page, 'Progetti')
  await button(page, 'Nuovo a uncinetto').click()
  await expect(status(page)).toContainText('Tutte le righe tornano')
  await expect(button(page, 'Disegna sul tessuto')).toHaveCount(0)
  await expect(button(page, 'Traforo')).toBeVisible()
  await grid(page).focus()
  for (const key of ['ArrowDown', 'Enter']) await page.keyboard.press(key)
  await button(page, 'Altri').click()
  await button(page, 'Aumento a maglia bassa').click()
  await grid(page).focus()
  for (const key of ['ArrowDown', 'ArrowUp', 'Enter']) await page.keyboard.press(key)
  await expect(status(page)).toContainText('Riga 3. La riga sotto ha 21 maglie')
  await button(page, 'Annulla').click()

  const saved = await recipe(page)
  expect(saved.data).toMatchObject({ schemaVersion: 3, craft: 'crochet' })
  expect(saved.data.rows[0][19]).toBe('dc')
  await menu(page, 'Lavora')
  await expect(page.locator('.row-text')).toContainText('Avvia 23 catenelle')
  await button(page, 'Riga fatta').click()
  await expect(page.locator('.row-text')).toContainText('1 catenella, 20 maglie basse')
  await button(page, 'Esci').click()
  await menu(page, 'Scarica')
  const download = page.waitForEvent('download')
  await button(page, 'Scarica PDF').click()
  expect((await readFile(await (await download).path())).subarray(0, 4).toString()).toBe('%PDF')
  await button(page, 'Chiudi').click()

  await menu(page, 'Schemi pronti')
  await expect(button(page, 'A uncinetto')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Ventagli').click()
  await menu(page, 'Schemi pronti')
  await button(page, 'Ai ferri').click()
  await button(page, 'Rombo aran').click()
  await expect(button(page, 'Trecce')).toBeVisible()
  await expect(button(page, 'Disegna sul tessuto')).toBeVisible()
  await grid(page).focus()
  for (const key of ['ArrowDown', 'Enter']) await page.keyboard.press(key)
  expect((await recipe(page)).data.craft).toBeUndefined()

  const other = await (await browser.newContext({ locale: 'it-IT' })).newPage()
  await other.goto('http://localhost:4179/')
  await menu(other, 'Progetti')
  await other.getByLabel('File della ricetta').setInputFiles(saved.path)
  await expect(status(other)).toContainText('Tutte le righe tornano')
  await other.context().close()
})

test('a photo can become a crochet chart', async ({ page }) => {
  await menu(page, 'Progetti')
  await button(page, 'Da una foto').click()
  await page.getByLabel('Foto', { exact: true }).setInputFiles(await catPhoto(page))
  await page.getByLabel('A uncinetto, a maglia bassa').check()
  await expect(page.getByRole('dialog')).toContainText('42 righe')
  await button(page, 'Crea un nuovo schema').click()
  const { data } = await recipe(page)
  expect(data.craft).toBe('crochet')
  expect(new Set(data.rows.flat())).toEqual(new Set(['sc']))
})

test('the guide opens from the question mark, one topic at a time', async ({ page }) => {
  await menu(page, 'Guida')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Il tessuto si aggiorna da solo', { exact: false })).toBeVisible()
  await expect(dialog.getByText('fa tornare le parti tolte')).toBeHidden()
  await dialog.getByText('Da una foto', { exact: true }).first().click()
  await expect(dialog.getByText('fa tornare le parti tolte')).toBeVisible()
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)
  await expect(dialog).not.toContainText('**')
  await expect(dialog).not.toContainText('npm')
})

/** What the share window offers to copy. */
async function linkFrom(page: Page, who: string) {
  await menu(page, 'Condividi')
  await page.getByLabel(who).check()
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => void ((window as { copied?: string }).copied = t) } })
  })
  await button(page, 'Copia il link').click()
  await expect(page.getByRole('dialog')).toContainText('Link copiato')
  const link = await page.evaluate(() => (window as { copied?: string }).copied!)
  await button(page, 'Chiudi').click()
  return link
}

test('a link moves the work to another device and back', async ({ page, browser }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Gattini').click()
  await menu(page, 'Lavora')
  await button(page, 'Ferro fatto').click()
  await button(page, 'Esci').click()
  await menu(page, 'Condividi')
  await expect(page.getByRole('img', { name: 'Codice QR con lo schema' })).toBeVisible()
  await button(page, 'Chiudi').click()
  const link = await linkFrom(page, 'Per me')

  const context = await browser.newContext({ locale: 'it-IT' })
  const other = await context.newPage()
  await other.goto(link)
  await isReady(other)
  await expect(other.getByRole('dialog')).toContainText('Gattini')
  expect(new URL(other.url()).hash).toBe('')
  await button(other, 'Aggiungi ai miei progetti').click()
  await menu(other, 'Lavora')
  await expect(other.getByRole('heading', { level: 2 })).toContainText('Ferro 2')
  await button(other, 'Ferro fatto').click()
  await button(other, 'Esci').click()
  const back = await linkFrom(other, 'Per me')

  // The first device already has it: the newer copy takes its place, without a duplicate.
  await page.evaluate((address) => void (location.hash = new URL(address).hash), back)
  await expect(page.getByRole('dialog')).toContainText('Quello del link è più recente')
  await button(page, 'Sostituisci il mio').click()
  await menu(page, 'Lavora')
  await expect(page.getByRole('heading', { level: 2 })).toContainText('Ferro 3')
  await button(page, 'Esci').click()
  await menu(page, 'Progetti')
  await expect(page.locator('.project strong', { hasText: 'Gattini' })).toHaveCount(1)
  // The old link, opened again by mistake, does not win by default.
  await button(page, 'Apri un link').click()
  await page.getByLabel('Incolla qui il link ricevuto').fill(link)
  await button(page, 'Apri').click()
  await expect(page.getByRole('dialog')).toContainText('è più recente')
  await button(page, 'Tieni tutti e due').click()
  await expect(page.getByLabel('Nome del progetto')).toHaveValue('Gattini (copia)')
  await context.close()
})

test('a link for others starts from the beginning, a broken one is explained', async ({ page, browser }) => {
  await menu(page, 'Lavora')
  await button(page, 'Ferro fatto').click()
  await button(page, 'Esci').click()
  const link = await linkFrom(page, 'Per un’altra persona')
  const context = await browser.newContext({ locale: 'it-IT' })
  const other = await context.newPage()
  await other.goto(link.slice(0, -30))
  await isReady(other)
  await expect(other.getByRole('alert')).toContainText('incompleto')
  await button(other, 'Chiudi').click()
  await other.evaluate((address) => void (location.hash = new URL(address).hash), link)
  await button(other, 'Aggiungi ai miei progetti').click()
  await menu(other, 'Lavora')
  await expect(other.getByRole('heading', { level: 2 })).toContainText('Ferro 1')
  await context.close()
})

test('on a phone no button sits between fabric and chart', async ({ page }) => {
  test.skip(page.viewportSize()!.width >= 900, 'side by side on a laptop')
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!
  const [tools, fabric, chart] = [await box('.fabric-tools'), await box('.fabric-box'), await box('.chart-pane')]
  expect(Math.abs(tools.y + tools.height - fabric.y)).toBeLessThanOrEqual(1)
  expect(Math.abs(fabric.y + fabric.height - chart.y)).toBeLessThanOrEqual(1)
})

test('nothing is wider than the screen', async ({ page }) => {
  for (const name of [null, 'Schemi pronti', 'Progetti', 'Imposta', 'Capi', 'Cerchi', 'Condividi', 'Guida', 'Scarica']) {
    if (name) await menu(page, name)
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

test('jacquard: several yarns, a stamped cat, and the recipe keeps them', async ({ page }) => {
  await newChart(page)
  await button(page, 'Colori').click()
  await button(page, 'Aggiungi filo').click()
  await grid(page).focus()
  for (const key of ['ArrowDown', 'Enter', 'ArrowLeft']) await page.keyboard.press(key)
  await button(page, 'Filo 2').click()
  await grid(page).focus()
  await page.keyboard.press('Enter')
  const { data } = await recipe(page)
  expect(data.accents).toHaveLength(2)
  expect(data.colors[0].slice(-3)).toEqual([0, 1, 2])

  await button(page, 'Figure').click()
  await button(page, 'Gatto seduto').click()
  await grid(page).click()
  const stamped = await recipe(page)
  expect(stamped.data.colors.flat().filter((c: number) => c > 0).length).toBeGreaterThan(50)
  await button(page, 'Annulla').click()
  expect((await recipe(page)).data.colors).toEqual(data.colors)

  await menu(page, 'Progetti')
  await page.getByLabel('File della ricetta').setInputFiles(stamped.path)
  await expect(button(page, 'Filo 3')).toBeVisible()
  expect((await recipe(page)).data).toEqual(stamped.data)
})

test('the chosen theme is remembered and readable in every mood', async ({ page }) => {
  await menu(page, 'Imposta')
  for (const mood of ['Frutti di bosco', 'Bosco', 'Mare', 'Lavanda', 'Miele', 'Ardesia']) {
    await page.getByRole('radio', { name: mood, exact: true }).check({ force: true })
    for (const mode of ['Chiaro', 'Scuro']) {
      await page.getByRole('radio', { name: mode, exact: true }).check()
      const worst = await page.evaluate(() => {
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        const probe = document.body.appendChild(document.createElement('i'))
        const luminance = (token: string) => {
          probe.style.color = `var(${token})`
          ctx.fillStyle = getComputedStyle(probe).color
          ctx.fillRect(0, 0, 1, 1)
          const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
        }
        const pairs = [['--ink', '--ground'], ['--ink', '--raised'], ['--ink', '--paper'], ['--muted', '--ground'], ['--muted', '--raised'], ['--on-berry', '--berry-soft'], ['--on-accent', '--accent'], ['--alert', '--alert-ground']]
        const ratios = pairs.map(([a, b]) => {
          const [x, y] = [luminance(a!), luminance(b!)]
          return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
        })
        probe.remove()
        return Math.min(...ratios)
      })
      expect(worst, `${mood} ${mode}`).toBeGreaterThanOrEqual(4.5)
    }
  }
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-mood', 'slate')
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
})

/** Moves the grid cursor to row 1, stitch 1, wherever the mouse left it. */
async function goToCorner(page: Page) {
  await grid(page).focus()
  for (let i = 0; i < 40; i++) await page.keyboard.press(i % 2 ? 'ArrowDown' : 'ArrowRight')
}

/** Selects cells with the keyboard, starting from row 1, stitch 1 and growing up and left. */
async function selectArea(page: Page, width: number, height: number) {
  await button(page, 'Seleziona').click()
  await goToCorner(page)
  for (let i = 1; i < width; i++) await page.keyboard.press('Shift+ArrowLeft')
  for (let i = 1; i < height; i++) await page.keyboard.press('Shift+ArrowUp')
  await expect(page.getByText(`Selezionati: ${width} × ${height}`)).toBeVisible()
}

test('copy a cable into another project, mirrored', async ({ page }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Treccia 2/2 a destra').click()
  const rows = (await recipe(page)).data.rows as string[][]
  await selectArea(page, rows[0]!.length, 4)
  await button(page, 'Specchia').click()
  await button(page, 'Copia').click()
  await newChart(page)
  await button(page, 'Seleziona').click()
  await button(page, 'Incolla').click()
  await goToCorner(page)
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowLeft')
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  const flat = (await recipe(page)).data.rows.flat()
  expect(flat).toContain('2/2 LC')
  expect(flat).not.toContain('2/2 RC')
  await expect(status(page)).toContainText('Tutti i ferri tornano')
})

test('a drawing moves with its area, by keys or dragging, and undo puts it back', async ({ page }) => {
  await newChart(page)
  await button(page, 'Rovescio').click()
  await goToCorner(page)
  await page.keyboard.press('Enter')
  // Something else on the way, that must survive.
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  const purls = async () =>
    ((await recipe(page)).data.rows as string[][]).flatMap((row, r) => row.flatMap((id, c) => (id === 'p' ? [[r, c]] : [])))
  expect(await purls()).toEqual([[0, 17], [0, 19]])

  await selectArea(page, 1, 1)
  await button(page, 'Sposta area').click()
  await grid(page).focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  expect(await purls()).toEqual([[0, 16], [0, 17]])

  // Dragging keeps moving the same piece: five cells or so up and left.
  const box = (await grid(page).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 60, y - 60, { steps: 6 })
  await page.mouse.up()
  const after = await purls()
  expect(after).toHaveLength(2)
  expect(after[0]).toEqual([0, 17])
  expect(after[1]![0]).toBeGreaterThan(0)
  expect(after[1]![1]).toBeLessThan(16)

  await button(page, 'Annulla').click()
  expect(await purls()).toEqual([[0, 17], [0, 19]])
  // The frame went back too: moving again takes the same stitch.
  await grid(page).focus()
  await page.keyboard.press('ArrowUp')
  expect(await purls()).toEqual([[0, 17], [1, 19]])
})

test('motifs are found by kind, and the new stitches reach the instructions', async ({ page }) => {
  await newChart(page)
  await button(page, 'Figure').click()
  await button(page, 'Animali').click()
  await expect(button(page, 'Gatto seduto')).toBeHidden()
  await button(page, 'Renna').click()
  await expect(button(page, 'Renna')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Tutte').click()
  await expect(button(page, 'Gatto seduto')).toHaveCount(1)
  await button(page, 'Altri').click()
  await button(page, 'Aumento doppio, da 1 maglia a 3').click()
  await goToCorner(page)
  await page.keyboard.press('Enter')
  await expect(status(page)).toContainText('Ferro 2.')
  await menu(page, 'Lavora')
  await expect(page.getByText('aumento doppio (diritto, gettato, diritto)').first()).toBeVisible()
})

test('an own motif is kept, and the repeat frame reaches the recipe', async ({ page }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Gattini').click()
  await expect(status(page)).toContainText('Fili lunghi sul retro')
  await selectArea(page, 12, 10)
  await button(page, 'Segna ripetizione').click()
  expect((await recipe(page)).data.repeat).toMatchObject({ row: 0, width: 12, height: 10 })
  await button(page, 'Crea figura').click()
  await page.getByLabel('Nome della figura').fill('Mezzo micio')
  await button(page, 'Salva figura').click()
  await expect(button(page, 'Mezzo micio')).toHaveAttribute('aria-pressed', 'true')
  await waitUntilSaved(page, 'motifs', 'Mezzo micio')
  await page.reload()
  await button(page, 'Figure').click()
  await button(page, 'Mezzo micio').click()
  await button(page, 'Elimina figura').click()
  await expect(button(page, 'Mezzo micio')).toBeHidden()
})

test('projects saved by the previous version are still there', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'it-IT' })
  const page = await context.newPage()
  // Any page of the same origin that does not start the app.
  await page.goto('http://localhost:4179/icon.svg')
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('knitting-project', 1)
        request.onerror = () => reject(request.error)
        request.onupgradeneeded = () => request.result.createObjectStore('projects', { keyPath: 'id' })
        request.onsuccess = () => {
          const t = request.result.transaction('projects', 'readwrite')
          t.objectStore('projects').put({ id: 'a', name: 'Vecchio amico', color: '#b8233f', updatedAt: 1, chart: { construction: 'flat', rows: [['k', 'p']] } })
          t.oncomplete = () => {
            request.result.close()
            resolve()
          }
        }
      }),
  )
  await page.goto('http://localhost:4179/')
  await expect(page.getByLabel('Nome del progetto')).toHaveValue('Vecchio amico')
  await context.close()
})

/** Real touches, through the browser's own input pipeline. */
async function touch(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: [number, number][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
  const box = (await grid(page).boundingBox())!
  return { send, x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('one finger draws, two fingers move the chart without drawing', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone')
  await newChart(page)
  const { send, x, y } = await touch(page)
  const drawn = async () => (await recipe(page)).data.rows.flat().filter((s: string) => s === 'p').length

  // The first finger lands, slides enough to draw, then the second one arrives.
  await send('touchStart', [x - 30, y])
  await send('touchMove', [x - 10, y])
  await send('touchStart', [x - 10, y], [x + 50, y])
  const before = await grid(page).screenshot()
  for (let i = 1; i <= 10; i++) await send('touchMove', [x - 10 + i * 5, y + i * 5], [x + 50 + i * 5, y + i * 5])
  await send('touchEnd')
  expect((await grid(page).screenshot()).equals(before)).toBe(false)
  await expect(button(page, 'Annulla')).toBeDisabled()
  expect(await drawn()).toBe(0)

  // Same cell, 50 px further: the chart followed both fingers by exactly that much.
  await send('touchStart', [x, y])
  await send('touchEnd')
  expect(await drawn()).toBe(1)
  const moved = (await recipe(page)).data.rows as string[][]
  await button(page, 'Annulla').click()
  await button(page, 'Adatta allo schermo').click()
  await send('touchStart', [x - 50, y - 50])
  await send('touchEnd')
  expect((await recipe(page)).data.rows).toEqual(moved)

  await send('touchStart', [x - 40, y])
  for (let i = 1; i <= 8; i++) await send('touchMove', [x - 40 + i * 10, y])
  await send('touchEnd')
  expect(await drawn()).toBeGreaterThan(3)
})

test('a finger moves the selected area, two fingers only move the chart', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone')
  await newChart(page)
  const { send, x, y } = await touch(page)
  await button(page, 'Rovescio').click()
  await send('touchStart', [x, y])
  await send('touchEnd')
  const drawn = (await recipe(page)).data.rows as string[][]
  await button(page, 'Seleziona').click()
  // Wide enough to hold the stitch even if the panes changed height.
  await send('touchStart', [x - 45, y - 45])
  await send('touchMove', [x + 45, y + 45])
  await send('touchEnd')
  await button(page, 'Sposta area').click()

  await send('touchStart', [x, y])
  await send('touchMove', [x + 40, y])
  await send('touchStart', [x + 40, y], [x - 40, y])
  await send('touchEnd')
  expect((await recipe(page)).data.rows).toEqual(drawn)

  await send('touchStart', [x, y])
  for (let i = 1; i <= 8; i++) await send('touchMove', [x + i * 5, y])
  await send('touchEnd')
  const moved = (await recipe(page)).data.rows as string[][]
  expect(moved).not.toEqual(drawn)
  expect(moved.flat().filter((s) => s === 'p')).toHaveLength(1)
})

test('the wide view gives room to draw and brings everything back', async ({ page }) => {
  await newChart(page)
  const area = async () => {
    const b = (await grid(page).boundingBox())!
    return b.width * b.height
  }
  const small = await area()
  await button(page, 'Schema a tutto schermo').click()
  await expect(page.getByLabel('Tessuto', { exact: true })).toBeHidden()
  await expect.poll(area).toBeGreaterThan(small * 1.6)
  const drawer = page.locator('.drawer-toggle')
  if (await drawer.isVisible()) {
    await expect(button(page, 'Diritto')).toBeHidden()
    await drawer.click()
  }
  await button(page, 'Colori').click()
  await button(page, 'Filo 2').click()
  await grid(page).click()
  await button(page, 'Annulla').click()
  await button(page, 'Ripristina').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  await button(page, 'Mostra menu e tessuto').click()
  await expect(page.getByLabel('Tessuto', { exact: true })).toBeVisible()
  expect((await recipe(page)).data.colors.flat().filter((c: number) => c > 0)).toHaveLength(1)
})

test('drawing on the fabric writes the chart', async ({ page }) => {
  await newChart(page)
  await button(page, 'Disegna sul tessuto').click()
  await button(page, 'Foro').click()
  const box = (await grid(page).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  const rows = async () => (await recipe(page)).data.rows as string[][]
  const count = (all: string[][], id: string) => all.flat().filter((s) => s === id).length

  // A hole brings its decrease along, and closes with it.
  await page.mouse.click(x, y)
  const open = await rows()
  expect([count(open, 'yo'), count(open, 'k2tog')]).toEqual([1, 1])
  await expect(status(page)).toContainText('Tutti i ferri tornano')
  await page.mouse.click(x, y)
  expect(count(await rows(), 'k')).toBe(open.flat().length)

  // A strand follows the drag; the count stays right.
  await button(page, 'Corda').click()
  await page.mouse.move(x - 30, y + 45)
  await page.mouse.down()
  await page.mouse.move(x + 20, y - 45, { steps: 12 })
  await page.mouse.up()
  const rope = (await rows()).flat()
  expect(rope.some((s) => /^2\/[12] RPC$/.test(s))).toBe(true)
  await expect(status(page)).toContainText('Tutti i ferri tornano')
  await button(page, 'Annulla').click()
  expect((await rows()).flat()).not.toContain('p')

  // What cannot be knitted is explained and left alone.
  await page.mouse.click(x, y)
  await expect(status(page)).toContainText('Trascina in su o in giù')

  // With the keyboard: Enter where it starts, Enter where it ends.
  await button(page, 'Treccia a sinistra').click()
  await grid(page).focus()
  for (let i = 0; i < 40; i++) await page.keyboard.press(i % 2 ? 'ArrowDown' : 'ArrowRight')
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  for (let i = 0; i < 11; i++) await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  expect(count(await rows(), '2/2 LC')).toBeGreaterThanOrEqual(2)

  await button(page, 'Torna allo schema').click()
  await expect(button(page, 'Trecce')).toBeVisible()
})

test('a finger draws a strand on the fabric, two fingers still only move', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone')
  await newChart(page)
  await button(page, 'Disegna sul tessuto').click()
  await button(page, 'Corda').click()
  await button(page, 'Schema a tutto schermo').click()
  const { send, x, y } = await touch(page)
  await send('touchStart', [x - 40, y + 60])
  for (let i = 1; i <= 5; i++) await send('touchMove', [x - 40, y + 60 - i * 10])
  await send('touchStart', [x - 40, y + 10], [x + 40, y])
  await send('touchEnd')
  await expect(button(page, 'Annulla')).toBeDisabled()
  await send('touchStart', [x, y + 60])
  for (let i = 1; i <= 12; i++) await send('touchMove', [x, y + 60 - i * 10])
  await send('touchEnd')
  await button(page, 'Mostra menu e tessuto').click()
  const { data } = await recipe(page)
  expect(data.rows.filter((r: string[]) => r.join(' ').includes('p k k p')).length).toBeGreaterThan(4)
})

test('knitting along: the row counter remembers the place', async ({ page }) => {
  await menu(page, 'Lavora')
  const panel = page.getByLabel('Lavoro in corso')
  await expect(panel).toContainText('Ferro 1 di 12')
  await expect(panel).toContainText('Diritto del lavoro')
  await button(page, 'Ferro fatto').click()
  await expect(panel).toContainText('20 rovesci')
  await button(page, 'Ferro fatto').click()
  await button(page, 'Indietro').click()
  await expect(panel).toContainText('Ferro 2 di 12')
  // Dragging the chart moves it, and never draws.
  const box = (await grid(page).boundingBox())!
  await page.mouse.move(box.x + 150, box.y + 60)
  await page.mouse.down()
  await page.mouse.move(box.x + 100, box.y + 80, { steps: 3 })
  await page.mouse.up()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const request = indexedDB.open('knitting-project')
            request.onsuccess = () => {
              const all = request.result.transaction('projects').objectStore('projects').getAll()
              all.onsuccess = () => {
                request.result.close()
                resolve(all.result[0]?.progress?.row)
              }
            }
          }),
      ),
    )
    .toBe(1)
  await page.reload()
  await expect(button(page, 'Annulla')).toBeDisabled()
  await menu(page, 'Lavora')
  await expect(panel).toContainText('Ferro 2 di 12')
  for (let i = 0; i < 10; i++) await button(page, 'Ferro fatto').click()
  await button(page, 'Fatto, ripeti da 1').click()
  await expect(panel).toContainText('Ripetizione 2')
  await button(page, 'Tutte le istruzioni').click()
  await expect(page.getByRole('dialog')).toContainText('Avvia 20 maglie')
  await expect(page.getByRole('dialog')).toContainText('accavallata semplice: passa 1 maglia')
  await button(page, 'Chiudi').click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  await button(page, 'Esci').click()
  await expect(button(page, 'Disegna')).toBeVisible()
})

test('a swatch gives sizes in centimetres', async ({ page }) => {
  await menu(page, 'Capi')
  await button(page, 'Inserisci il campione').click()
  const stitches = page.getByLabel('Maglie in 10 cm', { exact: true })
  await stitches.fill('20')
  await stitches.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('10 cm di larghezza')
  await expect(page.getByRole('dialog')).toContainText('Avvia 60 maglie')
  await button(page, 'Chiudi').click()
  expect((await recipe(page)).data.gauge).toEqual({ stitches: 20, rows: 30 })
})

test('a sweater in size, its yarn and the notes travel with the recipe', async ({ page, browser }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Zigzag a tre colori').click()
  await menu(page, 'Capi')
  await button(page, 'Inserisci il campione').click()
  await button(page, 'Maglione').click()
  await button(page, 'L').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Maniche, due uguali')
  await button(page, 'Inserisci il peso').click()
  await expect(page.locator('.needs li')).toHaveCount(3)
  await expect(page.locator('.needs')).toContainText(/Filo 3: circa \d+ g, \d+ gomitoli da 50 g/)
  await page.getByText('Cambia le misure').click()
  const depth = page.getByLabel('Profondità scollo', { exact: true })
  await depth.fill('25')
  await depth.press('Enter')
  await expect(page.getByRole('alert')).toContainText('scollo è più profondo')
  await depth.fill('9')
  await depth.press('Enter')
  await page.getByLabel('Note').fill('Per la nonna, ferri 4')
  expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)
  await button(page, 'Chiudi').click()
  const saved = await recipe(page)
  expect(saved.data).toMatchObject({ notes: 'Per la nonna, ferri 4', plan: { kind: 'sweater', sizes: { chest: 104, neckDepth: 9 } }, yarn: { ball: 50 } })

  const other = await (await browser.newContext({ locale: 'it-IT' })).newPage()
  await other.goto('http://localhost:4179/')
  await menu(other, 'Progetti')
  await other.getByLabel('File della ricetta').setInputFiles(saved.path)
  await menu(other, 'Capi')
  await expect(other.getByLabel('Note')).toHaveValue('Per la nonna, ferri 4')
  await expect(other.getByRole('dialog')).toContainText('Maniche, due uguali')
  await other.context().close()
})

test('export everything, then find it on another device', async ({ page, browser }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Gattini').click()
  await menu(page, 'Schemi pronti')
  await button(page, 'Rombo aran').click()
  await menu(page, 'Progetti')
  const download = page.waitForEvent('download')
  await button(page, 'Esporta tutto').click()
  const path = await (await download).path()

  const other = await (await browser.newContext({ locale: 'it-IT' })).newPage()
  await other.goto('http://localhost:4179/')
  await menu(other, 'Progetti')
  await other.getByLabel('File della ricetta').setInputFiles(path)
  await expect(other.locator('.notice')).toContainText('Progetti aggiunti: 2')
  await expect(other.locator('.project strong')).toContainText(['Rombo aran', 'Gattini'])
  await other.getByLabel('File della ricetta').setInputFiles(path)
  await expect(other.locator('.notice')).toContainText('Progetti che avevi già: 2')
  await other.context().close()
})

test('an own pattern stays after its project, and travels with the backup', async ({ page, browser }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Rombo aran').click()
  await page.getByLabel('Nome del progetto').fill('Il mio rombo')
  await menu(page, 'Schemi pronti')
  await button(page, 'Salva tra i miei schemi').click()
  await button(page, 'Salva tra i miei schemi').click()
  await expect(page.getByText('c’è già')).toBeVisible()
  await expect(button(page, 'Il mio rombo')).toHaveCount(1)
  await button(page, 'Chiudi').click()
  const rows = (await recipe(page)).data.rows
  await waitUntilSaved(page, 'patterns', 'Il mio rombo')
  await page.reload()
  await menu(page, 'Progetti')
  const download = page.waitForEvent('download')
  await button(page, 'Esporta tutto').click()
  const path = await (await download).path()

  const other = await (await browser.newContext({ locale: 'it-IT' })).newPage()
  await other.goto('http://localhost:4179/')
  await menu(other, 'Progetti')
  await other.getByLabel('File della ricetta').setInputFiles(path)
  await expect(other.locator('.notice')).toContainText('Schemi tuoi aggiunti: 1')
  await button(other, 'Chiudi').click()
  await menu(other, 'Schemi pronti')
  await button(other, 'Il mio rombo').click()
  expect((await recipe(other)).data.rows).toEqual(rows)
  await menu(other, 'Schemi pronti')
  await button(other, 'Togli Il mio rombo').click()
  await button(other, 'Togli per sempre Il mio rombo').click()
  await expect(button(other, 'Il mio rombo')).toBeHidden()
  await other.context().close()
})

test('the back shows the strands, only for knitted colourwork', async ({ page }) => {
  await expect(button(page, 'Retro')).toBeHidden()
  await menu(page, 'Schemi pronti')
  await button(page, 'Rombo con fiorellini').click()
  const fabric = page.locator('.fabric-box canvas')
  const front = await fabric.screenshot()
  await button(page, 'Retro').click()
  await expect(page.getByRole('img', { name: 'Anteprima del retro, con i fili sospesi' })).toBeVisible()
  await expect(page.locator('.back-note')).toContainText('oltre 5 maglie')
  expect((await fabric.screenshot()).equals(front)).toBe(false)
  await button(page, 'Retro').click()
  await expect(page.locator('.back-note')).toBeHidden()
})

test('a motif with its own colours travels to another device', async ({ page, browser }) => {
  await menu(page, 'Schemi pronti')
  await button(page, 'Zigzag a tre colori').click()
  await selectArea(page, 8, 6)
  await button(page, 'Crea figura').click()
  await page.getByLabel(/Nome della figura \(2 colori/).fill('Saetta')
  await button(page, 'Salva figura').click()
  const download = page.waitForEvent('download')
  await button(page, 'Scarica figura').click()
  const file = await download
  expect(file.suggestedFilename()).toBe('saetta.knit.json')

  const other = await (await browser.newContext({ locale: 'it-IT' })).newPage()
  await other.goto('http://localhost:4179/')
  await menu(other, 'Progetti')
  await other.getByLabel('File della ricetta').setInputFiles(await file.path())
  await expect(other.locator('.notice')).toContainText('Figure aggiunte: 1.')
  await button(other, 'Nuovo schema').click()
  await button(other, 'Figure').click()
  await button(other, 'Saetta').click()
  await grid(other).click()
  const { data } = await recipe(other)
  expect(new Set(data.colors.flat()).size).toBe(3)
  await other.context().close()
})

/** A shaded picture made in the browser: a ginger cat on a green lawn under a pale sky. */
async function catPhoto(page: Page) {
  const base64 = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = 900
    c.height = 700
    const x = c.getContext('2d')!
    const shade = (from: string, to: string, y0: number, y1: number) => {
      const g = x.createLinearGradient(0, y0, 300, y1)
      g.addColorStop(0, from)
      g.addColorStop(1, to)
      return g
    }
    x.fillStyle = shade('#cfe6f5', '#e8f3fa', 0, 450)
    x.fillRect(0, 0, 900, 700)
    x.fillStyle = shade('#5f8f4e', '#3f6e3a', 450, 700)
    x.fillRect(0, 470, 900, 230)
    x.fillStyle = shade('#e59a4c', '#b9642a', 150, 600)
    x.beginPath()
    x.ellipse(450, 480, 170, 150, 0, 0, 7)
    x.ellipse(450, 270, 120, 105, 0, 0, 7)
    x.fill()
    x.beginPath()
    x.moveTo(340, 240)
    x.lineTo(350, 100)
    x.lineTo(430, 180)
    x.lineTo(470, 180)
    x.lineTo(550, 100)
    x.lineTo(560, 240)
    x.fill()
    x.fillStyle = '#231a18'
    for (const px of [405, 495]) {
      x.beginPath()
      x.ellipse(px, 260, 18, 24, 0, 0, 7)
      x.fill()
    }
    return c.toDataURL('image/png').split(',')[1]!
  })
  return { name: 'Micio rosso.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') }
}

test('the background goes away with a tap, a chosen colour stays', async ({ page }) => {
  await menu(page, 'Progetti')
  await button(page, 'Da una foto').click()
  await page.getByLabel('Foto', { exact: true }).setInputFiles(await catPhoto(page))
  const photo = page.getByRole('img', { name: 'Parte della foto usata' })
  const tap = async (x: number, y: number) => {
    await photo.scrollIntoViewIfNeeded()
    const box = (await photo.boundingBox())!
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y)
  }
  await button(page, 'Togli sfondo').click()
  await tap(0.05, 0.05)
  await tap(0.05, 0.9)
  await tap(0.95, 0.9)
  await button(page, 'Sfondo panna').click()
  await button(page, 'Prendi colore').click()
  await tap(405 / 900, 260 / 700)
  await expect(button(page, 'Togli il colore 1')).toBeVisible()
  await button(page, 'Crea un nuovo schema').click()
  const { data } = await recipe(page)
  expect(data.yarnColor).toBe('#e9dfcd')
  expect([data.colors[49][0], data.colors[49][49], data.colors[0][0]]).toEqual([0, 0, 0])
  expect(data.colors[20][25]).not.toBe(0)
  expect(data.accents).toContain('#231a18')
})

test('a photo becomes a chart, or joins the open one', async ({ page }) => {
  await menu(page, 'Progetti')
  await button(page, 'Da una foto').click()
  await page.getByLabel('Foto', { exact: true }).setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('ciao') })
  await expect(page.getByRole('alert')).toContainText('Non riesco ad aprire')
  await page.getByLabel('Foto', { exact: true }).setInputFiles(await catPhoto(page))
  await expect(page.getByRole('dialog')).toContainText('50 maglie × 50 ferri')
  expect(await page.getByRole('dialog').evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)
  await button(page, 'Crea un nuovo schema').click()
  await expect(page.getByLabel('Nome del progetto')).toHaveValue('Micio rosso')
  const { data } = await recipe(page)
  expect([data.rows.length, data.rows[0].length, data.accents.length]).toEqual([50, 50, 3])
  // Sky on top, lawn at the bottom, cat in the middle.
  expect(new Set([data.colors[49][0], data.colors[0][0], data.colors[20][25]]).size).toBe(3)

  await newChart(page)
  await button(page, 'Figure').click()
  await button(page, 'Da una foto').click()
  await page.getByLabel('Foto', { exact: true }).setInputFiles(await catPhoto(page))
  await page.getByLabel('Maglie', { exact: true }).fill('12')
  await page.getByLabel('Maglie', { exact: true }).press('Enter')
  await expect(page.getByRole('dialog')).toContainText('12 maglie')
  await button(page, 'Aggiungi a quello aperto').click()
  await grid(page).click()
  const joined = (await recipe(page)).data
  expect(joined.rows).toHaveLength(20)
  expect(new Set(joined.colors.flat()).size).toBeGreaterThan(2)
  await button(page, 'Annulla').click()
  await expect(button(page, 'Ripristina')).toBeEnabled()
})

test('flat circles: mixed stitches, knitting, and the choices stay', async ({ page }) => {
  await menu(page, 'Cerchi')
  const dialog = page.getByRole('dialog', { name: 'Cerchi' })
  const rounds = dialog.getByRole('list').first().getByRole('listitem')
  const narrow = async () => expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0)

  // The open project is knitted.
  await expect(button(page, 'Ai ferri')).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog).toContainText('Avvia 8 maglie')
  await expect(rounds.nth(3)).toHaveText('Giro 4: *1 diritto, 1 aumento* per 8 volte. 24 maglie.')
  await page.getByLabel('Punto 1', { exact: true }).selectOption('garter')
  await expect(rounds.nth(2)).toHaveText('Giro 3: tutto a rovescio. 12 maglie.')

  await button(page, 'A uncinetto').click()
  const many = page.getByLabel('Giri, punto 1', { exact: true })
  await many.fill('3')
  await many.press('Enter')
  await expect(button(page, 'Togli il punto 1')).toHaveCount(0)
  await button(page, 'Aggiungi un altro punto').click()
  await expect(page.getByLabel('Punto 2', { exact: true })).toHaveValue('dc')
  await expect(rounds).toHaveText([/ 6 maglie\.$/, / 12 maglie\.$/, / 18 maglie\.$/, / 30 maglie\.$/, / 42 maglie\.$/])
  await expect(dialog).toContainText('Dopo 5 giri: 42 maglie, diametro circa 8,5 cm')
  await button(page, 'Più giri, punto 2').click()
  await expect(dialog).toContainText('Dopo 6 giri: 54 maglie')
  await expect(dialog.getByRole('img', { name: /Disegno del cerchio/ })).toBeVisible()
  await narrow()

  await page.getByLabel('Punto 2', { exact: true }).selectOption('own')
  const high = page.getByLabel('Giri in 10 cm', { exact: true })
  await high.fill('1')
  await high.press('Enter')
  await expect(dialog.getByRole('alert')).toContainText('non viene un cerchio')
  await high.fill('10')
  await high.press('Enter')
  // 2π × 16 ÷ 10 = 10.
  await expect(rounds.last()).toContainText('48 maglie.')
  await narrow()

  await page.reload()
  await menu(page, 'Cerchi')
  await expect(button(page, 'A uncinetto')).toHaveAttribute('aria-pressed', 'true')
  await expect(rounds.last()).toContainText('48 maglie.')
  await button(page, 'Togli il punto 2').click()
  await expect(rounds).toHaveCount(3)
  // Nothing of this belongs to the project.
  await button(page, 'Chiudi').click()
  await expect(button(page, 'Annulla')).toBeDisabled()
})

test('the circle instructions can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await menu(page, 'Cerchi')
  await button(page, 'A uncinetto').click()
  await button(page, 'Copia il testo').click()
  await expect(page.getByText('Testo copiato')).toBeVisible()
  const text = await page.evaluate(() => navigator.clipboard.readText())
  expect(text).toContain('Cerchio a uncinetto')
  expect(text).toContain('Giro 3: *1 maglia bassa, 1 aumento* per 6 volte. 18 maglie.')
})

test('the menu in a row never overflows the top bar', async ({ page }) => {
  test.skip(page.viewportSize()!.width < 900, 'phones have the Menu button')
  for (const width of [1240, 1300, 1366]) {
    await page.setViewportSize({ width, height: 768 })
    const state = await page.evaluate(() => {
      const nav = document.querySelector('.top nav')!
      const buttons = [...nav.querySelectorAll('button')]
      return {
        shown: getComputedStyle(nav).display !== 'none',
        overflow: document.documentElement.scrollWidth - innerWidth,
        clipped: buttons.some((b) => b.scrollWidth > b.clientWidth || b.getBoundingClientRect().right > innerWidth),
        name: document.querySelector('.name')!.getBoundingClientRect().width,
      }
    })
    expect(state.shown).toBe(true)
    expect(state.overflow).toBeLessThanOrEqual(0)
    expect(state.clipped).toBe(false)
    expect(state.name).toBeGreaterThan(200)
  }
})
