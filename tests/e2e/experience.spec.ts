import { test, expect } from '@playwright/test';

for (const zh of [false, true]) for (const width of [320, 390, 1366]) {
  test.describe(width + (zh ? ' zh' : ' en'), () => {
    test.use({ isMobile: width < 600, hasTouch: width < 600, deviceScaleFactor: 1 });
    test('role context, consent, recovery and evidence at ' + width + (zh ? ' zh' : ' en'), async ({ page }, info) => {
      test.setTimeout(60000);
      const t = (en: string, cn: string) => zh ? cn : en;
      await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const capture = async (stage: string) => {
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        const target = ({
          setup: '.setupRole', resume: '.continueRow', role: '.sourceOnly',
          recovery: '.reporthead', review: '.reviewGroup', consent: 'dialog[open]',
        } as Record<string,string>)[stage];
        if (stage !== 'consent') await page.locator(target).evaluate(el =>
          el.scrollIntoView({block:'center',behavior:'instant'}));
        await page.screenshot({ path: 'test-results/screens/' + info.project.name + '-' + width + t('-en-', '-zh-') + stage + '.png', fullPage: false, animations: 'disabled' });
      };
      const quote = t('I mapped exceptions.', '我逐项核对了异常记录。');
      const task = t('Review controls.', '审核业务控制流程。');
      const role = t('Lead Analyst', '分析主管');
      const jd = ['TEST DATA ONLY.', role, task].join('\n');
      let requests = 0, design = 0;
      await page.route('**/api/status', r => r.fulfill({ json: { enabled: false, text: true } }));
      await page.route('**/api/design', r => { design++; return r.abort(); });
      await page.route('**/api/assess', async r => {
        requests++;
        const data = r.request().postDataJSON();
        expect(data.snapshot.opportunity.jd).toBe(task);
        expect(data.snapshot.opportunity.resume).toBe('');
        if (requests === 1) return r.fulfill({ status: 502, json: { error: 'Synthetic', stage: 'validation' } });
        const answer = data.turns.find((turn: {speaker:string}) => turn.speaker === 'candidate');
        const item = {
          competency:t('Controls','业务控制'), dimension:'content', requirementId:data.focusId, status:'assessed',
          score:3, evidence:[{turnId:answer.id,quote}], rationale:t('A specific action.', '说明了具体行动。'), nextPractice:t('Explain why.', '补充判断依据。'),
        };
        return r.fulfill({ json: { version:'bars-1.0', summary:t('Synthetic only','仅供测试'), items:[
          item, {...item,dimension:'communication'},
          {...item,dimension:'challenge-handling',status:'insufficient-evidence',rationale:t('No challenge recorded.', '未记录追问。'),score:null,evidence:[]},
        ] } });
      });
      await page.goto('/');
      if (zh) {
        await button('中文').click();
        expect(await page.evaluate(() => {
          const ctx = document.createElement('canvas').getContext('2d')!;
          const render = (value:string) => {
            ctx.clearRect(0,0,100,100);
            ctx.font = '28px sans-serif';
            ctx.fillText(value,0,40);
            return ctx.canvas.toDataURL();
          };
          return render('岗') !== render('位');
        }), 'Chinese glyphs must render distinctly').toBe(true);
      }
      await button(t('Prepare interview', '准备面试')).click();
      for (const company of ['Synthetic A', 'Synthetic B']) {
        if (company === 'Synthetic B') await button(t('New role', '新建岗位')).click();
        await page.locator('[name=company]').fill(company);
        await page.locator('[name=role]').fill(role);
        await page.locator('[name=jd]').fill(jd);
        await page.locator('[name=resume]').fill('Synthetic local copy');
        await button(t('Continue to setup', '继续设置面试')).click();
        await expect(page.locator('.setupRole')).toContainText(company);
      }
      await button(t('Overview', '总览')).click();
      await page.getByLabel(t('Selected role', '当前岗位')).selectOption({ label:'Synthetic A · ' + role });
      await button(t('Studio', '训练室')).press('Enter');
      await expect(page.locator('.setupRole')).toContainText('Synthetic A');
      await expect(page.locator('[name=focusId] option')).toHaveCount(2);
      await page.locator('.setupMore summary').press('Enter');
      await expect(page.locator('[name=pressure]')).toBeVisible();
      await page.locator('.setupMore summary').press('Space');
      await page.locator('[name=language]').selectOption(t('English','中文'));
      await capture('setup');
      await button(t('Review materials & design interview', '核对材料并定制面试')).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toContainText(t('Hiring Manager', '用人经理'));
      await expect(dialog).toHaveAccessibleName(t('Interview materials','面试材料'));
      await expect.poll(() => dialog.locator('.sectionhead').evaluate(e => {
        const [heading,close] = Array.from(e.children, node => node.getBoundingClientRect());
        return heading.right <= close.left && close.bottom >= heading.top && heading.bottom >= close.top;
      })).toBe(true);
      await capture('consent');
      await dialog.getByRole('checkbox').check();
      await dialog.getByLabel(zh ? /简历全文/ : /Résumé text/).fill('Redacted synthetic copy');
      await expect(dialog.getByRole('checkbox')).not.toBeChecked();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      expect(design).toBe(0);
      await page.getByRole('button', { name:zh ? /^目标岗位/ : /^Opportunities/ }).first().click();
      await expect.poll(() => page.locator('.tabs .selected').evaluate(el => {
        const tab = el.getBoundingClientRect(), strip = el.parentElement!.getBoundingClientRect();
        return tab.left >= strip.left - 1 && tab.right <= strip.right + 1;
      })).toBe(true);
      await page.locator('.sourceOnly summary').press('Enter');
      await expect(page.locator('.sourceOnly')).toContainText('TEST DATA ONLY.');
      await expect(page.locator('.sourceOnly button')).toHaveCount(0);
      await capture('role');
      await expect(page.locator('.topic summary').first()).toContainText(task);
      await page.locator('.topic summary').first().press('Enter');
      await button(t('Practise this topic', '练习此项')).click();
      await page.locator('[name=language]').selectOption(t('English','中文'));
      await button(t('Practise without an AI plan', '直接练习，不生成 AI 方案')).click();
      await button(t('Use offline text', '使用离线文字练习')).click();
      await page.getByLabel(t('Your response', '你的回答')).fill(quote);
      await expect(page.locator('.studiobar')).toContainText(t('Hiring Manager', '用人经理'));
      await button(t('Pause', '暂停')).click();
      await button(t('Save & leave', '保存并离开')).click();
      await expect(page.locator('.continueRow')).toContainText(t('Hiring Manager', '用人经理'));
      await capture('resume');
      await page.locator('.continueRow').press('Enter');
      await button(t('Use offline text', '使用离线文字练习')).click();
      await expect(page.getByLabel(t('Your response', '你的回答'))).toHaveValue(quote);
      await button(t('Save response & continue', '提交回答并继续')).click();
      await button(t('End & review', '结束并复盘')).click();
      const request = button(t('Request evidence assessment', '申请证据评估'));
      page.once('dialog', d => d.dismiss());
      await request.click();
      expect(requests).toBe(0);
      page.once('dialog', d => d.accept());
      await request.click();
      await expect(page.locator('.reporthead [role=alert]')).toContainText('502');
      await expect(page.locator('.reporthead [role=alert]')).toContainText(t('failed verification','未通过校验'));
      await expect(page.locator('.turn.candidate').first()).toContainText(quote);
      expect(requests).toBe(1);
      await capture('recovery');
      page.once('dialog', d => d.accept());
      await request.click();
      await expect(page.locator('.reviewGroup')).toHaveCount(1);
      await expect(page.locator('.reviewRow')).toHaveCount(3);
      await expect(page.locator('.reviewQuote')).toHaveCount(1);
      await expect(page.locator('.reviewGroup')).toContainText(t('Insufficient evidence', '证据不足'));
      await button(t('Studio', '训练室')).click();
      await button(t('Review last session','复盘上一次训练')).click();
      await expect(page.locator('.reviewGroup')).toBeVisible();
      await capture('review');
      await page.locator('.reviewQuote a').press('Enter');
      await expect(page.locator('.turn.candidate:target')).toContainText(quote);
      await button(t('Retry this question', '重练对应问题')).click();
      await expect(button(t('End & review', '结束并复盘'))).toBeVisible();
      expect(requests).toBe(2);
      expect(design).toBe(0);
    });
  });
}
