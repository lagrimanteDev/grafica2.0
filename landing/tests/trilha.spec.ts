import { test, expect } from '@playwright/test';

const ids = ['inicio', 'atendimento', 'producao', 'lancamento', 'historico', 'gestao', 'equipe', 'configuracoes', 'diferenciais', 'recursos', 'demonstracao'];

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`trilha (${reducedMotion}): cada link leva ao capítulo e o marca como atual`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('./', { waitUntil: 'networkidle' });
    const trilha = page.getByRole('navigation', { name: 'Capítulos' });
    // ida e volta, para cobrir saltos para trás
    for (const id of [...ids, ...[...ids].reverse()]) {
      await trilha.locator(`a[href="#${id}"]`).click();
      await expect(trilha.locator('a[aria-current]')).toHaveAttribute('href', `#${id}`);
    }
  });
}

test('trilha: não aparece no celular', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await expect(page.locator('.trilha')).toBeHidden();
});
