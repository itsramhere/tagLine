import { expect, test } from '@playwright/test'

/**
 * Item 3: "Change answers" must be able to take back a "Can't assess" answer.
 *
 * Skipping the respiratory rate tags the patient Immediate, and the rules
 * engine then has no missing input left to ask. Before this fix the only way
 * to enter a rate was to restart the tag.
 */
test('Assess now takes back a skipped respiratory rate', async ({ page, context }) => {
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

  await expect(page.getByRole('heading', { name: 'Breaths per minute' })).toBeVisible()
  await page.getByRole('button', { name: "Can't assess this" }).click()

  // A skipped RED criterion tags up.
  await expect(page.getByRole('status', { name: /Triage result: Immediate/ })).toBeVisible()
  await expect(page.getByText(/Rate not counted/)).toBeVisible()

  await page.getByRole('button', { name: 'Change answers' }).click()

  // The skipped item is listed and can be taken back.
  await expect(page.getByRole('button', { name: /Assess now/ })).toBeVisible()
  await page.getByRole('button', { name: /Assess now/ }).click()

  // The question is asked again, and the answer replaces the skip.
  await expect(page.getByRole('heading', { name: 'Breaths per minute' })).toBeVisible()
  await page.getByLabel('Breaths per minute').fill('20')
  await page.getByRole('button', { name: 'Next' }).click()

  // START continues with the criteria the skip had short-circuited.
  await expect(page.getByRole('heading', { name: 'Radial pulse present?' })).toBeVisible()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()

  await expect(page.getByRole('heading', { name: 'Capillary refill' })).toBeVisible()
  await page.getByLabel('Capillary refill').fill('1')
  await page.getByRole('button', { name: 'Next' }).click()

  await expect(page.getByRole('heading', { name: 'Follows simple commands?' })).toBeVisible()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()

  // Recomputed from the rate, not from the skip.
  await expect(page.getByRole('status', { name: /Triage result: Delayed/ })).toBeVisible()
  await expect(page.getByText('RR 20 ≤ 30')).toBeVisible()
  await expect(page.getByText(/Rate not counted/)).toHaveCount(0)
})

/**
 * Item 3 follow-up: every answered input is listed, and "Edit" takes the answer
 * back so the question is asked again. Walking is the first START criterion, so
 * changing No to Yes must re-tag the patient Minor.
 */
test('changing the walking answer from No to Yes tags Minor', async ({ page, context }) => {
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

  await expect(page.getByRole('heading', { name: 'Breaths per minute' })).toBeVisible()

  // The answered inputs are listed, and walking can be changed.
  await expect(page.getByRole('button', { name: 'Edit: Can they walk?' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit: Can they walk?' }).click()

  // The question is asked again; answering Yes makes the patient walking wounded.
  await expect(page.getByRole('heading', { name: 'Can they walk?' })).toBeVisible()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()

  await expect(page.getByRole('status', { name: /Triage result: Minor/ })).toBeVisible()
})
