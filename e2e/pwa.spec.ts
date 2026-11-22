import { expect, test, type Page } from '@playwright/test'

/**
 * Item 2: the service worker must still serve both routes with no network
 * after one visit. These tests need the real worker, so they run in the `pwa`
 * project (`serviceWorkers: 'allow'`). The default project blocks it.
 *
 * `navigator.serviceWorker.ready` resolves only once a worker is active, so
 * that is the wait. The second navigation then makes the page controlled, and
 * the offline navigation asserts the response came from the worker.
 */

async function waitForActiveWorker(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
}

test('serves /medic offline after one visit', async ({ page, context }) => {
  test.setTimeout(90_000)

  await page.goto('/medic')
  await expect(page.getByRole('heading', { name: 'Your patients' })).toBeVisible()

  // The first load registers the worker. With clientsClaim off, only a new
  // navigation is controlled, so navigate again instead of reloading.
  await waitForActiveWorker(page)
  await page.goto('/medic')
  await expect(page.getByRole('heading', { name: 'Your patients' })).toBeVisible()

  // No update is waiting, so the reload bar stays hidden.
  await expect(page.getByText('New version available.')).toHaveCount(0)

  await context.setOffline(true)
  const response = await page.goto('/medic')
  expect(response?.fromServiceWorker()).toBe(true)

  await expect(page.getByRole('heading', { name: 'Your patients' })).toBeVisible()
})

test('serves /command offline after one visit', async ({ page, context }) => {
  test.setTimeout(90_000)

  await page.goto('/command')
  await expect(page.getByRole('heading', { name: 'Command board' })).toBeVisible()

  await waitForActiveWorker(page)
  await page.goto('/command')
  await expect(page.getByRole('heading', { name: 'Command board' })).toBeVisible()

  await context.setOffline(true)
  const response = await page.goto('/command')
  expect(response?.fromServiceWorker()).toBe(true)

  await expect(page.getByRole('heading', { name: 'Command board' })).toBeVisible()
})
