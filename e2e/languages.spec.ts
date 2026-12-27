import german from '../extension/_locales/de/messages.json'
import urdu from '../extension/assets/languages/ur/messages.json'
import { expect, test } from './fixtures'
import { allText, serveSite } from './helpers'

test('changing language updates open extension views and leaves the host page alone', async ({ context, extensionId, page }) => {
  const base = `chrome-extension://${extensionId}/dist`
  const options = await context.newPage()
  await options.goto(`${base}/options/index.html`)
  const check = await context.newPage()
  await check.goto(`${base}/popup/index.html?check=1`)
  await serveSite(page, 'https://shop.test/', '<html lang="fr" dir="ltr"><body><a href="https://paypa1.test/">https://paypal.test/</a></body></html>')
  // A click made before the page's own copy of Visilant is up is not held
  await page.waitForTimeout(2000)
  await page.bringToFront()
  await page.locator('a').click()
  await expect.poll(() => allText(page)).toContain('Don\'t open')

  const picker = options.locator('#language')
  await picker.selectOption('ur')
  await expect(check.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(check.getByText(urdu.checkFieldButton.message, { exact: true })).toBeVisible()
  await expect.poll(() => allText(page)).toContain(urdu.linkInterceptCancel.message)
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')

  await picker.selectOption('de')
  await expect(check.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect.poll(() => allText(page)).toContain(german.linkInterceptCancel.message)
  await options.reload()
  await expect(picker).toHaveValue('de')
  await expect(options).toHaveTitle(`Visilant - ${german.settings.message}`)
})
