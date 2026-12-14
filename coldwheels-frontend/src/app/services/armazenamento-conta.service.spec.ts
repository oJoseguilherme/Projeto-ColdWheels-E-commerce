import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService, Sessao, visitante } from '../auth/auth.service';
import { CartService } from './cart.service';
import { StoreConsumerService } from './store-consumer.service';

describe('Dados da loja por titular', () => {
  const produto = { id: 1, tipo: 'PISTA' as const, nome: 'Pista', preco: 15, imagemUrl: '' };
  const sessao = signal<Sessao>(visitante);
  const entrar = (subject: string) => sessao.set({ ...visitante, autenticado: true, subject });
  const sair = () => sessao.set(visitante);

  beforeEach(() => {
    localStorage.clear();
    sair();
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(),
      provideRouter([]),
      { provide: AuthService, useValue: { sessao } }
    ] });
  });

  it('não mistura carrinho, favoritos, cupom ou CEP de titular e visitante', () => {
    localStorage.setItem('coldwheels_store_cart', JSON.stringify([{ ...produto, quantidade: 12 }]));
    const carrinho = TestBed.inject(CartService);
    const loja = TestBed.inject(StoreConsumerService);
    expect(carrinho.itens()).toEqual([]);
    expect(localStorage.getItem('coldwheels_store_cart')).toBeNull();

    entrar('A');
    carrinho.adicionar(produto, 2);
    loja.toggleFavorito('pista', produto.id);
    loja.aplicarCupom('COLD10');
    loja.simularFrete('77000000');

    entrar('B');
    expect(carrinho.itens()).toEqual([]);
    expect(loja.favoritosKeys()).toEqual([]);
    expect(loja.cupomAtivo()).toBeNull();
    expect(loja.cepFrete()).toBe('');
    carrinho.adicionar(produto, 3);

    sair();
    expect(carrinho.itens()).toEqual([]);
    entrar('A');
    expect(carrinho.totalItens()).toBe(2);
    expect(loja.favoritosKeys()).toEqual(['pista-1']);
    entrar('B');
    expect(carrinho.totalItens()).toBe(3);
  });

  it('só importa o carrinho de visitante por ação explícita', () => {
    const carrinho = TestBed.inject(CartService);
    carrinho.adicionar(produto, 2);
    entrar('A');
    expect(carrinho.itens()).toEqual([]);
    expect(carrinho.podeImportarVisitante()).toBe(true);
    carrinho.importarCarrinhoVisitante();
    carrinho.importarCarrinhoVisitante();
    expect(carrinho.totalItens()).toBe(2);
    entrar('B');
    expect(carrinho.itens()).toEqual([]);
    expect(carrinho.podeImportarVisitante()).toBe(false);
  });
});
