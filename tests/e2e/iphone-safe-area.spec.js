import { test, expect } from '@playwright/test'

test('app shell fills the iPhone viewport without a detached bottom strip', async ({ page }) => {
  await page.goto('/')

  const geometry = await page.evaluate(() => {
    const app = document.querySelector('.app')
    const dock = document.querySelector('.bottomNav')
    const rect = app.getBoundingClientRect()
    const style = getComputedStyle(app)
    return {
      top: rect.top,
      bottom: rect.bottom,
      viewportHeight: window.innerHeight,
      position: style.position,
      bottomInset: style.bottom,
      bodyAfter: getComputedStyle(document.body, '::after').content,
      dockPosition: getComputedStyle(dock).position,
      dockBottom: getComputedStyle(dock).bottom,
      appBackground: getComputedStyle(app).backgroundImage,
      bodyBackground: getComputedStyle(document.body).backgroundImage,
      rootBackground: getComputedStyle(document.querySelector('#root')).backgroundImage,
    }
  })

  expect(geometry.position).toBe('fixed')
  expect(geometry.top).toBe(0)
  expect(Math.abs(geometry.bottom - geometry.viewportHeight)).toBeLessThanOrEqual(1)
  expect(geometry.bottomInset).toBe('0px')
  expect(geometry.bodyAfter).toBe('none')
  expect(geometry.dockPosition).toBe('absolute')
  expect(geometry.dockBottom).toBe('10px')
  expect(geometry.bodyBackground).toBe(geometry.appBackground)
  expect(geometry.rootBackground).toBe(geometry.appBackground)
})
