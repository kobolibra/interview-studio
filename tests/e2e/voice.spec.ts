import { test, expect } from '@playwright/test';
test('real SDK against simulated constrained socket, without microphone', async ({
  page,
}) => {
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
  let setup = false;
  await page.routeWebSocket(/generativelanguage\.googleapis\.com/, (ws) => {
    expect(ws.url()).toContain(
      'v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=auth_tokens/synthetic',
    );
    ws.onMessage((value) => {
      const msg = JSON.parse(String(value));
      if (msg.setup) {
        setup =
          !!msg.setup.sessionResumption && !!msg.setup.contextWindowCompression;
        ws.send(JSON.stringify({ setupComplete: { sessionId: 'synthetic' } }));
      }
      if (msg.realtimeInput?.text)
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
              turnComplete: true,
            },
          }),
        );
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Test Live PCM' }).click();
  await expect(page.getByText(/PCM received · 1 chunks/)).toBeVisible();
  expect(setup).toBe(true);
});
