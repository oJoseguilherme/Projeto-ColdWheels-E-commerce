import { expect, test } from '@playwright/test';

const api = 'http://localhost:8080';
const mailpit = 'http://localhost:8025/api/v1/messages';
const admin = 'admin@coldwheels.local';

test('catálogo público e proteção das rotas de conta', async ({ page, request }) => {
  expect((await request.get(api + '/catalogo')).status()).toBe(200);
  for (const path of ['/clientes', '/pedidos', '/minha-conta/enderecos']) {
    expect((await request.get(api + path)).status(), path).toBe(401);
  }
  await page.goto('/minha-conta/enderecos');
  await expect(page).toHaveURL(/\/entrar$/);
});

test('login administrativo com código recebido no Mailpit', async ({ page, request }) => {
  const senha = process.env.CW_ADMIN_PASSWORD;
  expect(senha, 'Defina CW_ADMIN_PASSWORD para executar contra a base local de testes.').toBeTruthy();
  const listar = async () => (await (await request.get(mailpit)).json()).messages ?? [];
  const anteriores = new Set((await listar()).map(mail => mail.ID));

  await page.goto('/entrar');
  await page.locator('#auth-login-email').fill(admin);
  await page.locator('#auth-login-password').fill(senha);
  await page.locator('form button[type="submit"]').click();
  const codigoInput = page.locator('#auth-2fa-code');
  await expect(codigoInput).toBeVisible();

  let codigo;
  await expect.poll(async () => {
    const mail = (await listar()).find(item => !anteriores.has(item.ID)
      && item.To.some(destino => destino.Address === admin));
    codigo = /[0-9]{6}/.exec(mail?.Subject ?? '')?.[0];
    return Boolean(codigo);
  }, { timeout: 15_000 }).toBe(true);

  await codigoInput.fill(codigo);
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/admin$/);
});
