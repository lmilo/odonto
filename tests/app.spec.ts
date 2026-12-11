import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdir, readFile, readdir } from 'node:fs/promises'

const storageKey = 'odontoestudio.progress.v1'

test('lectura, practica y tarjetas conservan progreso al recargar', async ({ page }) => {
  await page.goto('/cariologia/proceso')
  await expect(page.getByRole('heading', { name: 'Entender el proceso de caries', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Marcar como revisada' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Lectura revisada' })).toBeVisible()
  await page.getByRole('tab', { name: 'Practicar' }).click()
  await page.getByRole('radio').first().check()
  await page.getByRole('button', { name: 'Comprobar respuesta' }).click()
  await expect(page.locator('.answer-feedback')).toBeVisible()
  await expect(page.locator('.question-tool .references')).toBeVisible()
  await page.getByRole('button', { name: 'Siguiente pregunta' }).click()
  await page.getByRole('tab', { name: 'Tarjetas' }).click()
  await page.getByRole('button', { name: 'Ver respuesta' }).click()
  await page.getByRole('button', { name: 'La recuerdo' }).click()
  await page.goto('/progreso')
  await expect(page.locator('.progress-summary > div').nth(1)).toContainText(/^1 \/ \d+/)
})

test('simulacro guarda orden, puntua y muestra explicaciones al terminar', async ({ page }) => {
  await page.goto('/simulacro')
  await page.getByLabel('Preguntas', { exact: false }).fill('2')
  await page.getByRole('button', { name: 'Comenzar simulacro' }).click()
  await expect(page.getByRole('heading', { name: 'Simulacro en curso' })).toBeVisible()
  await expect(page.locator('.answer-feedback')).toHaveCount(0)
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).activeAttempt?.questions.length, storageKey)).toBe(2)
  const original = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).activeAttempt, storageKey)
  const correct = original.questions[0].options.find((option: { id: string }) => option.id === original.questions[0].correctOptionId).text
  await page.getByRole('radio', { name: correct, exact: false }).check()
  await page.reload()
  await expect(page.getByRole('radio', { name: correct, exact: false })).toBeChecked()
  const restored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).activeAttempt, storageKey)
  expect(restored.questions.map((question: { id: string }) => question.id)).toEqual(original.questions.map((question: { id: string }) => question.id))
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Entregar simulacro' }).click()
  await expect(page.getByRole('heading', { name: 'Resultado del simulacro' })).toBeVisible()
  await expect(page.locator('.results-summary')).toContainText('50%')
  await page.locator('.result-review summary').first().click()
  await expect(page.locator('.result-review details').first().getByText('Respuesta correcta:', { exact: false })).toBeVisible()
})

test('un intento vencido se finaliza tras reabrir', async ({ page }) => {
  await page.goto('/simulacro')
  await page.getByRole('button', { name: 'Comenzar simulacro' }).click()
  await expect(page.getByRole('heading', { name: 'Simulacro en curso' })).toBeVisible()
  await page.evaluate(key => {
    const progress = JSON.parse(localStorage.getItem(key)!)
    progress.activeAttempt.startedAt = Date.now() - 65_000
    progress.activeAttempt.deadline = Date.now() - 1_000
    localStorage.setItem(key, JSON.stringify(progress))
  }, storageKey)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Último resultado' })).toBeVisible()
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)!).activeAttempt, storageKey)).toBeNull()
  const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storageKey)
  expect(stored.attempts).toHaveLength(1)
  expect(stored.attempts[0].questions).toHaveLength(10)
})

test('respaldo invalido no cambia datos; exportacion e importacion son funcionales', async ({ page }) => {
  await page.goto('/progreso')
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), storageKey)).not.toBeNull()
  const before = await page.evaluate(key => localStorage.getItem(key), storageKey)
  await page.locator('input[type=file]').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"schemaVersion":99}') })
  await expect(page.getByRole('status')).toContainText('No se pudo importar')
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(before)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar respaldo' }).click()
  const download = await downloadPromise
  const exported = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(exported.schemaVersion).toBe(1)
  exported.readTopics = ['proceso']
  page.once('dialog', dialog => dialog.accept())
  await page.locator('input[type=file]').setInputFiles({ name: 'valid.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)) })
  await expect(page.getByRole('status')).toContainText('Respaldo importado')
  await page.reload()
  await expect(page.locator('.progress-summary > div').first()).toContainText(/^1 \/ \d+/)
})

test('se puede estudiar sin almacenamiento disponible', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException('Blocked', 'SecurityError') } })
  await page.goto('/cariologia/proceso')
  await expect(page.getByRole('status')).toContainText('no permite guardar')
  await page.getByRole('tab', { name: 'Practicar' }).click()
  await page.getByRole('radio').first().check()
  await page.getByRole('button', { name: 'Comprobar respuesta' }).click()
  await expect(page.locator('.answer-feedback')).toBeVisible()
})

test('casos ficticios se resuelven con explicacion y referencia', async ({ page }) => {
  await page.goto('/cariologia/clasificacion?modo=casos')
  await expect(page.getByRole('heading', { name: 'Cambio de esmalte sin ruptura' })).toBeVisible()
  await expect(page.getByText('Caso ficticio · educativo')).toBeVisible()
  await page.getByRole('radio', { name: /Inicial/ }).check()
  await page.getByRole('button', { name: 'Comprobar respuesta' }).click()
  await expect(page.locator('.answer-feedback')).toContainText('Respuesta correcta')
})

