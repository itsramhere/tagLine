import { expect, test } from '@playwright/test'

test('hands off an offline-tagged patient from medic to command by QR code', async ({ browser }) => {
  const medicContext = await browser.newContext()
  const commandContext = await browser.newContext()

  try {
    const medicPage = await medicContext.newPage()
    await medicPage.goto('/medic')
    await expect(medicPage.getByRole('heading', { name: 'Your patients' })).toBeVisible()

    // Go offline after the first load, then tag one patient manually.
    await medicContext.setOffline(true)

    await medicPage.getByRole('button', { name: /Tag a patient/ }).first().click()
    await expect(medicPage.getByRole('heading', { name: 'Tag patient' })).toBeVisible()
    await medicPage.getByRole('button', { name: 'Triage' }).click()

    await expect(medicPage.getByRole('heading', { name: 'Age' })).toBeVisible()
    await medicPage.getByLabel('Age').fill('40')
    await medicPage.getByRole('button', { name: 'Next' }).click()

    await expect(medicPage.getByRole('heading', { name: 'Can they walk?' })).toBeVisible()
    await medicPage.getByRole('button', { name: 'No', exact: true }).click()

    await expect(medicPage.getByRole('heading', { name: 'Are they breathing?' })).toBeVisible()
    await medicPage.getByRole('button', { name: 'Yes', exact: true }).click()

    await expect(medicPage.getByRole('heading', { name: 'Breaths per minute' })).toBeVisible()
    await medicPage.getByLabel('Breaths per minute').fill('34')
    await medicPage.getByRole('button', { name: 'Next' }).click()

    await expect(medicPage.getByRole('status', { name: /Triage result: Immediate/ })).toBeVisible()
    await medicPage.getByRole('button', { name: 'Confirm tag' }).click()

    await expect(medicPage.getByRole('heading', { name: 'Your patients' })).toBeVisible({
      timeout: 10_000,
    })
    await medicPage.getByRole('link', { name: 'Hand over by QR' }).click()

    await expect(medicPage.getByRole('heading', { name: 'Hand over by QR' })).toBeVisible()
    const qrSvg = medicPage.locator('svg[role="img"]')
    await expect(qrSvg).toBeVisible()
    const buffer = await qrSvg.screenshot()

    // Command context has separate localStorage and no network link to medic.
    const commandPage = await commandContext.newPage()
    await commandPage.goto('/command')
    await expect(commandPage.getByRole('heading', { name: 'Command board' })).toBeVisible()
    await expect(commandPage.getByText(/^0 patients ·/)).toBeVisible()

    await commandPage.getByRole('button', { name: 'Scan tag' }).click()
    const fileInput = commandPage.getByLabel('Or choose a photo of the code')
    await fileInput.setInputFiles({ name: 'tag.png', mimeType: 'image/png', buffer })

    const scanDialog = commandPage.getByRole('dialog')
    await expect(scanDialog.getByRole('status')).toContainText(/^Added /)
    await expect(commandPage.getByText(/^1 patient ·/)).toBeVisible()

    // Scanning the same QR code again reports it is already on the board.
    await fileInput.setInputFiles({ name: 'tag.png', mimeType: 'image/png', buffer })
    await expect(scanDialog.getByRole('status')).toContainText('is already on the board.')
    await expect(commandPage.getByText(/^1 patient ·/)).toBeVisible()
  } finally {
    await medicContext.close()
    await commandContext.close()
  }
})
