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
    .getByRole('button', { name: 'Prepare interview', exact: true })
    .click();
  await page.getByLabel('Company').fill('Benchmark Bank');
  await page.getByLabel('Role').fill('Transaction Banking Manager');
  await page
    .getByLabel('Original job description')
    .fill(
      'Lead cash management solutions for corporate clients.\nManage risk and cross-functional delivery.',
    );
  await page
    .getByLabel('Resume')
    .fill(
      'Synthetic benchmark fixture. Led a reconciliation improvement project.',
    );
  await page
    .getByRole('button', { name: 'Continue to setup', exact: true })
    .click();
  await page.getByRole('button', { name: /^Opportunities/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Transaction Banking Manager' }),
  ).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await expect(page.locator('.roleAnalysis h2')).toBeVisible();
  await page.screenshot({
    path: `test-results/screens/${testInfo.project.name}-opportunity.png`,
    fullPage: true,
  });
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByLabel('Practice focus').selectOption({ index: 1 });
  await page
    .getByRole('button', { name: 'Practise without an AI plan' })
    .click();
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
  await expect(page.getByRole('button', { name: /Benchmark Bank · Transaction Banking Manager/ })).toBeVisible();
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
    .getByRole('button', { name: 'Prepare interview', exact: true })
    .click();
  await page.getByLabel('Company').fill('Synthetic');
  await page.getByLabel('Role').fill('Manager');
  await page.getByLabel('Original job description').fill('Manage risk');
  await page.getByRole('button', { name: 'Continue to setup' }).click();
  await page
    .getByRole('button', { name: 'Practise without an AI plan' })
    .click();
  await expect(
    page.getByRole('button', { name: 'Start live voice' }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Use offline text' }).click();
  await page.getByLabel('Your response').fill('Unsent draft saved locally');
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByText('Save & leave').click();
  await page.reload();
  await page.getByRole('button', { name: 'Studio', exact: true }).click();
  await page
    .getByRole('button', { name: /Synthetic.*Manager.*Resume session/ })
    .click();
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
  await expect(page.locator('.setupRole')).toContainText('Synthetic');
  await page.getByRole('button', { name: 'Review last session' }).click();
  await expect(page.locator('#review-timeline')).toBeVisible();
  await page.getByRole('button', { name: 'Studio', exact: true }).click();
  await page.getByRole('button', { name: 'New role' }).click();
  await expect(page.locator('.roleEditor [name=company]')).toHaveValue('');
  await expect(page.locator('.setup')).toHaveCount(0);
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
    .getByRole('button', { name: 'Prepare interview', exact: true })
    .click();
  await page.getByLabel('Company').fill('Fixture Bank');
  await page.getByLabel('Role').fill('Client Service Executive');
  await expect(page.getByLabel('Business domain')).toHaveCount(0);
  await expect(page.getByLabel('Job function')).toHaveCount(0);
  await page
    .getByLabel('Original job description')
    .fill('Own client escalation and service delivery.');
  await page.getByLabel('Resume').fill('KYC case 12345');
  await page.getByRole('button', { name: 'Continue to setup' }).click();
  await page.getByRole('button', { name: /^Opportunities/ }).click();
  await page.locator('.topic > summary').first().click();
  await page.locator('.topicTools > summary').first().click();
  await page
    .getByLabel('Verified résumé line')
    .first()
    .selectOption({ index: 1 });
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
  await page
    .getByRole('button', { name: 'Practise without an AI plan' })
    .click();
  await page.getByText('Use offline text').click();
  await expect(page.locator('.transcript')).toContainText('Financial crime');
  await expect(page.locator('.transcript')).not.toContainText('12345');
});

test('role-specific review links source to practice and overview', async ({
  page,
}, info) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Prepare interview', exact: true })
    .click();
  await page.getByLabel('Company').fill('Example Bank');
  await page.getByLabel('Role').fill('Senior Relationship Manager, FIG');
  await page
    .getByLabel('Original job description')
    .fill('Develop institutional client relationships.');
  await page.getByRole('button', { name: 'Continue to setup' }).click();
  await page.getByRole('button', { name: /^Opportunities/ }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.locator('.setupMore summary').click();
  await page.getByLabel('Feedback language').selectOption('English');
  await page
    .getByRole('button', { name: 'Practise without an AI plan' })
    .click();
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

test('one role editor keeps historical snapshots and invalidates stale evidence', async ({
  page,
}, info) => {
  await page.goto('/');
  const click = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  await click('Opportunities');
  await expect(page.getByRole('button', { name: 'New role' })).toHaveCount(1);
  await expect(
    page.getByText(/Add opportunity|Create preparation file/),
  ).toHaveCount(0);
  await click('New role');
  await page.locator('[name=company]').fill('Fixture');
  await page.locator('[name=role]').fill('Custody lead');
  await page.locator('[name=jd]').fill('Own onboarding.\nCoordinate KYC.');
  await page.locator('[name=resume]').fill('Managed client migrations.');
  await click('Continue to setup');
  await click(/^Opportunities/);
  await page.locator('.topic > summary').first().click();
  await page.locator('.topicTools > summary').first().click();
  await page
    .getByLabel('Verified résumé line')
    .first()
    .selectOption({ index: 1 });
  await click('Set up interview');
  await click('Practise without an AI plan');
  await click('Save & leave');
  await click(/^Opportunities/);
  await click('Edit materials');
  await page
    .locator('[name=jd]')
    .fill('Own onboarding.\nLead implementations.');
  await page.locator('[name=resume]').fill('Led change.');
  await click('Continue to setup');
  await expect(page.locator('.setupRole')).toContainText('Custody lead');
  await click(/^Opportunities/);
  await page.locator('.topic > summary').first().click();
  await page.locator('.topicTools > summary').first().click();
  await expect(page.getByLabel('Verified résumé line').first()).toHaveValue('');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  const records = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('next-journey-interview-studio');
      r.onsuccess = () => resolve(r.result);
    });
    const snapshot = await new Promise<any[]>((resolve) => {
      const r = db.transaction('sessions').objectStore('sessions').getAll();
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return snapshot.map((s) => s.snapshot.opportunity.resume);
  });
  expect(records).toEqual(['Managed client migrations.']);
  await click('New role');
  await page.locator('[name=role]').fill('Different role');
  page.once('dialog', (d) => d.dismiss());
  await click('Cancel');
  await expect(page.locator('[name=role]')).toHaveValue('Different role');
  page.once('dialog', (d) => d.accept());
  await click('Cancel');
  await expect(page.locator('.dossier')).toContainText('Custody lead');
});
test('session-only focus, captions off, pause, retry comparison and a second role', async ({
  page,
}, info) => {
  await page.goto('/');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('Prepare interview').click();
  await page.getByLabel('Company').fill('Example Custody');
  await page.getByLabel('Role').fill('Client Service Manager');
  await page
    .getByLabel('Original job description')
    .fill('Oversee client onboarding.\nHandle NAV exceptions.');
  await page
    .getByLabel('Resume')
    .fill('I mapped breaks in a reconciliation process.');
  await button('Continue to setup').click();
  await page
    .getByLabel('Practice focus')
    .selectOption({ label: 'Handle NAV exceptions.' });
  await expect(page.locator('.setup input[type=checkbox]')).toHaveCount(0);
  await button('Practise without an AI plan').click();
  await page.getByLabel('Show transcript').uncheck();
  await button('Use offline text').click();
  await expect(page.locator('.currentPrompt')).toContainText(
    'Handle NAV exceptions.',
  );
  await expect(page.locator('.currentPrompt h2')).toContainText(
    'NAV publication',
  );
  const answer = page.getByLabel('Your response');
  await answer.fill('I investigated the reconciliation break.');
  await button('Pause').click();
  await button('Save & leave').click();
  await page.reload();
  await button('Resume session').click();
  await button('Use offline text').click();
  await expect(answer).toHaveValue('I investigated the reconciliation break.');
  await answer.press('Control+Enter');
  await expect(page.locator('.currentPrompt h2')).not.toContainText(
    'Handle NAV exceptions.',
  );
  await page.screenshot({
    path: 'test-results/screens/' + info.project.name + '-writing.png',
    fullPage: true,
  });
  await button('End & review').click();
  await button('Rehearse this question').first().click();
  await button('Use offline text').click();
  await answer.fill('I compared both ledgers and isolated a stale price.');
  await button('Submit & review').click();
  await expect(page.locator('.retryCompare')).toContainText('investigated');
  await expect(page.locator('.retryCompare')).toContainText('both ledgers');
  await page.screenshot({
    path: 'test-results/screens/' + info.project.name + '-compare.png',
    fullPage: true,
  });
  await button('Overview').click();
  await button('New role').click();
  await page.locator('input[name=company]').fill('Example Payments');
  await page.locator('input[name=role]').fill('Product Manager');
  await page.locator('[name=jd]').fill('Launch new payment rails.');
  await expect(page.locator('[name=resume]')).toHaveValue('');
  await button('Continue to setup').click();
  await expect(page.getByLabel('Practice focus')).not.toContainText('NAV');
  await expect(page.locator('.resume')).toHaveCount(0);
  await page.getByRole('button', { name: /^Opportunities/ }).click();
  await page
    .locator('.tabs button')
    .filter({ hasText: 'Example Custody' })
    .click();
  await expect(page.locator('.requirement input:checked')).toHaveCount(0);
});
import { bilingual } from '../bilingual';
test('bilingual role analysis goes directly to a drill without any JD checklist', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: '中文' }).click();
  const click = (name: string | RegExp) =>
    page.getByRole('button', { name, exact: typeof name === 'string' }).click();
  await click('准备面试');
  await page.locator('[name=company]').fill('Example Funds');
  await page.locator('[name=role]').fill('Middle Office Lead');
  await page.locator('[name=jd]').fill(bilingual);
  await click('继续设置面试');
  await expect(page.locator('[name=focusId] option')).toHaveCount(15);
  await click(/^目标岗位/);
  await expect(page.locator('.topic')).toHaveCount(14);
  await expect(page.locator('.roleAnalysis')).not.toContainText(
    'Required Qualifications',
  );
  await expect(page.locator('.roleAnalysis')).toContainText('基金从业资格');
  await expect(page.locator('.roleAnalysis')).toContainText('ETF');
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await page.getByText('外包监督与服务水平管理', { exact: true }).click();
  await expect(page.locator('.topic[open] blockquote')).toHaveCount(2);
  await page.screenshot({
    path: 'test-results/screens/' + info.project.name + '-role-map.png',
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect(page.locator('.topic[open]').getByRole('button')).toHaveCount(1);
  await expect(page.locator('.topic[open] .topicTools')).toHaveCount(1);
  await click('原始材料');
  await expect(page.locator('.workspaceFiles .sourcequote').first()).toHaveText(
    bilingual,
  );
  await expect(page.getByText('删除岗位')).toBeVisible();
  await click('面试记录');
  await expect(page.locator('.roleHistory button')).toHaveCount(0);
  await click('岗位分析');
  await expect(page.getByText('删除岗位')).toBeHidden();
  await click('练习此项');
  await expect(page.locator('[name=mode]')).toHaveValue('Focused Drill');
  await expect(page.locator('.focusCheck')).toContainText('监督离岸');
  await expect(page.locator('.setup input[type=checkbox]')).toHaveCount(0);
  await expect(page.locator('.fileBrief')).toContainText(
    'Required Qualifications',
  );
});
