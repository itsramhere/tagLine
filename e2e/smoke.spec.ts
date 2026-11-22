import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

/**
 * The demo's money shot, end to end: tag a patient with no network and no AI at
 * all, then see the command board count it.
 */
test('tags a patient offline and sees it on the command board', async ({ page, context }) => {
  await page.goto('/medic')
  await expect(page.getByRole('heading', { name: 'Your patients' })).toBeVisible()

  // Tagging must work with no network at all.
  await context.setOffline(true)

  await page.getByRole('button', { name: /Tag a patient/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Tag patient' })).toBeVisible()

  await page.getByRole('button', { name: 'Triage' }).click()

  // JUMPSTART_AUTO asks the age before it can pick START or JumpSTART.
  await expect(page.getByRole('heading', { name: 'Age' })).toBeVisible()
  await page.getByLabel('Age').fill('40')
  await page.getByRole('button', { name: 'Next' }).click()

  await expect(page.getByRole('heading', { name: 'Can they walk?' })).toBeVisible()
  const noButton = page.getByRole('button', { name: 'No', exact: true })
  const yesButtonOnWalk = page.getByRole('button', { name: 'Yes', exact: true })
  await expect(noButton).toBeVisible()
  await expect(yesButtonOnWalk).toBeVisible()
  await expect(noButton).toHaveAccessibleName('No')
  await expect(yesButtonOnWalk).toHaveAccessibleName('Yes')

  // Accessibility audit on the question card (verifies accessible names and no a11y violations)
  const a11yResults = await new AxeBuilder({ page }).analyze()
  expect(a11yResults.violations).toEqual([])

  await noButton.click()

  await expect(page.getByRole('heading', { name: 'Are they breathing?' })).toBeVisible()
  const yesButton = page.getByRole('button', { name: 'Yes', exact: true })
  await expect(yesButton).toBeVisible()
  await expect(yesButton).toHaveAccessibleName('Yes')
  await yesButton.click()

  await expect(page.getByRole('heading', { name: 'Breaths per minute' })).toBeVisible()
  await page.getByLabel('Breaths per minute').fill('34')
  await page.getByRole('button', { name: 'Next' }).click()

  // RR 34 > 30 → RED, decided by START, not by the model.
  await expect(page.getByRole('status', { name: /Triage result: Immediate/ })).toBeVisible()

  // Accessibility audit on the result screen.
  const resultA11y = await new AxeBuilder({ page }).analyze()
  expect(resultA11y.violations).toEqual([])

  await page.getByRole('button', { name: 'Confirm tag' }).click()

  await context.setOffline(false)
  await page.goto('/command')
  await expect(page.locator('[aria-label="1 Immediate"]')).toBeVisible()
  await expect(page.getByText(/^1 patient ·/)).toBeVisible()
})

test('loads the Route 9 demo incident onto the board', async ({ page }) => {
  await page.goto('/command')
  await page.getByText('Demo controls', { exact: true }).click()
  await page.getByRole('button', { name: 'Load Route 9 demo' }).click()

  await expect(page.locator('[aria-label="4 Immediate"]')).toBeVisible()
  await expect(page.locator('[aria-label="6 Delayed"]')).toBeVisible()
  await expect(page.locator('[aria-label="14 Walking wounded"]')).toBeVisible()
  await expect(page.locator('[aria-label="1 Deceased / expectant"]')).toBeVisible()
  await expect(page.getByText(/^25 patients ·/)).toBeVisible()
})
