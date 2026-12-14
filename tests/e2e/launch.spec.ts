import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
for (const zh of [false, true])
  test(
    'direct application to prepared studio without an empty session ' +
      (zh ? 'Chinese' : 'English'),
    async ({ page }, info) => {
      const t = (a: string, b: string) => (zh ? b : a);
      let calls = 0;
      const jd = 'Coordinate institutional onboarding across time zones.',
        resume = 'I managed a custody migration.';
      const snap = async (tag: string) => {
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
        await page.screenshot({
          path:
            'test-results/screens/' +
            info.project.name +
            '-' +
            (zh ? 'cn' : 'en') +
            '-' +
            tag +
            '.png',
          fullPage: true,
        });
      };
      const check = async () => {
        const r = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect
          .soft(r.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]))
          .toEqual([]);
      };
      await page.route('**/api/status', (r) =>
        r.fulfill({ json: { enabled: true, text: true } }),
      );
      await page.route('**/api/design', (r) => {
        calls++;
        expect(r.request().postDataJSON().round).toBe('Recruiter');
        expect(r.request().postDataJSON().documents).toEqual({
          jd,
          resume,
          letter: '',
          focus: '',
        });
        return r.fulfill({
          json: {
            mission: 'Protect institutional client service during a migration.',
            jobFunction: 'Client Service',
            industry: 'Custody',
            trajectory: 'Private candidate summary',
            stages: ['Ownership', 'Escalation'].map((x) => ({
              competency: x,
              jdQuote: jd,
              cvQuote: resume,
              match: 'transferable',
              hypothesis: 'Check scope',
              question: x + ' first question?',
              clarify: x + ' clarify?',
              challenge: x + ' alternatives?',
              standard: 'Hidden standard',
            })),
          },
        });
      });
      await page.goto('/');
      if (zh) await page.getByRole('button', { name: '中文' }).click();
      const button = (name: string) =>
        page.getByRole('button', { name, exact: true });
      await button(t('Prepare interview', '准备面试')).click();
      await page.getByLabel(t('Company', '公司')).fill('Example Bank');
      await page
        .getByLabel(t('Role', '岗位'), { exact: true })
        .fill('Institutional Client Service VP');
      await page.getByLabel(t('Original job description', 'JD 原文')).fill(jd);
      await page
        .getByLabel(zh ? '简历 · 选填' : 'Resume · Optional')
        .fill(resume);
      await button(t('Continue to setup', '继续设置面试')).click();
      const round = page.getByLabel(t('Interview round', '面试轮次'));
      await expect(round.locator('option:checked')).toHaveText(
        t('Hiring Manager', '用人经理'),
      );
      await round.selectOption({ label: t('Recruiter', '招聘初筛') });
      await button(t('Edit materials', '编辑材料')).click();
      await expect(
        page.getByLabel(zh ? '简历 · 选填' : 'Resume · Optional'),
      ).toHaveValue(resume);
      await button(t('Continue to setup', '继续设置面试')).click();
      await expect(page.locator('select[name=round]')).toHaveValue('Recruiter');
      const prepare = button(
        t('Review materials & design interview', '核对材料并定制面试'),
      );
      await expect(prepare).toBeEnabled();
      if (info.project.name === 'mobile-chrome') {
        const action = await prepare.boundingBox(),
          nav = await page.locator('.sidebar').boundingBox();
        expect(action!.y + action!.height).toBeLessThan(nav!.y);
      }
      await snap('setup');
      if (!zh) await check();
      await prepare.click();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.locator('.resume')).toHaveCount(0);
      expect(calls).toBe(0);
      await prepare.click();
      const d = page.getByRole('dialog');
      await d.getByRole('checkbox').check();
      await button(t('Generate interview', '生成面试方案')).click();
      await expect(page.locator('.readyBrief')).toContainText('Client Service');
      await expect(page.getByText('Hidden standard')).toHaveCount(0);
      await expect(page.getByText('Private candidate summary')).toHaveCount(0);
      await expect(page.getByText('Ownership first question?')).toHaveCount(0);
      await snap('ready');
      if (!zh) await check();
      expect(calls).toBe(1);
      await page.getByText(t('Save & leave', '保存并离开')).click();
      await page
        .getByRole('button', {
          name: new RegExp(t('^Opportunities', '^目标岗位')),
        })
        .first()
        .click();
      await expect(page.locator('.briefResult')).toContainText(
        'Client Service',
      );
      await page.locator('.briefResult button').click();
      await expect(page.locator('.readyBrief')).toContainText('Client Service');
      expect(calls).toBe(1);
    },
  );
