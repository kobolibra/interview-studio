import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const origin = 'https://interview.claudecowork.workers.dev';
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
fs.mkdirSync('evidence',{recursive:true});
for(const width of [320,390,1366]) for(const zh of [false,true]){
 const id=width+'-'+(zh?'zh':'en'), t=(en,cn)=>zh?cn:en;
 const page=await browser.newPage({viewport:{width,height:width===320?640:844},isMobile:width<600,hasTouch:width<600,locale:'en-US',serviceWorkers:'block'});
 page.setDefaultTimeout(7500);
 const button=name=>page.getByRole('button',{name,exact:true});
 const errors=[],resources=new Set();
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url());else resources.add(new URL(r.url()).pathname)});
 await page.route('**/*',r=>{let q=r.request(),u=new URL(q.url());if(u.origin===origin&&q.method()==='GET'&&!/^\/(api|auth)\//.test(u.pathname))return r.continue(); errors.push('blocked '+u.pathname);return r.abort()});
 const shot=async tag=>{
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tag+' overflow');
 await page.screenshot({path:'evidence/'+id+'-'+tag+'.jpg',quality:82,animations:'disabled'});
 };
 try{
 const res=await page.goto(origin+'/');assert.equal(res.status(),200);
 assert.match(res.headers()['cache-control'],/no-store/);
 assert.ok(res.headers()['content-security-policy']);
 await button('中文').waitFor();
 assert.ok(resources.has('/assets/index-CE5tAOVf.js'));assert.ok(resources.has('/assets/index-DAewy8ME.css'));
 if(zh)await button('中文').click();
 await shot('home');
 await button(t('Local practice','本地练习')).click();
 const role=t('Lead Analyst','分析主管'),task=t('Review controls.','审核业务控制流程。');
 for(let name of ['Synthetic A','Synthetic B']){
 if(name.endsWith('B'))await button(t('New role','新建岗位')).click();
 for(let [key,value] of Object.entries({company:name,role,jd:['TEST DATA ONLY.',role,task].join('\n')}))await page.locator('[name='+key+']').fill(value);
 await button(t('Continue to setup','继续设置面试')).click();
 await page.locator('.setupRole').waitFor();
 }
 await button(t('Overview','总览')).click();
 await page.getByLabel(t('Selected role','当前岗位')).selectOption({label:'Synthetic A · '+role});
 const panel=page.locator('.routePanel');
 await panel.evaluate(e=>e.scrollIntoView({block:'center'}));
 assert.equal((await page.locator('.routeTitle b').innerText()).replace(/\s/g,''),'0/1');
 await shot('prep');
 await button(t('Studio','训练室')).press('Enter');
 assert.match(await page.locator('.setupRole').innerText(),/Synthetic A/);
 assert.equal(await page.locator('[name=focusId] option').count(),2);
 await shot('setup');
 await page.getByRole('button',{name:zh?/^目标岗位/:/^Opportunities/}).first().click();
 await page.locator('.sourceOnly summary').press('Enter');
 assert.match(await page.locator('.sourceOnly').innerText(),/TEST DATA ONLY/);
 assert.equal(await page.locator('.sourceOnly button').count(),0);
 await page.locator('.sourceOnly').evaluate(e=>e.scrollIntoView({block:'center'}));
 await shot('role');
 await page.locator('.topic summary').first().press('Enter');
 await button(t('Practise this topic','练习此项')).click();
 await page.locator('[name=language]').selectOption(t('English','中文'));
 await button(t('Start text practice','开始文字练习')).click();
 const answer=page.getByLabel(t('Your response','你的回答')), draft=t('I checked exceptions.','我核实了异常记录。');
 await answer.fill(draft);
 await button(t('Pause','暂停')).click();await button(t('Save & leave','保存并离开')).click();
 await page.locator('.continueRow').waitFor();await page.reload();
 await button(t('Resume session','继续训练')).click();
 assert.equal(await answer.inputValue(),draft);
 assert((await page.locator('.studiobar').innerText()).includes(t('Hiring Manager','用人经理')));
 if(width<600){
 const submit=await button(t('Save response & continue','提交回答并继续')).boundingBox();
 const nav=await page.locator('.sidebar').boundingBox();
 const gap=nav.y-submit.y-submit.height;
 console.log('LIVE GAP',id,gap);assert(gap>=0&&submit.y>=0);
 }
 await shot('resume');
 await button(t('Save response & continue','提交回答并继续')).click();
 await button(t('End & review','结束并复盘')).click();
 await page.locator('.reporthead').waitFor();await shot('review');
 await button(t('Studio','训练室')).click();await button(t('Review last session','复盘上一次训练')).click();
 await button(t('Rehearse this question','重练这一题')).first().click();
 await answer.fill(t('I reconciled two reports.','我比对了两份报告。'));
 await button(t('Submit & review','提交并复盘')).click();
 const pair=page.locator('.retryCompare');await pair.waitFor();assert((await pair.innerText()).includes(draft));
 await pair.evaluate(e=>e.scrollIntoView({block:'center'}));await shot('retry');
 await button(t('Overview','总览')).click();
 await panel.evaluate(e=>e.scrollIntoView({block:'center'}));
 assert.equal((await page.locator('.routeTitle b').innerText()).replace(/\s/g,''),'1/1');
 await shot('done');
 await button(t('Performance','表现复盘')).click();
 const filter=page.locator('.historyFilters select').last();
 await filter.selectOption('retry');
 assert.equal(await page.locator('.pastSession').count(),1);
 await shot('filter');
 await page.locator('.pastSession').press('Enter');
 await pair.waitFor();
 await button(t('All sessions','全部训练')).click();
 assert.equal(await filter.inputValue(),'retry');
 assert(await page.locator('.pastSession').evaluate(e=>e===document.activeElement));
 assert.deepEqual(errors,[]);console.log('LIVE PASS',id,'200 assets verified, zero API, no errors');
 }catch(e){console.log('LIVE FAIL',id,e.message.slice(0,450),errors);await page.screenshot({path:'evidence/'+id+'-failure.jpg'});process.exitCode=1}
 finally{await page.close()}
}
await browser.close();

