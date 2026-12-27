import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { inWorker, seedVisits, waitForAutoImport } from './helpers'

// Evaluated inside the extension's service worker
declare const chrome: any

/** What the settings page does with the keyboard, two tabs, and a page closed in a hurry. */

const FORWARDING = 'textarea[placeholder^="alias.example"]'
const FORWARDING_KEY = 'customForwardingEmailDomains'

async function openOptions(context: any, extensionId: string): Promise<Page> {
  const page = await context.newPage()
  await page.goto(`chrome-extension://${extensionId}/dist/options/index.html`)
  await expect(page.locator(FORWARDING)).toBeVisible({ timeout: 10000 })
  // The lists are read a moment after the page is drawn
  await page.waitForTimeout(700)
  return page
}

function stored(context: any, key: string) {
  return inWorker<any>(context, async (name: string) => (await chrome.storage.local.get(name))[name], key)
}

test('the reset dialog takes the keyboard, and asks about what was ticked', async ({ context, extensionId }) => {
  await waitForAutoImport(context)
  await seedVisits(context, 'garden.test', 28)
  const page = await openOptions(context, extensionId)
  await page.locator('label', { hasText: 'All settings' }).locator('xpath=preceding-sibling::label').locator('input').check()
  const open = page.locator('.vz-btn--destroy').last()
  const dialog = page.locator('[role="dialog"]')

  await open.click()
  await expect(dialog.locator('[data-action="cancel"]')).toBeFocused()
  await expect(dialog.locator('li')).toHaveCount(1)

  // The way the settings used to be added to what was about to be erased
  await page.keyboard.press('Shift+Tab')
  await expect(dialog.locator('[data-action="reset"]')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.locator('[data-action="cancel"]')).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  expect(await stored(context, 'garden.test')).toBeTruthy()

  // And it still erases when told to
  await page.locator('.vz-btn--destroy').last().click()
  await dialog.locator('[data-action="reset"]').click()
  await expect.poll(() => stored(context, 'garden.test')).toBeUndefined()
})

test('Space switches a familiarity check, and so does a click on its card', async ({ context, extensionId }) => {
  const page = await openOptions(context, extensionId)
  const box = page.locator('input[type="checkbox"][aria-label="Active days"]').first()
  const before = await box.isChecked()
  await box.focus()
  await page.keyboard.press('Space')
  await expect(box).toBeChecked({ checked: !before })
  await box.locator('xpath=../..').click({ position: { x: 4, y: 4 } })
  await expect(box).toBeChecked({ checked: before })
})

test('a line typed just before a reload is kept', async ({ context, extensionId }) => {
  const page = await openOptions(context, extensionId)
  await page.locator(FORWARDING).fill('sample.test')
  await expect.poll(() => stored(context, FORWARDING_KEY)).toEqual(['sample.test'])

  await page.locator(FORWARDING).fill('sample.test\nnew.test')
  await page.reload()
  await expect(page.locator(FORWARDING)).toHaveValue('sample.test\nnew.test', { timeout: 5000 })
})

test('two settings pages add to one list instead of erasing each other', async ({ context, extensionId }) => {
  const first = await openOptions(context, extensionId)
  const second = await openOptions(context, extensionId)

  await first.locator(FORWARDING).fill('june.test')
  await expect(second.locator(FORWARDING)).toHaveValue('june.test', { timeout: 5000 })

  await second.locator(FORWARDING).fill('june.test\njuly.test')
  await expect(first.locator(FORWARDING)).toHaveValue('june.test\njuly.test', { timeout: 5000 })
  expect(await stored(context, FORWARDING_KEY)).toEqual(['june.test', 'july.test'])
})

test('a list that arrives after its section was reset is thrown away', async ({ context, extensionId }) => {
  const page = await openOptions(context, extensionId)
  // The page's own fetch, held until the reset is done
  await page.evaluate(() => {
    const held = new Promise<void>((resolve) => {
      (window as any).letGo = resolve
    })
    window.fetch = async () => {
      (window as any).asked = true
      await held
      return new Response('one.test\ntwo.test\nthree.test\n')
    }
  })
  const section = page.locator('section, div').filter({ has: page.locator(FORWARDING) }).filter({ has: page.locator('.section-reset') }).last()
  await page.locator(FORWARDING).fill('mine.test')
  await section.locator('button', { hasText: 'Update now' }).first().click()
  await expect.poll(() => page.evaluate(() => (window as any).asked)).toBe(true)
  await section.locator('.section-reset').click()
  await page.evaluate(() => (window as any).letGo())
  await page.waitForTimeout(1000)

  const left = await inWorker<string[]>(context, async () =>
    Object.entries(await chrome.storage.local.get(null)).filter(([, value]: any) => Array.isArray(value?.domains) && value.domains.includes('one.test')).map(([key]) => key))
  expect(left).toEqual([])
  await expect(section.locator('button', { hasText: 'Update now' }).first()).toBeEnabled()
})
