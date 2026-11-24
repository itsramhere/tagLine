import { expect, test } from '@playwright/test'

/**
 * Item 5: "Can't assess" choices are saved with the patient, survive reopening
 * the tag, and are visible to command.
 */
test('a skipped cap refill is saved and shown on the command board', async ({ page, context }) => {
  await page.goto('/medic')
  await expect(page.getByRole('heading', { name: 'Your patients' })).toBeVisible()

  // Rules only: no cloud call, so the questions appear immediately.
  await context.setOffline(true)

  await page.getByRole('button', { name: /Tag a patient/ }).first().click()
  await page.getByRole('button', { name: 'Triage' }).click()

  await page.getByLabel('Age').fill('40')
  await page.getByRole('button', { name: 'Next' }).click()

  await page.getByRole('button', { name: 'No', exact: true }).click() // can they walk
  await page.getByRole('button', { name: 'Yes', exact: true }).click() // breathing

  await page.getByLabel('Breaths per minute').fill('20')
  await page.getByRole('button', { name: 'Next' }).click()

  await page.getByRole('button', { name: 'Yes', exact: true }).click() // radial pulse

  await expect(page.getByRole('heading', { name: 'Capillary refill' })).toBeVisible()
  await page.getByRole('button', { name: "Can't assess this" }).click()

  // Cap refill skipped → follows commands is next.
  await page.getByRole('button', { name: 'Yes', exact: true }).click() // follows commands

  await expect(page.getByRole('status', { name: /Triage result: Delayed/ })).toBeVisible()
  await page.getByRole('button', { name: 'Confirm tag' }).click()

  // A full page load needs the network: the chromium project blocks the
  // service worker, so offline navigation fails with ERR_INTERNET_DISCONNECTED.
  await context.setOffline(false)
  await page.goto('/medic/patients')
  await page.getByRole('link', { name: /M\d-\d{3}/ }).first().click()

  // The result is restored; "Change answers" shows the saved skip.
  await page.getByRole('button', { name: 'Change answers' }).click()
  await expect(page.getByText('Capillary refill')).toBeVisible()
  await expect(page.getByText('Not assessed')).toBeVisible()

  // The command board shows the count in the patient detail.
  await page.goto('/command')
  await page.getByText('Map', { exact: true }).click()
  await page.getByLabel(/· Delayed/).click()
  await expect(page.getByText('1 not assessed')).toBeVisible()
  await expect(page.getByText('Capillary refill')).toBeVisible()
})
