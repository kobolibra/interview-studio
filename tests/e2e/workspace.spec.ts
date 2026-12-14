import { test, expect } from '@playwright/test';
test('local preparation, practice, review and persistence', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Practice for the role you want.' }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/screens/${testInfo.project.name}-overview.png`,
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Add opportunity', exact: true })
    .click();
  await page.getByLabel('Company / 公司').fill('Benchmark Bank');
  await page.getByLabel('Role / 岗位').fill('Transaction Banking Manager');
  await page
    .getByLabel('Original job description / JD 原文')
    .fill(
      'Lead cash management solutions for corporate clients.\nManage risk and cross-functional delivery.',
    );
  await page
    .getByLabel('Resume / 简历')
    .fill(
      'Synthetic benchmark fixture. Led a reconciliation improvement project.',
    );
  await page
    .getByRole('button', { name: 'Create preparation file', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Transaction Banking Manager' }),
  ).toBeVisible();
  await page.getByRole('checkbox').first().check();
  await expect(page.getByText('Evidence check')).toBeVisible();
  await page.screenshot({
    path: `test-results/screens/${testInfo.project.name}-opportunity.png`,
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByLabel('Practice focus').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Enter session' }).click();
  await page.getByRole('button', { name: 'Use offline text' }).click();
  await page
    .getByLabel('Your response')
    .fill(
      'I personally mapped reconciliation exceptions, compared two solutions and led a pilot that reduced manual work.',
    );
  await page.getByRole('button', { name: 'Save response & continue' }).click();
  await expect(
    page.getByText(
      'What specifically did you do, and which decisions were yours?',
    ),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/screens/${testInfo.project.name}-studio.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'End & review' }).click();
  await expect(page.getByText('AI assessment not run')).toBeVisible();
  await expect(page.locator('.reviewGuide a').first()).toContainText(
    'compared two solutions',
  );
  await page.locator('.reviewGuide a').first().click();
  await expect(page.locator('.turn:target')).toContainText(
    'compared two solutions',
  );
  await page
    .getByLabel('Reflection & next practice')
    .fill('Bring the measured result and my individual contribution.');
  await page.getByRole('button', { name: 'Save reflection' }).click();
  await expect(
    page.getByRole('button', { name: 'Saved', exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/screens/${testInfo.project.name}-report.png`,
    fullPage: true,
  });
  await page.reload();
  await page.getByRole('button', { name: 'Performance', exact: true }).click();
  await expect(page.getByText('Transaction Banking Manager')).toBeVisible();
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test('knowledge provenance and confirmation', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Knowledge', exact: true }).click();
  await page.getByRole('button', { name: 'Add a story', exact: true }).click();
  await page.getByLabel('Story title').fill('Synthetic test story');
  await page.getByLabel('ACTION', { exact: true }).fill('I mapped a process.');
  await page
    .getByLabel('Source / provenance')
    .fill('Synthetic benchmark, not user data');
  await page.getByRole('button', { name: 'Save story' }).click();
  await expect(page.getByText('Needs confirmation · v1')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm my experience' }).click();
  await expect(page.getByText('Confirmed · v2')).toBeVisible();
});
test('locked mic, paused session reload and individual question replay', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Add opportunity', exact: true })
    .click();
  await page.getByLabel('Company / 公司').fill('Synthetic');
  await page.getByLabel('Role / 岗位').fill('Manager');
  await page
    .getByLabel('Original job description / JD 原文')
    .fill('Manage risk');
  await page.getByRole('button', { name: 'Create preparation file' }).click();
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByRole('button', { name: 'Enter session' }).click();
  await expect(
    page.getByRole('button', { name: 'Start live voice' }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Use offline text' }).click();
  await page.getByLabel('Your response').fill('Unsent draft saved locally');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByText('Save & leave').click();
  await page.reload();
  await page.getByRole('button', { name: 'Studio', exact: true }).click();
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.getByRole('button', { name: 'Use offline text' }).click();
  await expect(page.getByLabel('Your response')).toHaveValue(
    'Unsent draft saved locally',
  );
  await page.getByText('End & review').click();
  await page.getByText('Unsent drafts · excluded from assessment').click();
  await expect(page.locator('.turn')).not.toContainText([
    'Unsent draft saved locally',
  ]);
  await page.getByText('Rehearse this question').click();
  await expect(page.getByText(/Tell me about an experience/)).toBeVisible();
  await page.getByText('End & review').click();
  await page.getByRole('button', { name: 'Studio', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Enter session' }),
  ).toBeVisible();
  await expect(page.getByText('Saved session')).toHaveCount(0);
});
test('backup conflicts roll back earlier writes and deletion respects unrelated storage', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const upload = page.locator('input[type=file]').last();
  const story = {
    id: 's',
    title: 'Current',
    situation: '',
    task: '',
    action: 'Reviewed a pilot',
    result: '',
    reflection: '',
    source: 'fixture',
    confirmed: true,
    version: 1,
    updated: 1,
  };
  const payload = {
    version: 1,
    stories: [story],
    sessions: [],
    opportunities: [],
  };
  const load = (data: unknown) =>
    upload.setInputFiles({
      name: 'test.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    });
  await load(payload);
  await expect(page.getByText('Imported 1 · unchanged 0')).toBeVisible();
  await load(payload);
  await expect(page.getByText('Imported 0 · unchanged 1')).toBeVisible();
  await load({
    ...payload,
    opportunities: [
      {
        id: 'op',
        role: 'Risk',
        company: 'Rollback Bank',
        jd: '',
        resume: '',
        domain: 'General professional',
        level: 'Manager',
        created: 1,
        requirements: [],
      },
    ],
    stories: [{ ...story, title: 'Older' }],
  });
  await expect(page.getByText(/Conflicting or duplicate/)).toBeVisible();
  await page
    .getByRole('button', { name: 'Opportunities', exact: true })
    .click();
  await expect(page.getByText('Rollback Bank')).toHaveCount(0);
  await page.getByRole('button', { name: 'Knowledge', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Current' })).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('unrelated', 'keep'));
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page.getByText('Local data deleted.')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('unrelated'))).toBe(
    'keep',
  );
});
test('same industry, distinct job function and selected résumé evidence', async ({
  page,
}, info) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Add opportunity', exact: true })
    .click();
  await page.getByLabel('Company / 公司').fill('Fixture Bank');
  await page.getByLabel('Role / 岗位').fill('Client Service Executive');
  await page
    .getByLabel('Business domain')
    .selectOption('Securities services & custody');
  await page
    .getByLabel('Original job description')
    .fill('Own client escalation and service delivery.');
  await page.getByLabel('Resume / 简历').fill('KYC case 12345');
  await page.getByRole('button', { name: 'Create preparation file' }).click();
  await page.getByRole('checkbox').first().check();
  await page.getByLabel('Verified résumé line').selectOption({ index: 1 });
  await expect(
    page.getByText(/Practice topic · Financial crime/),
  ).toBeVisible();
  await page.screenshot({
    path: 'test-results/screens/' + info.project.name + '-function.png',
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByRole('button', { name: 'Enter session' }).click();
  await page.getByText('Use offline text').click();
  await expect(page.locator('.transcript')).toContainText('Financial crime');
  await expect(page.locator('.transcript')).not.toContainText('12345');
});

test('role-specific review links source to practice and overview', async ({
  page,
}, info) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Add opportunity', exact: true })
    .click();
  await page.getByLabel('Company / 公司').fill('Example Bank');
  await page.getByLabel('Role / 岗位').fill('Senior Relationship Manager, FIG');
  await page
    .getByLabel('Original job description')
    .fill('Develop institutional client relationships.');
  await page.getByRole('button', { name: 'Create preparation file' }).click();
  await page.getByRole('checkbox').first().check();
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByLabel('Feedback language').selectOption('English');
  await page.getByRole('button', { name: 'Enter session' }).click();
  await page.getByText('Use offline text').click();
  await page
    .getByLabel('Your response')
    .fill('We coordinated three teams to resolve the issue.');
  await page.getByText('Save response & continue').click();
  await expect(page.locator('.transcript')).toContainText(
    'personally originate',
  );
  await page.getByText('End & review').click();
  await expect(page.locator('.probe a')).toContainText('three teams');
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await expect(page.locator('.desk')).toContainText('personally originate');
  await page.screenshot({
    path: 'test-results/screens/' + info.project.name + '-desk.png',
    fullPage: true,
  });
  await page.locator('.desk button').click();
  await page.getByText('Practice this probe').click();
  await expect(page.locator('.transcript')).toContainText(
    'personally originate',
  );
});
