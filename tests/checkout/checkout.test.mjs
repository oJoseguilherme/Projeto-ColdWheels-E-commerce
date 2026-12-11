// Executar em uma base descartável com a API e o Keycloak locais ativos:
// CW_ADMIN_PASSWORD=... node --test tests/checkout/checkout.test.mjs
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

const api = 'http://127.0.0.1:8080';
async function requisicao(method, path, token, data) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(api + path, { method, headers, body: JSON.stringify(data) });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}

async function sucesso(method, path, token, data) {
  const res = await requisicao(method, path, token, data);
  assert.ok(res.status >= 200 && res.status < 300, method + ' ' + path + ' retornou ' + res.status);
  return res.data;
}

async function novoCliente() {
  const id = randomUUID();
  const conta = await sucesso('POST', '/auth/registrar', null, {
    nome: 'Cliente Teste', email: id + '@example.org', senha: 'Cw7' + id
  });
  return conta.accessToken;
}

test('endereços por titular, checkout concorrente e estorno único', async () => {
  assert.ok(process.env.CW_ADMIN_PASSWORD, 'Defina CW_ADMIN_PASSWORD no ambiente de testes.');
  const { accessToken: admin } = await sucesso('POST', '/auth/login', null, {
    email: 'admin@coldwheels.local', senha: process.env.CW_ADMIN_PASSWORD
  });
  const [a, b] = await Promise.all([novoCliente(), novoCliente()]);
  const base = '/minha-conta/enderecos';
  const dados = { apelido: 'Casa', destinatario: 'Teste', cep: '77000-000',
    logradouro: 'Rua de Teste', numero: '1', bairro: 'Centro', cidade: 'Palmas', uf: 'TO' };
  const endereco = await sucesso('POST', base, a, { dados, padrao: true });
  const outro = await sucesso('POST', base, b, { dados: { ...dados, numero: '2' }, padrao: true });
  assert.deepEqual((await sucesso('GET', base, b)).map(e => e.id), [outro.id]);
  assert.equal((await requisicao('GET', base)).status, 401);
  assert.equal((await requisicao('DELETE', base + '/' + endereco.id, b)).status, 404);

  const criarPista = estoque => sucesso('POST', '/pistas', admin, { nome: 'Teste ' + randomUUID(),
    descricao: 'Pista de teste', preco: 50, estoque, idadeMinima: 6, quantidadePecas: 2, colecao: 'Teste' });
  const p = await criarPista(1);
  const item = { tipoProduto: 'PISTA', idProduto: p.id, quantidade: 1 };
  const pedido = { tentativa: randomUUID(), enderecoId: endereco.id, modalidade: 'economico',
    cupom: 'COLD10', pagamento: 'PIX', totalEsperado: 66.9, itens: [item] };
  const criar = (token, body) => requisicao('POST', '/pedidos/meus', token, body);
  assert.equal((await criar(b, pedido)).status, 404);
  assert.equal((await criar(a, { ...pedido, totalEsperado: 1 })).status, 400);
  const respostas = await Promise.all([criar(a, pedido), criar(b, { ...pedido, enderecoId: outro.id })]);
  assert.deepEqual(respostas.map(r => r.status).sort(), [201, 400]);
  const primeiro = respostas[0].status === 201;
  const compra = respostas[primeiro ? 0 : 1].data;
  const titular = primeiro ? a : b;
  const enderecoId = primeiro ? endereco.id : outro.id;
  assert.equal(compra.status, 'PENDENTE');
  assert.equal(compra.quantiaTotal, 66.9);
  assert.equal(compra.valores.desconto, 5);
  assert.equal(compra.valores.frete, 21.9);
  assert.equal((await criar(titular, { ...pedido, enderecoId })).data.id, compra.id);
  const estoque = async () => (await sucesso('GET', '/pistas/' + p.id)).estoque;
  assert.equal(await estoque(), 0);
  await sucesso('DELETE', base + '/' + enderecoId, titular);
  const historico = await sucesso('GET', '/pedidos/meus/' + compra.id, titular);
  assert.equal(historico.enderecoEntrega.numero, primeiro ? '1' : '2');
  assert.equal((await requisicao('POST', '/rastreamento/pedido/' + compra.id + '/iniciar', admin)).status, 400);
  for (let i = 0; i < 2; i++) await sucesso('PATCH', '/pedidos/' + compra.id + '/status', admin, { status: 'CANCELADO' });
  assert.equal(await estoque(), 1);
});
