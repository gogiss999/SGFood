import { test, expect } from '@playwright/test'

test('iPhone home-indicator area is painted by the app without moving the dock', async ({ page }) => {
  await page.goto('/')

  const safeArea = await page.evaluate(() => {
    const fill = getComputedStyle(document.body, '::after')
    const dock = document.querySelector('.bottomNav')
    const dockStyle = getComputedStyle(dock)
    return {
      fillPosition: fill.position,
      fillBottom: fill.bottom,
      fillPointerEvents: fill.pointerEvents,
      dockPosition: dockStyle.position,
      dockBottom: dockStyle.bottom,
    }
  })

  expect(safeArea.fillPosition).toBe('fixed')
  expect(safeArea.fillBottom).toBe('0px')
  expect(safeArea.fillPointerEvents).toBe('none')
  expect(safeArea.dockPosition).toBe('absolute')
  expect(safeArea.dockBottom).toBe('10px')
})
