import { expect, test } from '@playwright/test'

test('same deliveries, two naive slips, one fixed slip', async ({ page }) => {
  const issues: string[] = []
  page.on('pageerror', error => issues.push(error.message))
  page.on('console', msg => {
    if (['warning', 'error'].includes(msg.type())) issues.push(msg.text())
  })
  await page.goto('/')
  const slips = page.getByRole('article')
  await expect(slips).toHaveCount(1)
  await page.getByRole('button', { name: 'Retry delivery' }).click()
  await expect(slips).toHaveCount(2)
  await page.getByRole('button', { name: 'Fixed', exact: true }).click()
  await expect(slips).toHaveCount(1)
  await page.getByText('Side-effect ledger').click()
  await expect(page.locator('details')).toContainText('evt_102')
  expect(issues).toEqual([])
})
