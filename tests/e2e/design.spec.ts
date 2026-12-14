import { test, expect } from '@playwright/test';
test('unseen role, edit consent, quota stop, private design, rehearsal and report', async ({
  page,
}, info) => {
  const jd = 'Restore estuary habitats.',
    cv = 'I surveyed tidal wetlands.';
  let calls = 0;
  await page.route('**/api/status', (r) =>
    r.fulfill({ json: { enabled: true, text: true } }),
  );
  await page.route('**/api/design', (r) => {
    const input = r.request().postDataJSON();
    expect(input.documents).toEqual({ jd, resume: cv, letter: '', focus: '' });
    expect(JSON.stringify(input)).not.toContain('REMOVE');
    calls++;
    if (calls === 1) return r.fulfill({ status: 429, json: {} });
    return r.fulfill({
      json: {
        industry: 'Conservation',
        jobFunction: 'Restoration',
        mission: 'Restore tidal flows',
        trajectory: 'Survey experience',
        stages: ['fieldwork', 'planning'].map((x) => ({
          competency: x,
          jdQuote: jd,
          cvQuote: cv,
          match: 'transferable',
          hypothesis: 'Check scope',
          question: 'Explain ' + x + ' at the marsh?',
          clarify: 'Your role in ' + x + '?',
          challenge: 'Which alternative for ' + x + '?',
          standard: 'private benchmark',
        })),
      },
    });
  });
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Add opportunity', exact: true })
    .click();
  await page.getByLabel('Company / 公司').fill('Synthetic');
  await page.getByLabel('Role / 岗位').fill('Tidal steward');
  await page.getByLabel('Original job description / JD 原文').fill(jd);
  await page.getByLabel('Resume / 简历').fill(cv + ' REMOVE');
  await page.getByRole('button', { name: 'Create preparation file' }).click();
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByRole('button', { name: 'Enter session' }).click();
  await page.getByRole('button', { name: 'Review materials' }).click();
  const dialog = page.getByRole('dialog'),
    agree = dialog.getByRole('checkbox'),
    generate = dialog.getByRole('button', { name: 'Generate interview' });
  await expect(generate).toBeDisabled();
  await agree.check();
  await dialog.getByLabel(/Résumé text/).fill(cv);
  await expect(generate).toBeDisabled();
  await page.screenshot({
    path: 'test-results/screens/' + info.project.name + '-materials.png',
  });
  await agree.check();
  await generate.click();
  await expect(dialog.getByRole('alert')).toContainText('Quota reached');
  await expect(generate).toBeDisabled();
  expect(calls).toBe(1);
  await agree.check();
  await generate.click();
  await expect(
    page.getByText('Personalized interview', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText('private benchmark')).toHaveCount(0);
  await page.getByRole('button', { name: 'Use offline text' }).click();
  await expect(page.getByText('Explain fieldwork at the marsh?')).toBeVisible();
  await page.getByLabel('Your response').fill('We did a survey.');
  await page.getByRole('button', { name: 'Save response & continue' }).click();
  await expect(page.getByText('Your role in fieldwork?')).toBeVisible();
  await page.getByRole('button', { name: 'End & review' }).click();
  await expect(page.getByText('Restoration · Conservation')).toBeVisible();
  await page.locator('.designReport summary').first().click();
  await expect(page.locator('.designReport')).toContainText(cv);
  expect(calls).toBe(2);
});
