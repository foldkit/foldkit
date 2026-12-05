import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

const readAccentStyle = (locator: Locator) =>
  locator.evaluate(element => {
    const style = getComputedStyle(element)

    return {
      backgroundColor: style.backgroundColor,
      color: style.color,
      fontWeight: style.fontWeight,
    }
  })

const assertSharedStyles = async (
  page: Page,
  themePreference: 'Light' | 'Dark',
  colors: Readonly<{
    accentBackground: string
    accentForeground: string
    codeBackground: string
    codeForeground: string
  }>,
) => {
  await page.addInitScript(preference => {
    localStorage.setItem('theme-preference', JSON.stringify(preference))
  }, themePreference)

  await page.goto('/')

  const headerEffectUiLink = page
    .getByRole('link', { name: 'Effect UI', exact: true })
    .and(page.locator('header .button-accent'))
  await expect(headerEffectUiLink).toHaveCSS(
    'background-color',
    colors.accentBackground,
  )
  await expect(headerEffectUiLink).toHaveCSS('color', colors.accentForeground)
  await expect(headerEffectUiLink).toHaveCSS('font-weight', '400')

  const headerEffectUiStyle = await readAccentStyle(headerEffectUiLink)
  const landingCta = page
    .locator('main')
    .getByRole('link', { name: 'Explore Effect UI' })
  await expect
    .poll(() => readAccentStyle(landingCta))
    .toEqual(headerEffectUiStyle)

  await page.goto('/ui/button')

  const demoButton = page.getByRole('button', { name: 'Click me' })
  await expect
    .poll(() => readAccentStyle(demoButton))
    .toEqual(headerEffectUiStyle)

  await page.goto('/core/architecture')

  const diagram = page.locator('pre.code-surface').first()
  await expect(diagram).toHaveCSS('background-color', colors.codeBackground)
  await expect(diagram).toHaveCSS('color', colors.codeForeground)
}

test('keeps shared styles aligned in light mode', async ({ page }) => {
  await assertSharedStyles(page, 'Light', {
    accentBackground: 'rgb(77, 122, 21)',
    accentForeground: 'rgb(255, 255, 255)',
    codeBackground: 'rgb(255, 255, 255)',
    codeForeground: 'rgb(31, 35, 40)',
  })
})

test('keeps shared styles aligned in dark mode', async ({ page }) => {
  await assertSharedStyles(page, 'Dark', {
    accentBackground: 'rgb(130, 181, 54)',
    accentForeground: 'rgb(37, 59, 10)',
    codeBackground: 'rgb(13, 17, 23)',
    codeForeground: 'rgb(230, 237, 243)',
  })
})
