// Base descartável. Requer Keycloak local com o realm do projeto e as senhas no ambiente.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const keycloak = 'http://localhost:8180';
const api = 'http://localhost:8080';
const realm = 'coldwheels';
const secret = process.env.CW_OIDC_SECRET;

async function token(realmName, campos) {
  const res = await fetch(`${keycloak}/realms/${realmName}/protocol/openid-connect/token`, {
    method: 'POST', body: new URLSearchParams({ grant_type: 'password', ...campos })
  });
  assert.equal(res.status, 200, await res.clone().text().then(t => res.ok ? '' : t));
  return (await res.json()).access_token;
}

async function request(base, method, path, bearer, body, esperado) {
  const headers = { 'Content-Type': 'application/json' };
  if (bearer) headers.Authorization = 'Bearer ' + bearer;
  const res = await fetch(base + path, { method, headers, body: JSON.stringify(body) });
  const texto = await res.text();
  assert.equal(res.status, esperado, method + ' ' + path);
  return { res, body: texto ? JSON.parse(texto) : null };
}

const app = (...args) => request(api, ...args);
const kc = (...args) => request(keycloak, ...args);

async function novoCliente(adminKeycloak) {
  const email = randomUUID() + '@example.org';
  const senha = 'Cw9' + randomUUID();
  const path = '/admin/realms/' + realm;
  const criar = await kc('POST', path + '/users', adminKeycloak, {
    username: email, email, emailVerified: true, enabled: true, firstName: 'Cliente', lastName: 'Teste',
    credentials: [{ type: 'password', value: senha, temporary: false }]
  }, 201);
  const id = criar.res.headers.get('location').split('/').at(-1);
  const role = (await kc('GET', path + '/roles/CLIENTE', adminKeycloak, undefined, 200)).body;
  await kc('POST', path + '/users/' + id + '/role-mappings/realm', adminKeycloak, [role], 204);
  const sessao = await token(realm, { client_id: 'coldwheels-web', client_secret: secret, username: email, password: senha });
  return { email, sessao };
}

test('Pix indisponível não reserva estoque, cadastro aparece e só o código do titular conclui a entrega', async () => {
  assert.ok(secret && process.env.CW_KC_ADMIN_PASSWORD && process.env.CW_ADMIN_PASSWORD);
  const kcAdmin = await token('master', { client_id: 'admin-cli', username: 'kcadmin', password: process.env.CW_KC_ADMIN_PASSWORD });
  const admin = await token(realm, {
    client_id: 'coldwheels-web', client_secret: secret, username: 'admin@coldwheels.local', password: process.env.CW_ADMIN_PASSWORD
  });
  const [comprador, outro] = await Promise.all([novoCliente(kcAdmin), novoCliente(kcAdmin)]);
  const cliente = comprador.sessao;
  const pendentes = (await app('GET', '/clientes/contas-pendentes', admin, undefined, 200)).body;
  assert.ok(pendentes.some(c => c.email === comprador.email));
  assert.ok(!pendentes.some(c => c.email === 'admin@coldwheels.local'));
  await app('GET', '/clientes/contas-pendentes', cliente, undefined, 403);

  const dados = { apelido: 'Casa', destinatario: 'Cliente', cep: '77000-000',
    logradouro: 'Rua de Teste', numero: '1', bairro: 'Centro', cidade: 'Palmas', uf: 'TO' };
  const endereco = (await app('POST', '/minha-conta/enderecos', cliente, { dados, padrao: true }, 200)).body;
  const produto = (await app('POST', '/pistas', admin, { nome: 'Pista ' + randomUUID(),
    descricao: 'Pista de teste', preco: 50, estoque: 1, idadeMinima: 6, quantidadePecas: 2, colecao: 'Teste' }, 201)).body;
  const dadosPedido = { tentativa: randomUUID(), enderecoId: endereco.id, modalidade: 'expresso',
    cupom: 'COLD10', pagamento: 'PIX', totalEsperado: 64.99,
    itens: [{ tipoProduto: 'PISTA', idProduto: produto.id, quantidade: 1 }] };
  assert.equal((await app('GET', '/pix/disponibilidade', null, undefined, 200)).body.ativo, false);
  await app('POST', '/pix/webhook?type=payment&data.id=1', null, {}, 401);
  await app('POST', '/pedidos/meus', cliente, dadosPedido, 400);
  const pedido = (await app('POST', '/pedidos/meus', cliente, { ...dadosPedido, pagamento: 'BOLETO' }, 201)).body;
  const status = '/pedidos/' + pedido.id + '/status';
  const rota = '/rastreamento/pedido/' + pedido.id;
  const statusPedido = async () => (await app('GET', '/pedidos/meus/' + pedido.id, cliente, undefined, 200)).body.status;
  await app('GET', '/pix/pedido/' + pedido.id, outro.sessao, undefined, 403);
  await app('PATCH', status, admin, { status: 'PAGO' }, 200);
  await app('PATCH', status, admin, { status: 'ENTREGUE' }, 400);
  await app('PUT', rota + '/destino', outro.sessao, { latitude: -10.2, longitude: -48.3 }, 403);
  await app('PUT', rota + '/destino', cliente, { latitude: -100, longitude: -48.3 }, 400);
  await app('PUT', rota + '/destino', cliente, { latitude: -10.2, longitude: -48.3 }, 200);
  const destino = (await app('GET', rota, cliente, undefined, 200)).body;
  assert.equal(destino.latitudeDestino, -10.2);
  assert.equal(destino.longitudeDestino, -48.3);
  assert.match(destino.enderecoDestino, /Rua de Teste/);

  const novoLink = async () => (await app('POST', rota + '/iniciar', admin, {}, 200)).body.tokenEntregador;
  const primeiro = '/rastreamento/entregador/' + await novoLink();
  await app('GET', rota + '/codigo', outro.sessao, undefined, 403);
  await app('GET', rota + '/codigo', admin, undefined, 403);
  const consulta = await app('GET', rota + '/codigo', cliente, undefined, 200);
  assert.match(consulta.body.codigo, /^[0-9]{6}$/);
  assert.equal(consulta.res.headers.get('cache-control'), 'no-store');
  const dadosEntregador = (await app('GET', primeiro, null, undefined, 200)).body;
  assert.equal(dadosEntregador.codigo, undefined);
  assert.equal(dadosEntregador.enderecoDestino, null);
  await app('POST', primeiro + '/concluir', null, {}, 400);
  const codigoIncorreto = consulta.body.codigo === '123456' ? '000000' : '123456';
  for (let i = 0; i < 5; i++) await app('POST', primeiro + '/concluir', null, { codigo: codigoIncorreto }, 400);
  await app('POST', primeiro + '/concluir', null, consulta.body, 400);
  assert.equal(await statusPedido(), 'ENVIADO');

  const segundo = '/rastreamento/entregador/' + await novoLink();
  const correto = (await app('GET', rota + '/codigo', cliente, undefined, 200)).body;
  await app('POST', primeiro + '/concluir', null, correto, 404);
  await app('POST', segundo + '/concluir', null, correto, 200);
  assert.equal(await statusPedido(), 'ENTREGUE');
  await app('POST', segundo + '/concluir', null, correto, 404);
});
