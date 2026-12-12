import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test('navigation pages accessibility and screenshots', async ({
  page,
}, info) => {
  await page.goto('/');
  for (const name of [
    'Overview',
    'Opportunities',
    'Studio',
    'Performance',
    'Knowledge',
    'Settings',
  ]) {
    await page.getByRole('button', { name, exact: true }).click();
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    await page.screenshot({
      path: `test-results/screens/${info.project.name}-nav-${name.toLowerCase()}.png`,
      fullPage: true,
    });
    expect
      .soft(
        results.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
      )
      .toEqual([]);
  }
});
