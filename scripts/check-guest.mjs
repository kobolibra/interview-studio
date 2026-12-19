// Run against the built guest app, in an isolated context with no login.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const url = process.argv[2] || 'http://127.0.0.1:4173/';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  proxy: process.env.TEST_PROXY
    ? { server: process.env.TEST_PROXY }
    : undefined,
});
try {
  await mkdir('test-results/screens', { recursive: true });
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 320 ? 640 : width === 390 ? 844 : 960 },
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.name));
    await page.route('**/api/**', (r) => {
      errors.push('unexpected API request');
      return r.abort();
    });
    const button = (name) => page.getByRole('button', { name, exact: true });
    const snap = async (name) => {
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.screenshot({
        path: 'test-results/screens/guest-' + width + '-' + name + '.png',
      });
    };
    await page.goto(url);
    await button('Local practice').click();
    await page.getByLabel('Company').fill('Example Funds');
    await page.locator('[name=role]').fill('Institutional Client Service');
    await page
      .getByLabel('Original job description')
      .fill('Coordinate onboarding.\nHandle NAV exceptions.');
    await page.getByLabel('Resume').fill('I reconciled portfolio records.');
    await button('Continue to setup').click();
    await page
      .getByLabel('Practice focus')
      .selectOption({ label: 'Handle NAV exceptions.' });
    assert.equal(await page.locator('.setup input[type=checkbox]').count(), 0);
    await button('Start text practice').click();
    await page.getByText(/NAV publication/).waitFor();
    const answer = page.getByLabel('Your response');
    const draft = 'I checked the two valuations against independent pricing.';
    await answer.fill(draft);
    await button('Pause').click();
    await button('Save & leave').click();
    const blank = async () => {
      for (const name of ['company', 'role', 'jd', 'resume'])
        assert.equal(
          await page.locator('.roleEditor [name=' + name + ']').inputValue(),
          '',
        );
      assert.equal(
        await page
          .locator('.setup,select[name=domain],select[name=jobFunction]')
          .count(),
        0,
      );
    };
    await page.locator('.setupRole').waitFor();
    assert.match(
      await page.locator('.continueRow').innerText(),
      /Résumé saved/,
    );
    await snap('studio');
    await page.reload();
    await button('Resume session').click();
    assert.equal(await answer.inputValue(), draft);
    if (width <= 390) {
      const submit = await button('Save response & continue').boundingBox();
      const nav = await page.locator('.sidebar').boundingBox();
      assert(
        submit && nav && submit.y + submit.height <= nav.y,
        'Submit button overlapped by navigation',
      );
      console.log(
        'Clearance above navigation',
        nav.y - submit.y - submit.height,
      );
    }
    await snap('resumed');
    await button('Save response & continue').click();
    await button('End & review').click();
    await button('Rehearse this question').first().click();
    await answer.fill(
      'I checked the valuation cut-off and quantified the difference before escalating.',
    );
    await button('Submit & review').click();
    await page.locator('.retryCompare').waitFor();
    assert((await page.locator('.retryCompare').innerText()).includes(draft));
    await page.locator('.retryCompare').scrollIntoViewIfNeeded();
    await snap('comparison');
    await button('Studio').click();
    await button('Review last session').waitFor();
    assert.match(await page.locator('.setupRole').innerText(), /Example Funds/i);
    assert.match(
      await page.locator('.fileBrief').textContent(),
      /reconciled portfolio records/,
    );
    await button('Studio').click();
    await button('New role').click();
    await blank();
    await page.locator('[name=company]').fill('Another institution');
    await page.locator('[name=role]').fill('Payments Lead');
    await page.locator('[name=jd]').fill('Manage payment exceptions.');
    await button('Continue to setup').click();
    assert.doesNotMatch(
      await page.locator('.fileBrief').textContent(),
      /reconciled portfolio records/,
    );
    await page.getByRole('button', { name: /^Opportunities/ }).click();
    await page
      .locator('.tabs button')
      .filter({ hasText: 'Example Funds' })
      .click();
    assert.match(await page.locator('.sessionLine').innerText(), /Completed/);
    await button('Review session').click();
    await page.locator('.retryCompare').waitFor();
    console.log(
      width,
      'clean Studio re-entry, role reuse, second role isolation, original report verified',
    );
    await button('Studio').click();
    await button('New role').click();
    await blank();
    await page.getByLabel('Company').fill('Example Operations');
    await page.locator('[name=role]').fill('Middle Office Lead');
    await page
      .getByLabel('Original job description')
      .fill(
        [
          'Oversee outsourced activity and monitor service levels.',
          'Manage trade settlement.',
          'Required Qualifications, Capabilities, And Skills',
          'Hold AMAC qualification',
        ].join('\n'),
      );
    await button('Continue to setup').click();
    await button('Start text practice').click();
    await page
      .getByText(/monthly SLA/)
      .first()
      .waitFor();
    await answer.fill(
      'I would reconcile the customer reports with raw incident records.',
    );
    await button('Save response & continue').click();
    await page
      .getByText(/reopened cases/)
      .first()
      .waitFor();
    await answer.fill('I would link repeat incidents to the original event.');
    await button('Save response & continue').click();
    await page
      .getByText(/custodian instruction/)
      .first()
      .waitFor();
    await button('End & review').click();
    await page.getByRole('button', { name: /^Opportunities/ }).click();
    await page
      .locator('.tabs button')
      .filter({ hasText: 'Example Operations' })
      .click();
    assert.equal(await page.locator('.topic').count(), 3);
    await button('Interviews').click();
    await snap('history');
    await page.locator('.roleHistory button').click();
    await page.locator('.turn').first().waitFor();
    await page.locator('.reviewGuide button').last().click();
    await answer.fill(
      'I would compare unresolved cases before and after the change.',
    );
    await button('Submit & review').click();
    await page.locator('.turn.candidate').first().waitFor();
    console.log(
      width,
      'whole role, targeted follow-up, next responsibility, history and drill passed',
    );
    assert.deepEqual(errors, []);
    console.log(
      width,
      'guest focus, pause, reload, draft, submit, review, retry and comparison passed, zero API requests',
    );
    await page.close();
  }
} finally {
  await browser.close();
}
