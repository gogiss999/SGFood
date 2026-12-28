import { test, expect } from '@playwright/test'

test('app shell and dock share the full viewport without a detached bottom strip', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.app')).toBeVisible()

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
    }
  })

  expect(geometry.position).toBe('fixed')
  expect(geometry.top).toBe(0)
  expect(Math.abs(geometry.bottom - geometry.viewportHeight)).toBeLessThanOrEqual(1)
  expect(geometry.dockPosition).toBe('absolute')
  expect(geometry.dockBottom).toBe('0px')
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

test('standard dock destinations use color only, without active tiles or focus boxes', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.bottomNav')).toBeVisible()
  const more = page.locator('.bottomNav button[data-tab="more"]')
  await more.click()
  const appearance = await more.evaluate(button => {
    const buttonStyle = getComputedStyle(button)
    const iconStyle = getComputedStyle(button.querySelector('svg'))
    return {
      buttonBackground: buttonStyle.backgroundColor,
      buttonBorder: buttonStyle.borderWidth,
      buttonOutline: buttonStyle.outlineStyle,
      buttonShadow: buttonStyle.boxShadow,
      iconBackground: iconStyle.backgroundColor,
      iconBorder: iconStyle.borderWidth,
      iconRadius: iconStyle.borderRadius,
      iconShadow: iconStyle.boxShadow,
    }
  })
  expect(appearance.buttonBackground).toBe('rgba(0, 0, 0, 0)')
  expect(appearance.buttonBorder).toBe('0px')
  expect(appearance.buttonOutline).toBe('none')
  expect(appearance.buttonShadow).toBe('none')
  expect(appearance.iconBackground).toBe('rgba(0, 0, 0, 0)')
  expect(appearance.iconBorder).toBe('0px')
  expect(appearance.iconRadius).toBe('0px')
  expect(appearance.iconShadow).toBe('none')
})

test('inbox toolbar stays horizontal and conversation rows have breathing room', async ({ page }) => {
  await page.goto('/')
  const geometry = await page.evaluate(() => {
    const fixture = document.createElement('div')
    fixture.className = 'app chat-tab-active'
    fixture.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;z-index:9999'
    fixture.innerHTML = `
      <main><div class="communityScreen"><section class="chatPanel">
        <div class="chatTitleRow"><div><h2>Сообщения</h2><small>@test</small></div>
          <button class="chatIconButton">1</button><button class="chatIconButton">2</button><button class="chatIconButton">3</button>
        </div>
        <div class="chatSearch"></div><div class="chatList"><button class="chatListItem">Friend</button></div>
      </section></div></main><nav class="bottomNav"></nav>`
    document.body.appendChild(fixture)
    const buttons = [...fixture.querySelectorAll('.chatTitleRow > .chatIconButton')]
    const search = fixture.querySelector('.chatSearch').getBoundingClientRect()
    const item = fixture.querySelector('.chatListItem').getBoundingClientRect()
    const result = {
      display: getComputedStyle(fixture.querySelector('.chatTitleRow')).display,
      direction: getComputedStyle(fixture.querySelector('.chatTitleRow')).flexDirection,
      buttonTops: buttons.map(button => Math.round(button.getBoundingClientRect().top)),
      searchToItemGap: Math.round(item.top - search.bottom),
    }
    fixture.remove()
    return result
  })
  expect(geometry.display).toBe('flex')
  expect(geometry.direction).toBe('row')
  expect(new Set(geometry.buttonTops).size).toBe(1)
  expect(geometry.searchToItemGap).toBeGreaterThanOrEqual(8)
})

test('keyboard visual viewport moves and sizes the app frame as one unit', async ({ page }) => {
  await page.goto('/')
  const geometry = await page.evaluate(() => {
    const fixture = document.createElement('div')
    fixture.className = 'app'
    fixture.style.cssText = '--sg-viewport-top: 24px; --sg-viewport-height: 320px; position:fixed;z-index:9999'
    document.body.appendChild(fixture)
    const rect = fixture.getBoundingClientRect()
    const result = { top: rect.top, height: rect.height }
    fixture.remove()
    return result
  })
  expect(geometry.top).toBe(24)
  expect(geometry.height).toBe(320)
})
