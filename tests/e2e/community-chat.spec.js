import { test, expect } from '@playwright/test'

test('community chat opens and displays sign-in form', async ({ page }) => {
  await page.goto('/?tab=community')

  await expect(page.getByRole('heading', { name: 'Сообщество SGFood' })).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByLabel('Пароль')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Войти в чат' })).toBeVisible()
})

test('registration mode asks for a username without submitting to production', async ({ page }) => {
  await page.goto('/?tab=community')

  await page.getByRole('button', { name: 'Регистрация' }).click()

  await expect(page.getByLabel('Никнейм')).toBeVisible()
  await expect(page.getByLabel('Email')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Создать аккаунт' })).toBeVisible()
})

test('main navigation can open the community tab', async ({ page }) => {
  await page.goto('/')

  await page.getByRole('button', { name: 'Чат' }).click()

  await expect(page.getByRole('heading', { name: 'Сообщество SGFood' })).toBeVisible()
})
