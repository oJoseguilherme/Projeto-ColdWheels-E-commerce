// Executar em uma base descartável com API, Keycloak, RabbitMQ e Mailpit locais ativos:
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

async function iniciarDesafio(path, dados, token, destinatario = dados.email) {
  const mailpit = 'http://127.0.0.1:8025/api/v1';
  const listar = async () => (await (await fetch(mailpit + '/messages')).json()).messages ?? [];
  const anteriores = new Set((await listar()).map(mail => mail.ID));
  assert.equal((await requisicao('POST', path, token, dados)).status, token ? 200 : 202);
  for (let tentativa = 0; tentativa < 40; tentativa++) {
    const mail = (await listar()).find(item => !anteriores.has(item.ID)
      && item.To.some(destino => destino.Address === destinatario));
    if (mail) {
      const codigo = /[0-9]{6}/.exec(mail.Subject)?.[0];
      assert.ok(codigo, 'O código está no assunto do e-mail de verificação.');
      return codigo;
    }
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert.fail('Mailpit não recebeu o e-mail para ' + path);
}

async function novoCliente() {
  const id = randomUUID();
  const dados = { nome: 'Cliente Teste', email: id + '@example.org', senha: 'Cw7' + id };
  const codigo2fa = await iniciarDesafio('/auth/registrar', dados);
  const conta = await sucesso('POST', '/auth/registrar', null, { ...dados, codigo2fa });
  assert.ok(conta.sessao.roles.includes('CLIENTE'));
  return conta.accessToken;
}

test('OTP pelo Mailpit, endereços por titular, reserva concorrente e estorno único', async () => {
  assert.ok(process.env.CW_ADMIN_PASSWORD, 'Defina CW_ADMIN_PASSWORD no ambiente de testes.');
  const login = { email: 'admin@coldwheels.local', senha: process.env.CW_ADMIN_PASSWORD };
  const codigo2fa = await iniciarDesafio('/auth/login', login);
  const { accessToken: admin } = await sucesso('POST', '/auth/login', null, { ...login, codigo2fa });
  assert.ok(admin);
  const cadastro = {
    nome: 'Conta para teste de tentativas',
    email: randomUUID() + '@example.org',
    senha: 'Cw7' + randomUUID()
  };
  const codigoCadastro = await iniciarDesafio('/auth/registrar', cadastro);
  const incorreto = codigoCadastro === '000000' ? '000001' : '000000';
  for (let tentativa = 1; tentativa <= 5; tentativa++) {
    const resposta = await requisicao('POST', '/auth/registrar', null, { ...cadastro, codigo2fa: incorreto });
    assert.equal(resposta.status, tentativa < 5 ? 400 : 429);
  }
  assert.equal((await requisicao('POST', '/auth/registrar', null, cadastro)).status, 429);
  assert.equal((await requisicao('POST', '/auth/login', null, { ...login, codigo2fa })).status, 400);
  const [a, b] = await Promise.all([novoCliente(), novoCliente()]);
  const novoEmail = randomUUID() + '@example.org';
  const campo = 'emailComunicacao';
  const codigoPerfil = await iniciarDesafio('/perfil/verificacao/solicitar',
    { campo, canal: 'EMAIL', novoValor: novoEmail }, a, novoEmail);
  assert.equal((await requisicao('PUT', '/perfil/me/protegido', a,
    { campo, valor: 'outro@example.org', codigo: codigoPerfil })).status, 400);
  const perfil = await sucesso('PUT', '/perfil/me/protegido', a, { campo, valor: novoEmail, codigo: codigoPerfil });
  assert.equal(perfil.emailComunicacao, novoEmail);
  assert.equal((await sucesso('GET', '/perfil/me', b)).emailComunicacao === novoEmail, false);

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
  const pedido = { tentativa: randomUUID(), enderecoId: endereco.id, modalidade: 'expresso',
    cupom: 'COLD10', pagamento: 'BOLETO', totalEsperado: 64.99, itens: [item] };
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
  assert.equal(compra.quantiaTotal, 64.99);
  assert.equal(compra.valores.desconto, 5);
  assert.equal(compra.valores.frete, 19.99);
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
