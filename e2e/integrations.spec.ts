import { test, expect, newAccount, register } from './fixtures';

// Traces capture the one-time key and authentication headers.
test.use({ trace: 'off' });

test('connect a server and verify a real evaluation', async ({ page, request }) => {
  await register(page, newAccount());
  const secret = page.getByLabel('API key');
  await expect(secret).toHaveText(/^ff_live_[A-Za-z0-9_-]{32}$/);
  const key = await secret.innerText();
  const connect = page.getByRole('button', { name: 'Connect your app' });
  await expect(connect).toBeDisabled();
  await page.getByLabel("I've stored this key somewhere safe").check();
  await connect.click();
  await page.getByRole('button', { name: 'Create flag' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Key').fill('checkout_v2');
  await dialog.getByLabel('End-user IDs').fill('U001');
  await dialog.getByRole('button', { name: 'Create flag' }).click();
  await expect(page.getByText('Waiting for the first evaluation')).toBeVisible();
  await expect(page.locator('body')).not.toContainText(key);
  for (const name of ['Python', 'Java', 'PHP', 'Node.js', 'cURL']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('pre').nth(1)).toContainText('/v1/flags/checkout_v2/evaluate');
  }
  const env = await page.locator('pre').first().innerText();
  const url = env.split('\n')[0]!.replace('FLAGFLOW_URL=', '');
  const result = await request.get(url + '/v1/flags/checkout_v2/evaluate?userId=U001', {
    headers: { 'x-api-key': key },
  });
  expect(result.ok()).toBeTruthy();
  expect(await result.json()).toMatchObject({ enabled: false });
  await expect(page.getByText('Evaluation received', { exact: true })).toBeVisible({ timeout: 15000 });
  await page.reload();
  await expect(page.getByText('Evaluation received', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
