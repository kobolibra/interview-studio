import { test, expect } from '@playwright/test';
test.use({
  launchOptions: {
    executablePath: process.env.CHROMIUM_PATH,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
});
test('synthetic microphone through actual WebAudio capture and playback', async ({
  page,
}, info) => {
  await page.route('**/api/status', (r) =>
    r.fulfill({
      json: {
        enabled: true,
        secret: true,
        billing: 'operator-verified-free',
        model: 'gemini-4-live',
        switchOn: true,
      },
    }),
  );
  await page.route('**/api/live-token', (r) =>
    r.fulfill({
      json: { token: 'auth_tokens/synthetic', model: 'gemini-4-live' },
    }),
  );
  let packets = 0,
    replied = false;
  let attempts = 0;
  await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
    attempts++;
    ws.onMessage((value) => {
      if (attempts === 2 && JSON.parse(String(value)).realtimeInput?.audio) {
        void ws.close({
          code: 1011,
          reason: 'Internal error with private-provider-data',
        });
        return;
      }
      const msg = JSON.parse(String(value));
      if (msg.setup)
        ws.send(JSON.stringify({ setupComplete: { sessionId: 'synthetic' } }));
      if (msg.realtimeInput?.text)
        setTimeout(() => {
          replied = true;
          ws.send(
            JSON.stringify({
              serverContent: {
                modelTurn: {
                  parts: [
                    {
                      inlineData: {
                        mimeType: 'audio/pcm;rate=24000',
                        data: Buffer.alloc(48000).toString('base64'),
                      },
                    },
                  ],
                },
                outputTranscription: { text: 'Explain your role.' },
              },
            }),
          );
        }, 350);
      if (msg.realtimeInput?.audio) {
        expect(replied).toBe(true);
        expect(Buffer.from(msg.realtimeInput.audio.data, 'base64').length).toBe(
          1280,
        );
        packets++;
      }
    });
  });
  page.on('dialog', (d) => d.accept());
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Add opportunity', exact: true })
    .click();
  await page.getByLabel('Company / 公司').fill('Benchmark Bank');
  await page.getByLabel('Role / 岗位').fill('Transaction Banking Manager');
  await page
    .getByLabel('Original job description / JD 原文')
    .fill('Manage risk');
  await page.getByRole('button', { name: 'Create preparation file' }).click();
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByRole('button', { name: 'Enter session' }).click();
  await page.getByText('Start live voice').click();
  await expect(page.getByText('Interviewer speaking')).toBeVisible();
  await expect.poll(() => packets).toBeGreaterThan(1);
  await page.screenshot({
    path: 'test-results/screens/' + info.project.name + '-simulated-live.png',
    fullPage: true,
  });
  await page.getByText('Stop playback').click();
  await page.getByText('Mute', { exact: true }).click();
  await page.getByRole('button', { name: 'Unmute', exact: true }).click();
  await page.getByText('Pause', { exact: true }).click();
  await expect(page.getByText('Explain your role.')).toBeVisible();
  const paused = packets;
  await page.waitForTimeout(250);
  expect(packets).toBe(paused);
  await page.getByText('Continue from last question').click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('WS 1011 · server · new · mic · out');
  await expect(alert).not.toContainText('private-provider-data');
  await expect(page.getByText('Explain your role.')).toBeVisible();
  await page.getByText('End & review').click();
  await expect(page.getByText('Evidence timeline')).toBeVisible();
  await page.getByText('本次语音诊断').click();
  await expect(page.getByText('手动停止至清空队列')).toBeVisible();
  await expect(page.getByText(/n = 1 · P50/)).toBeVisible();
});

