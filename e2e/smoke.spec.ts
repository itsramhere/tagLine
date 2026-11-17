import { expect, test } from '@playwright/test'

/**
 * The demo's money shot, end to end: tag a patient with no AI at all, then see
 * the command board count it.
 */
test('tags a patient manually and sees it on the command board', async ({ page }) => {
  await page.goto('/medic')
  await expect(page.getByRole('heading', { name: 'Route 9 bus collision' })).toBeVisible()

  await page.getByRole('link', { name: '+ Tag patient' }).click()
  await expect(page.getByRole('heading', { name: 'Tag patient' })).toBeVisible()

  // Headless Chromium has no Gemini Nano, so this degrades to the rules engine.
  await page.getByRole('button', { name: 'Triage' }).click()

  await expect(page.getByRole('heading', { name: 'Can they walk?' })).toBeVisible()
  await page.getByRole('button', { name: 'No', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Are they breathing?' })).toBeVisible()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Breaths per minute' })).toBeVisible()
  await page.getByLabel('Breaths per minute').fill('34')
  await page.getByRole('button', { name: 'Next' }).click()

  // RR 34 > 30 → RED, decided by START, not by the model.
  await expect(page.getByRole('status', { name: /Triage result: RED/ })).toBeVisible()
  await page.getByRole('button', { name: 'Confirm tag' }).click()

  await page.goto('/command')
  await expect(page.locator('[aria-label="1 Immediate"]')).toBeVisible()
  await expect(page.locator('[aria-label="1 patient total"]')).toBeVisible()
})

test('loads the Route 9 demo incident onto the board', async ({ page }) => {
  await page.goto('/command')
  await page.getByRole('button', { name: 'Load Route 9 demo' }).click()

  await expect(page.locator('[aria-label="25 patients total"]')).toBeVisible()
  await expect(page.locator('[aria-label="4 Immediate"]')).toBeVisible()
  await expect(page.locator('[aria-label="6 Delayed"]')).toBeVisible()
  await expect(page.locator('[aria-label="14 Walking wounded"]')).toBeVisible()
  await expect(page.locator('[aria-label="1 Deceased / expectant"]')).toBeVisible()
})
