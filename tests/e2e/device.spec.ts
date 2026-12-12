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
      if (attempts === 2 && JSON.parse(String(value)).realtimeInput?.text) {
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
          640,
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
  await page.getByRole('button', { name: 'Practice', exact: true }).click();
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
  await page.getByText('Unmute').click();
  await page.getByText('Pause', { exact: true }).click();
  await expect(page.getByText('Explain your role.')).toBeVisible();
  const paused = packets;
  await page.waitForTimeout(250);
  expect(packets).toBe(paused);
  await page.getByText('Start live voice').click();
  const alert = page.getByRole('alert');
  await expect(alert).toContainText(
    'WS 1011 · server · new · opening · out 0 · in 0',
  );
  await expect(alert).not.toContainText('private-provider-data');
  await expect(page.getByText('Explain your role.')).toBeVisible();
  await page.getByText('End & review').click();
  await expect(page.getByText('Evidence timeline')).toBeVisible();
});
