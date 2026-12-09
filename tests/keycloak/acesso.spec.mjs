import { randomInt, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';

const api = 'http://localhost:8080';
const kc = 'http://localhost:8180';
const cabecalho = { 'X-ColdWheels-Request': '1' };

function cpfDeTeste() {
  const digitos = Array.from({ length: 9 }, () => randomInt(0, 10));
  if (digitos.every(n => n === digitos[0])) digitos[0] = (digitos[0] + 1) % 10;
  for (let peso = 10; peso <= 11; peso++) {
    const resto = digitos.reduce((s, n, i) => s + n * (peso - i), 0) % 11;
    digitos.push(resto < 2 ? 0 : 11 - resto);
  }
  return digitos.join('');
}

function senhaAdmin() {
  if (process.env.CW_ADMIN_PASSWORD) return process.env.CW_ADMIN_PASSWORD;
  if (!process.env.LOCALAPPDATA) throw Error('Defina CW_ADMIN_PASSWORD para testar o acesso administrativo.');
  const local = join(process.env.LOCALAPPDATA, 'ColdWheels', 'keycloak-dev.env');
  const senha = readFileSync(local, 'utf8').match(/^CW_ADMIN_PASSWORD=(.+)$/m)?.[1].trim();
  if (!senha) throw Error('A senha administrativa local não está configurada.');
  return senha;
}

async function entrar(page) {
  await page.goto('/entrar');
  await page.getByRole('link', { name: 'Entrar ou criar conta' }).click();
  await expect(page).toHaveURL(/localhost:8180\/realms\/coldwheels\//);
}

test('API anônima retorna 401 e o guard leva ao login', async ({ page, request }) => {
  for (const caminho of ['/catalogo', '/clientes', '/pedidos', '/arquivos/1']) {
    const resposta = await request.get(api + caminho, { maxRedirects: 0 });
    expect(resposta.status(), caminho).toBe(401);
  }
  expect((await (await request.get(api + '/auth/me')).json()).autenticado).toBe(false);
  const login = await request.get(api + '/auth/login', { maxRedirects: 0 });
  expect(login.status()).toBe(302);
  const destino = new URL(login.headers().location);
  expect(destino.origin).toBe(kc);
  expect(destino.searchParams.get('code_challenge_method')).toBe('S256');
  expect(destino.searchParams.get('state')).toBeTruthy();
  await page.goto('/clientes');
  await expect(page).toHaveURL(/\/entrar$/);
});

test('ADMIN acessa o painel e o logout invalida a sessão que foi copiada', async ({ page, context, playwright }) => {
  await entrar(page);
  await page.locator('#username').fill('admin@coldwheels.local');
  await page.locator('#password').fill(senhaAdmin());
  await page.locator('#kc-login').click();
  await expect(page).toHaveURL('http://localhost:4200/');
  const sessao = await (await context.request.get(api + '/auth/me')).json();
  expect(sessao.roles).toContain('ADMIN');
  expect((await context.request.get(api + '/clientes')).status()).toBe(200);
  expect((await context.request.post(api + '/carrinhos', { data: {} })).status()).toBe(403);
  expect((await context.request.post(api + '/carrinhos', { headers: cabecalho, data: {} })).status()).toBe(400);
  const copia = await context.storageState();
  await page.getByRole('link', { name: 'Sair', exact: true }).click();
  await expect(page).toHaveURL(/localhost:4200\/entrar$/);
  expect((await (await context.request.get(api + '/auth/me')).json()).autenticado).toBe(false);
  const repetida = await playwright.request.newContext({ storageState: copia });
  try {
    expect((await repetida.get(api + '/clientes', { maxRedirects: 0 })).status()).toBe(401);
  } finally { await repetida.dispose(); }
  await entrar(page);
  await expect(page.locator('#password')).toBeVisible();
});

test('novo usuário completa o cadastro, vê o catálogo e recebe 403 no painel e no upload', async ({ page, context }) => {
  const chamadasDiretas = [];
  page.on('request', req => {
    if (['xhr', 'fetch'].includes(req.resourceType()) && req.url().startsWith(kc)
        && req.frame().url().startsWith('http://localhost:4200/')) chamadasDiretas.push(req.url());
  });
  await entrar(page);
  await page.locator('#kc-registration a').click();
  const id = randomUUID();
  const email = 'teste-' + id + '@example.org';
  const senha = 'Cw!' + id;
  await page.locator('#firstName').fill('Teste');
  await page.locator('#lastName').fill('ColdWheels');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(senha);
  await page.locator('#password-confirm').fill(senha);
  await page.locator('form input[type="submit"],form button[type="submit"]').last().click();
  await expect(page).toHaveURL(/\/completar-cadastro$/);
  await page.locator('[formcontrolname="cpf"]').fill(cpfDeTeste());
  await page.locator('[formcontrolname="cep"]').fill('77000000');
  await page.locator('[formcontrolname="logradouro"]').fill('Rua de Teste');
  await page.locator('[formcontrolname="numero"]').fill('10');
  await page.locator('[formcontrolname="bairro"]').fill('Centro');
  await page.locator('[formcontrolname="estado"]').click();
  await page.getByRole('option').first().click();
  await page.locator('[formcontrolname="codigoIbgeMunicipio"]').click();
  await page.getByRole('option').first().click();
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(/\/catalogo$/);
  const sessao = await (await context.request.get(api + '/auth/me')).json();
  expect(sessao).toMatchObject({email, roles: ['CLIENTE'], cadastroCompleto: true});
  expect((await context.request.get(api + '/catalogo')).status()).toBe(200);
  for (const recurso of ['/clientes', '/pedidos', '/estoque']) {
    expect((await context.request.get(api + recurso)).status(), recurso).toBe(403);
  }
  expect((await context.request.post(api + '/carrinhos/1/imagens/principal', {
    headers: cabecalho, multipart: {arquivo: { name: 'teste.png', mimeType: 'image/png', buffer: Buffer.from([0]) }}
  })).status()).toBe(403);
  await page.goto('/clientes');
  await expect(page).toHaveURL(/\/catalogo$/);
  expect(chamadasDiretas).toEqual([]);
});