for (const trigger of [
  'transport',
  'planned',
  'resumed-drop',
  'offline',
] as const) {
  test(
    'first question then automatic ' + trigger + ' reconnect',
    async ({ page }) => {
      await page.route('**/api/status', (r) =>
        r.fulfill({ json: { enabled: true, model: 'gemini-4-live' } }),
      );
      const requests: any[] = [];
      await page.route('**/api/live-token', (r) => {
        requests.push(r.request().postDataJSON());
        return r.fulfill({
          json: { token: 'auth_tokens/synthetic', model: 'gemini-4-live' },
        });
      });
      let sockets = 0,
        openers = 0,
        continued = false,
        firstPackets = 0,
        resumedPackets = 0;
      await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
        const n = ++sockets;
        ws.onMessage((raw) => {
          const msg = JSON.parse(String(raw));
          if (msg.setup) {
            if (trigger === 'planned' && n === 2) {
              expect(msg.setup.sessionResumption.handle).toBe('temporary');
              void ws.close({
                code: 1008,
                reason: 'policy violation private-data',
              });
              return;
            }
            if (trigger === 'resumed-drop' && n === 2)
              expect(msg.setup.sessionResumption.handle).toBe('temporary');
            else expect(msg.setup.sessionResumption.handle).toBeUndefined();
            ws.send(
              JSON.stringify({ setupComplete: { sessionId: 'fixture' } }),
            );
          }
          if (msg.realtimeInput?.text) {
            openers++;
            ws.send(
              JSON.stringify({
                sessionResumptionUpdate: {
                  resumable: true,
                  newHandle: 'temporary',
                },
              }),
            );
            ws.send(
              JSON.stringify({
                serverContent: {
                  modelTurn: {
                    parts: [
                      {
                        inlineData: {
                          mimeType: 'audio/pcm;rate=24000',
                          data: 'AAA=',
                        },
                      },
                    ],
                  },
                  outputTranscription: { text: 'What was your role?' },
                  turnComplete: true,
                },
              }),
            );
          }
          if (msg.realtimeInput?.audio) {
            if (n === 1) {
              if (++firstPackets === 3) {
                if (trigger === 'offline') {
                  void page
                    .context()
                    .setOffline(true)
                    .then(() => ws.close({ code: 1006, reason: '' }));
                } else if (trigger === 'transport')
                  void ws.close({ code: 1012, reason: 'server restart' });
                else ws.send(JSON.stringify({ goAway: { timeLeft: '4s' } }));
              }
            } else if (trigger === 'resumed-drop' && n === 2) {
              resumedPackets++;
              if (resumedPackets === 5)
                ws.send(
                  JSON.stringify({
                    serverContent: {
                      inputTranscription: { text: 'My first step was' },
                    },
                  }),
                );
              if (resumedPackets === 240)
                void ws.close({ code: 1006, reason: '' });
            } else if (!continued) {
              continued = true;
              ws.send(
                JSON.stringify({
                  serverContent: {
                    inputTranscription: { text: 'I checked settlement.' },
                    outputTranscription: { text: 'How did you validate it?' },
                    turnComplete: true,
                  },
                }),
              );
            }
          }
        });
      });
      page.on('dialog', (d) => d.accept());
      await page.goto('/');
      await page
        .getByRole('button', { name: 'Add opportunity', exact: true })
        .click();
      await page.getByLabel('Company / 公司').fill('Test Bank');
      await page.getByLabel('Role / 岗位').fill('Manager');
      await page
        .getByLabel('Original job description / JD 原文')
        .fill('Manage risk');
      await page
        .getByRole('button', { name: 'Create preparation file' })
        .click();
      await page
        .getByRole('button', { name: 'Set up interview', exact: true })
        .click();
      await page.getByRole('button', { name: 'Enter session' }).click();
      await page.getByText('Start live voice').click();
      if (trigger === 'offline') {
        await expect
          .poll(() => page.evaluate(() => navigator.onLine))
          .toBe(false);
        await page.waitForTimeout(2500);
        expect(requests).toHaveLength(1);
        await page.context().setOffline(false);
      }
      if (trigger === 'planned') {
        const alert = page.getByRole('alert');
        await expect(alert).toContainText(
          'WS 1008 · policy · resume · setup · out 0 · in 0',
          { timeout: 10000 },
        );
        await expect(alert).toContainText('prior GoAway 4s');
        await expect(alert).not.toContainText('private-data');
        expect(requests.length).toBe(2);
        await page.getByText('Continue from last question').click();
      }
      await expect(page.locator('.transcript')).toContainText(
        'How did you validate it?',
        { timeout: 22000 },
      );
      if (trigger === 'resumed-drop') {
        expect(resumedPackets).toBeGreaterThanOrEqual(240);
        expect(requests[2].interview.turns.at(-1).text).toBe(
          'My first step was',
        );
      }
      expect(openers).toBe(1);
      expect(sockets).toBe(
        trigger === 'transport' || trigger === 'offline' ? 2 : 3,
      );
      expect(requests.at(-1).resumeHandle).toBeUndefined();
      expect(requests.at(-1).interview.turns[0].text).toBe(
        'What was your role?',
      );
      await page.getByText('End & review').click();
      await expect(
        page.getByText('What was your role?', { exact: true }),
      ).toHaveCount(1);
      await expect(
        page.getByText('I checked settlement.', { exact: true }),
      ).toBeVisible();
    },
  );
}

test('explicit answer boundary resumes audio without recording control prompts', async ({
  page,
}) => {
  await page.route('**/api/status', (r) =>
    r.fulfill({ json: { enabled: true } }),
  );
  await page.route('**/api/live-token', (r) =>
    r.fulfill({
      json: { token: 'auth_tokens/synthetic', model: 'gemini-4-live' },
    }),
  );
  let sent = false,
    ends = 0,
    texts = 0;
  await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
    const reply = (text: string) =>
      ws.send(
        JSON.stringify({
          serverContent: {
            outputTranscription: { text },
            modelTurn: {
              parts: [
                {
                  inlineData: {
                    mimeType: 'audio/pcm;rate=24000',
                    data: 'AAA=',
                  },
                },
              ],
            },
            turnComplete: true,
          },
        }),
      );
    ws.onMessage((packet) => {
      const m = JSON.parse(String(packet));
      if (m.setup)
        ws.send(JSON.stringify({ setupComplete: { sessionId: 'synthetic' } }));
      if (m.realtimeInput?.text) {
        texts++;
        reply('Tell me about the migration.');
      }
      if (!sent && m.realtimeInput?.audio) {
        sent = true;
        setTimeout(
          () =>
            ws.send(
              JSON.stringify({
                serverContent: {
                  inputTranscription: { text: 'I designed two timers.' },
                },
              }),
            ),
          300,
        );
      }
      if (m.realtimeInput?.audioStreamEnd) {
        ends++;
        reply('What was your decision?');
      }
    });
  });
  page.on('dialog', (d) => d.accept());
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Add opportunity', exact: true })
    .click();
  await page.getByLabel('Company / 公司').fill('Fixture');
  await page.getByLabel('Role / 岗位').fill('Service');
  await page
    .getByLabel('Original job description / JD 原文')
    .fill('Manage migrations');
  await page.getByRole('button', { name: 'Create preparation file' }).click();
  await page
    .getByRole('button', { name: 'Set up interview', exact: true })
    .click();
  await page.getByRole('button', { name: 'Enter session' }).click();
  await page.getByText('Start live voice').click();
  await page.getByRole('button', { name: 'Finish answer' }).click();
  await expect(page.locator('.transcript')).toContainText(
    'What was your decision?',
  );
  await expect(page.locator('.turn.candidate')).toHaveCount(1);
  await expect(page.locator('.turn.candidate')).toContainText(
    'I designed two timers.',
  );
  expect(ends).toBe(1);
  expect(texts).toBe(1);
});
