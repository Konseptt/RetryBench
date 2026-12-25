import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { fixture, readEvents } from '../src/engine'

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
  await page.getByText('+ Cancellation').click()
  await page.getByLabel('Move delivery 4 up').click()
  await page.getByLabel('Move delivery 3 up').click()
  await page.getByText('Rerun', { exact: true }).click()
  await expect(slips).toHaveCount(0)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Export regression fixture/ }).click()
  const snapshot = JSON.parse(await readFile(await (await download).path(), 'utf8'))
  expect(snapshot.events[1].type).toBe('order.cancelled')
  expect(fixture(readEvents(snapshot.events))).toEqual(snapshot)
  expect(issues).toEqual([])
})
