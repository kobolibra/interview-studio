import { test, expect } from '@playwright/test';

for (const width of [320,390,1366]) for (const zh of [false,true]) {
  test.describe('Preparation '+width+(zh?' zh':' en'),()=>{
    test.use({isMobile:width<600,hasTouch:width<600,deviceScaleFactor:1,
      viewport:{width,height:width===320?640:844}});
    test('connect a verified example, practise once, review and revise',async({page})=>{
      test.setTimeout(60000);
      const t=(a:string,b:string)=>zh?b:a;
      const button=(name:string)=>page.getByRole('button',{name,exact:true});
      const capture=async (id:string,selector:string)=>{
        await page.locator(selector).first().evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
        await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        await page.screenshot({path:'test-results/screens/plan-'+width+t('-en-','-zh-')+id+'.jpg',quality:82,animations:'disabled'});
      };
      await page.route('**/api/status',r=>r.fulfill({json:{enabled:false,text:false}}));
      await page.goto('/');
      if(zh) await button('中文').click();
      await button(t('Prepare interview','准备面试')).click();
      await page.locator('[name=company]').fill('Northstar');
      await page.locator('[name=role]').fill(t('Operations Analyst','运营分析师'));
      const one=t('Review trade exceptions.','审核交易异常。');
      const two=t('Reconcile daily cash balances.','核对每日现金余额。');
      const second=zh?'负责'+two:two;
      await page.locator('[name=jd]').fill(['TEST DATA ONLY.',one,second,t('Degree required.','本科学历。')].join('\n'));
      await button(t('Continue to setup','继续设置面试')).click();
      await page.getByRole('button',{name:zh?/^目标岗位/:/^Opportunities/}).first().click();
      const topic=page.locator('.topic').first();
      await topic.locator('summary').first().press('Enter');
      await topic.locator('.topicTools summary').press('Enter');
      await button(t('Add a story','添加经历')).click();
      const dialog=page.getByRole('dialog');
      const title=t('A reconciliation break','一次对账差异');
      await dialog.locator('[name=title]').fill(title);
      await dialog.locator('[name=action]').fill(t('I compared both ledgers.','我核对了两份账簿。'));
      await dialog.locator('[name=source]').fill(t('Fictional example','虚构案例'));
      await dialog.locator('[name=confirmed]').check();
      await button(t('Save story','保存经历')).click();
      await topic.locator('select').first().selectOption({index:1});
      await expect(topic.locator('.activityFlag')).toBeVisible();
      await capture('role','.roleCounts');
      await button(t('Overview','总览')).click();
      await expect(page.locator('.routeNext h2')).toHaveText(one);
      await page.locator('.routeActions .primary').press('Enter');
      await expect(page.locator('[name=mode]')).toHaveValue('Focused Drill');
      await page.locator('[name=language]').selectOption(t('English','中文'));
      await capture('setup','.modeHint');
      await button(t('Practise without an AI plan','直接练习，不生成 AI 方案')).click();
      await button(t('Use offline text','使用离线文字练习')).click();
      await page.getByLabel(t('Your response','你的回答')).fill(t('I checked both entries.','我核实了两笔记录。'));
      await button(t('Save response & continue','提交回答并继续')).click();
      await button(t('End & review','结束并复盘')).click();
      await button(t('Overview','总览')).click();
      await expect(page.locator('.routeNext h2')).toHaveText(second);
      await expect(page.locator('.routeTitle b')).toHaveText('1 / 3');
      await capture('overview','.routePanel');
      await button(t('Performance','表现复盘')).click();
      await page.locator('.historyFilters select').last().selectOption('open');
      await expect(page.locator('.pastSession')).toHaveCount(0);
      await page.locator('.historyFilters select').last().selectOption('ended');
      await expect(page.locator('.pastSession')).toHaveCount(1);
      await capture('history','.historyFilters');
      await button(t('Knowledge','职业知识')).click();
      await button(t('Edit story','编辑经历')).click();
      await dialog.locator('[name=result]').fill(t('Two items matched.','两笔记录匹配。'));
      await button(t('Save story','保存经历')).click();
      await expect(page.locator('.story .tag')).toContainText('v2');
      await capture('story','.story');
      await button(t('Overview','总览')).click();
      await expect(page.locator('.routeLinks')).toContainText('0');
      await expect(page.locator('.routeTitle b')).toHaveText('1 / 3');
    });
  });
}
