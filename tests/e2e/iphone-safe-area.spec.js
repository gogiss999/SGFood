import { test, expect } from '@playwright/test'

test('app shell and dock share the full viewport without a detached bottom strip', async ({ page }) => {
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
      dockPosition: getComputedStyle(dock).position,
      dockBottom: getComputedStyle(dock).bottom,
      appBackground: style.backgroundColor,
      bodyBackground: getComputedStyle(document.body).backgroundColor,
      rootBackground: getComputedStyle(document.querySelector('#root')).backgroundColor,
    }
  })

  expect(geometry.position).toBe('fixed')
  expect(geometry.top).toBe(0)
  expect(Math.abs(geometry.bottom - geometry.viewportHeight)).toBeLessThanOrEqual(1)
  expect(geometry.dockPosition).toBe('absolute')
  expect(geometry.dockBottom).toBe('0px')
  expect(geometry.bodyBackground).toBe(geometry.appBackground)
  expect(geometry.rootBackground).toBe(geometry.appBackground)
})

test('fullscreen chat composer ends flush with the app viewport edge', async ({ page }) => {
  await page.goto('/')

  const geometry = await page.evaluate(() => {
    const fixture = document.createElement('div')
    fixture.className = 'app'
    fixture.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;z-index:9999'
    fixture.innerHTML = `
      <main>
        <div class="communityScreen">
          <section class="chatPanel chatPanelHasConversation">
            <div class="chatConversationFullscreen">
              <header class="chatConversationTopbar"></header>
              <div class="chatMessages"></div>
              <form class="chatComposer"><input/><button type="button">Send</button></form>
            </div>
          </section>
        </div>
      </main>`
    document.body.appendChild(fixture)

    const fullscreen = fixture.querySelector('.chatConversationFullscreen')
    const composer = fixture.querySelector('.chatComposer')
    const fullscreenRect = fullscreen.getBoundingClientRect()
    const composerRect = composer.getBoundingClientRect()
    const result = {
      bottomGap: Math.round((fullscreenRect.bottom - composerRect.bottom) * 100) / 100,
      fullscreenPaddingBottom: getComputedStyle(fullscreen).paddingBottom,
      composerPosition: getComputedStyle(composer).position,
    }
    fixture.remove()
    return result
  })

  expect(geometry.fullscreenPaddingBottom).toBe('0px')
  expect(geometry.composerPosition).toBe('relative')
  expect(geometry.bottomGap).toBe(0)
})
