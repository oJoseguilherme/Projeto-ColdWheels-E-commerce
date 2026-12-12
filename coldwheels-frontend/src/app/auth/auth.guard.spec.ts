import { describe, expect, it } from 'vitest';
import { destinoPermitido } from './auth.guard';
import { inicioDaSessao, visitante } from './auth.service';

const cliente = { ...visitante, autenticado: true, roles: ['CLIENTE'], cadastroCompleto: true };
const pendente = { ...cliente, cadastroCompleto: false };
const admin = { ...cliente, roles: ['ADMIN', 'CLIENTE'] };
const semPapel = { ...cliente, roles: [] };

describe('Autorização das rotas ColdWheels', () => {
  it('visitante só entra na tela de acesso', () => {
    expect(destinoPermitido('entrada', visitante)).toBe(true);
    for (const rota of [undefined, 'catalogo', 'cadastro', 'negado', 'conta']) {
      expect(destinoPermitido(rota, visitante)).toBe('/entrar');
    }
  });
  it('protege checkout e endereços por papel', () => {
    for (const s of [cliente, pendente, admin]) expect(destinoPermitido('conta', s)).toBe(true);
    expect(destinoPermitido('conta', semPapel)).toBe('/sem-acesso');
  });
  it('cliente novo completa os dados no e-commerce', () => {
    expect(destinoPermitido('catalogo', pendente)).toBe('/completar-cadastro');
    expect(destinoPermitido(undefined, pendente)).toBe('/completar-cadastro');
    expect(destinoPermitido('cadastro', pendente)).toBe(true);
  });
  it('cliente completo pode ver o catálogo e não entra no painel', () => {
    expect(destinoPermitido('catalogo', cliente)).toBe(true);
    expect(destinoPermitido(undefined, cliente)).toBe('/catalogo');
    expect(destinoPermitido('cadastro', cliente)).toBe('/catalogo');
  });
  it('admin pode entrar no painel e ver o catálogo', () => {
    expect(inicioDaSessao(admin)).toBe('/admin');
    expect(destinoPermitido(undefined, admin)).toBe(true);
    expect(destinoPermitido('catalogo', admin)).toBe(true);
  });
  it('usuário sem papel vê a mensagem de acesso restrito', () => {
    expect(inicioDaSessao(semPapel)).toBe('/sem-acesso');
    expect(destinoPermitido('catalogo', semPapel)).toBe('/sem-acesso');
    expect(destinoPermitido(undefined, semPapel)).toBe('/sem-acesso');
    expect(destinoPermitido('negado', semPapel)).toBe(true);
  });
});
