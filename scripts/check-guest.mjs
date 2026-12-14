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
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: width === 390 ? 844 : 960 },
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
    await page.getByLabel('Role').fill('Institutional Client Service');
    await page
      .getByLabel('Original job description')
      .fill('Coordinate onboarding.\nHandle NAV exceptions.');
    await page.getByLabel('Resume').fill('I reconciled portfolio records.');
    await button('Continue to setup').click();
    await page
      .getByLabel('Practice focus')
      .selectOption({ label: 'Handle NAV exceptions.' });
    await page.getByLabel(/Confirm this JD/).check();
    await button('Start text practice').click();
    await page.getByText(/NAV publication/).waitFor();
    const answer = page.getByLabel('Your response');
    const draft = 'I checked the two valuations against independent pricing.';
    await answer.fill(draft);
    await button('Pause').click();
    await button('Save & leave').click();
    await page.reload();
    await button('Resume session').click();
    assert.equal(await answer.inputValue(), draft);
    if (width === 390) {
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
