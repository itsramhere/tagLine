import { expect, test, type BrowserContext, type Page } from '@playwright/test'

/**
 * A shortcut may only answer the kind of question it belongs to. A stray "N"
 * on the mental-status question used to record "No" and tag the patient off an
 * input the medic never gave.
 */

async function startTagging(page: Page, context: BrowserContext) {
  await page.goto('/medic')
  await expect(page.getByRole('heading', { name: 'Your patients' })).toBeVisible()
  // Rules only: no cloud call, so the questions appear immediately.
  await context.setOffline(true)
  await page.getByRole('button', { name: /Tag a patient/ }).first().click()
  await page.getByRole('button', { name: 'Triage' }).click()
}

/** A child, so the flow follows JumpSTART and ends on the AVPU question. */
async function reachMentalStatus(page: Page, context: BrowserContext) {
  await startTagging(page, context)

  await page.getByLabel('Age').fill('6')
  await page.getByRole('button', { name: 'Next' }).click()

  await page.getByRole('button', { name: 'No', exact: true }).click() // can they walk
  await page.getByRole('button', { name: 'Yes', exact: true }).click() // breathing
  await page.getByLabel('Breaths per minute').fill('20')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click() // palpable pulse
  await page.getByLabel('Capillary refill').fill('1')
  await page.getByRole('button', { name: 'Next' }).click()
}

test('N does not answer the mental-status (AVPU) question', async ({ page, context }) => {
  await reachMentalStatus(page, context)
  await expect(page.getByRole('heading', { name: 'Mental status (AVPU)' })).toBeVisible()

  await page.keyboard.press('n')

  // The question is still open, so no tag was produced.
  await expect(page.getByRole('heading', { name: 'Mental status (AVPU)' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Confirm tag' })).toHaveCount(0)
  await expect(page.getByRole('status', { name: /Triage result/ })).toHaveCount(0)
})

test('P on the mental-status question tags the child Immediate', async ({ page, context }) => {
  await reachMentalStatus(page, context)
  await expect(page.getByRole('heading', { name: 'Mental status (AVPU)' })).toBeVisible()

  await page.keyboard.press('p')

  await expect(page.getByRole('status', { name: /Triage result: Immediate/ })).toBeVisible()
  await expect(page.getByText('AVPU P → RED')).toBeVisible()
})

test('N outside the number box does not answer the breaths-per-minute question', async ({
  page,
  context,
}) => {
  await startTagging(page, context)

  await page.getByLabel('Age').fill('6')
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'No', exact: true }).click()
  await page.getByRole('button', { name: 'Yes', exact: true }).click()

  const heading = page.getByRole('heading', { name: 'Breaths per minute' })
  const input = page.getByLabel('Breaths per minute')
  await expect(heading).toBeVisible()
  // The cursor is in the box as soon as the question appears.
  await expect(input).toBeFocused()

  // Move the cursor out of the box, then press the yes/no key.
  await heading.click()
  await expect(input).not.toBeFocused()
  await page.keyboard.press('n')

  await expect(heading).toBeVisible()
  await expect(input).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Confirm tag' })).toHaveCount(0)
})
