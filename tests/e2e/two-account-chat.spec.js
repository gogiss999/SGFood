import { test, expect } from '@playwright/test'

const accountA = {
  email: process.env.E2E_USER_A_EMAIL,
  password: process.env.E2E_USER_A_PASSWORD,
  username: process.env.E2E_USER_A_USERNAME,
}
const accountB = {
  email: process.env.E2E_USER_B_EMAIL,
  password: process.env.E2E_USER_B_PASSWORD,
  username: process.env.E2E_USER_B_USERNAME,
}

const credentialsAvailable = [
  accountA.email, accountA.password, accountA.username,
  accountB.email, accountB.password, accountB.username,
].every(Boolean)

test('two test accounts can exchange messages and retain chat history', async ({ browser }) => {
  test.skip(!credentialsAvailable, 'Set the six E2E_USER_* environment variables to enable the two-account integration test.')
  test.skip(accountA.email === accountB.email, 'The two integration-test accounts must be different.')

  const contextA = await browser.newContext()
  const contextB = await browser.newContext()
  const pageA = await contextA.newPage()
  const pageB = await contextB.newPage()
  const message = `SGFood E2E history check ${Date.now()}`

  try {
    // Sign in both pre-created test accounts in isolated browser contexts.
    await pageA.goto('/?tab=community')
    await pageA.getByLabel('Email').fill(accountA.email)
    await pageA.getByLabel('Пароль').fill(accountA.password)
    await pageA.getByRole('button', { name: 'Войти в чат' }).click()
    await expect(pageA.getByPlaceholder('Найти по никнейму…')).toBeVisible({ timeout: 20_000 })

    await pageB.goto('/?tab=community')
    await pageB.getByLabel('Email').fill(accountB.email)
    await pageB.getByLabel('Пароль').fill(accountB.password)
    await pageB.getByRole('button', { name: 'Войти в чат' }).click()
    await expect(pageB.getByPlaceholder('Найти по никнейму…')).toBeVisible({ timeout: 20_000 })

    // Account A finds account B and opens their direct conversation.
    await pageA.getByPlaceholder('Найти по никнейму…').fill(accountB.username)
    const resultB = pageA.getByRole('button').filter({ hasText: `@${accountB.username}` })
    await expect(resultB).toBeVisible({ timeout: 15_000 })
    await resultB.click()

    // Send a uniquely identifiable message from A to B.
    await pageA.getByPlaceholder('Сообщение…').fill(message)
    await pageA.getByRole('button', { name: 'Отправить' }).click()
    await expect(pageA.getByText(message)).toBeVisible({ timeout: 15_000 })

    // Refresh B's conversation list, open A's chat, and verify delivery.
    await pageB.getByRole('button', { name: 'Обновить' }).click()
    const chatWithA = pageB.getByRole('button').filter({ hasText: `@${accountA.username}` })
    await expect(chatWithA).toBeVisible({ timeout: 15_000 })
    await chatWithA.click()
    await expect(pageB.getByText(message)).toBeVisible({ timeout: 20_000 })

    // Reload A and verify the message remains in the persisted conversation history.
    await pageA.reload()
    await expect(pageA.getByPlaceholder('Найти по никнейму…')).toBeVisible({ timeout: 20_000 })
    const chatWithB = pageA.getByRole('button').filter({ hasText: `@${accountB.username}` })
    await expect(chatWithB).toBeVisible({ timeout: 15_000 })
    await chatWithB.click()
    await expect(pageA.getByText(message)).toBeVisible({ timeout: 15_000 })
  } finally {
    await contextA.close()
    await contextB.close()
  }
})