test('un error en un caso se puede repasar desde Mi progreso', async ({ page }) => {
  await page.goto('/cariologia/clasificacion?modo=casos')
  await page.getByRole('radio', { name: /Moderada/ }).check()
  await page.getByRole('button', { name: 'Comprobar respuesta' }).click()
  await expect(page.locator('.answer-feedback')).toContainText('necesita repaso')
  await page.goto('/progreso')
  await page.locator('.review-link').click()
  await expect(page.locator('.question-tool h2')).toContainText('¿Qué categoría combinada describe estos hallazgos?')
  await page.getByRole('radio', { name: /Inicial/ }).check()
  await page.getByRole('button', { name: 'Comprobar respuesta' }).click()
  await page.goto('/progreso')
  await expect(page.getByText('No hay preguntas pendientes de repaso.')).toBeVisible()
})

test('rutas directas, busqueda y 404 funcionan', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar un tema' }).fill('ACTIVIDAD')
  await expect(page.locator('.topic-row')).toHaveCount(1)
  await page.locator('.topic-row').click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Actividad de la lesión', exact: true, level: 1 })).toBeVisible()
  const response = await page.goto('/esta-ruta-no-existe')
  expect(response?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'No encontramos esta página' })).toBeVisible()
})

test('interfaz responsive, imagenes y accesibilidad en escritorio y celular', async ({ browser }, testInfo) => {
  test.setTimeout(90_000)
  const errors: string[] = []
  await mkdir('.impeccable/review', { recursive: true })
  for (const viewport of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]) {
    // Contexto nuevo por vista: almacenamiento vacío sin carreras con el guardado de la app.
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL, viewport })
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    await page.goto('/')
    await page.evaluate(async () => { await document.fonts.ready })
    await expect(page.getByRole('heading', { name: 'Biblioteca de estudio', level: 1 })).toBeVisible()
    await expect(page.getByText('Empieza por los fundamentos')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Estudiar tema' })).toHaveAttribute('href', '/cariologia/proceso')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(await page.locator('.anatomy-figure img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
    await page.screenshot({ path: `.impeccable/review/${viewport.name}.png`, fullPage: true })
    const homeAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(homeAudit.violations).toEqual([])
    if (viewport.name === 'mobile') {
      await page.getByRole('button', { name: 'Abrir menú' }).click()
      await expect(page.locator('.sidebar')).toHaveClass(/is-open/)
      await expect(page.getByRole('button', { name: 'Cerrar menú', exact: true })).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(page.getByRole('button', { name: 'Abrir menú' })).toBeFocused()
      await expect(page.locator('.sidebar')).toHaveAttribute('inert', '')
    }
    await page.goto('/cariologia/proceso')
    await page.evaluate(async () => { await document.fonts.ready })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `.impeccable/review/reading-${viewport.name}.png`, fullPage: true })
    const readingAudit = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    expect(readingAudit.violations).toEqual([])
    await page.getByRole('tab', { name: 'Practicar' }).click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.screenshot({ path: `.impeccable/review/practice-${viewport.name}.png`, fullPage: true })
    await context.close()
  }
  expect(errors).toEqual([])
  const files = await readdir('dist', { recursive: true })
  expect(files.filter(file => /\.(pdf|env)$/i.test(file))).toEqual([])
})

test('navegación por materias: catálogo, lección con fuentes y aviso de salud', async ({ page }) => {
  const errors: string[] = []
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('note', { name: 'Aviso de salud' })).toContainText('No reemplaza la consulta')
  const subjects = ['Cariología', 'Patología', 'Oclusión y análisis de modelos', 'Historia clínica y normatividad', 'Anestesia']
  for (const subject of subjects) await expect(page.getByRole('heading', { name: subject, level: 3 })).toBeVisible()
  for (const subject of subjects.slice(1)) {
    await page.goto('/')
    const row = page.locator('.subject-block', { has: page.getByRole('heading', { name: subject, level: 3 }) }).locator('a.topic-row').first()
    await row.click()
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('note', { name: 'Aviso de salud' })).toBeVisible()
    expect(await page.locator('.lesson-body h2').count()).toBeGreaterThan(1)
    await page.getByRole('tab', { name: 'Practicar' }).click()
    await page.getByRole('radio').first().check()
    await page.getByRole('button', { name: 'Comprobar respuesta' }).click()
    await expect(page.locator('.question-tool .references a').first()).toHaveAttribute('href', /^\/fuentes#/)
  }
  await page.goto('/fuentes')
  expect(await page.locator('.bibliography-entry').count()).toBeGreaterThanOrEqual(9)
  expect(errors).toEqual([])
})

test('buscador del catálogo filtra por materia y tema', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar un tema' }).fill('anestesia')
  await expect(page.locator('a.topic-row').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cariología', level: 3 })).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar un tema' }).fill('zzzz')
  await expect(page.getByText('No encontramos ese tema')).toBeVisible()
})
