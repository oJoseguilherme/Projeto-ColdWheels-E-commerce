import { Injectable, computed, inject, signal } from '@angular/core';
import { ArmazenamentoConta } from './armazenamento-conta.service';

export interface ItemCarrinhoLoja {
  id: number;
  tipo: 'CARRINHO' | 'PISTA';
  nome: string;
  preco: number;
  precoOriginal?: number;
  imagemUrl: string;
  quantidade: number;
  subtitulo?: string;
}

const CARRINHO = 'carrinho';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly armazenamento = inject(ArmazenamentoConta);
  private readonly _itens = this.armazenamento.estado<ItemCarrinhoLoja[]>(CARRINHO, () => []);
  private readonly visitanteImportado = signal(false);
  readonly podeImportarVisitante = computed(() => this.armazenamento.titular() !== null
    && !this.visitanteImportado()
    && this.armazenamento.ler<ItemCarrinhoLoja[]>(CARRINHO, null, () => []).length > 0);

  readonly itens = computed(() => this._itens());
  readonly totalItens = computed(() =>
    this._itens().reduce((acc, item) => acc + item.quantidade, 0)
  );
  readonly subtotal = computed(() =>
    this._itens().reduce((acc, item) => acc + item.preco * item.quantidade, 0)
  );

  adicionar(produto: Omit<ItemCarrinhoLoja, 'quantidade'>, quantidade = 1): void {
    const lista = [...this._itens()];
    const idx = lista.findIndex((i) => i.id === produto.id && i.tipo === produto.tipo);

    if (idx >= 0) {
      lista[idx] = { ...lista[idx], quantidade: lista[idx].quantidade + quantidade };
    } else {
      lista.push({ ...produto, quantidade });
    }

    this._itens.set(lista);
    if (this.armazenamento.titular() === null) this.visitanteImportado.set(false);
  }

  alterarQuantidade(id: number, tipo: 'CARRINHO' | 'PISTA', delta: number): void {
    const lista = this._itens()
      .map((item) =>
        item.id === id && item.tipo === tipo
          ? { ...item, quantidade: item.quantidade + delta }
          : item
      )
      .filter((item) => item.quantidade > 0);

    this._itens.set(lista);
  }

  remover(id: number, tipo: 'CARRINHO' | 'PISTA'): void {
    const lista = this._itens().filter((item) => !(item.id === id && item.tipo === tipo));
    this._itens.set(lista);
  }

  limpar(): void {
    this._itens.set([]);
    this.armazenamento.gravar(CARRINHO, null, []);
  }

  importarCarrinhoVisitante(): void {
    if (!this.podeImportarVisitante()) return;
    const itens = this.armazenamento.ler<ItemCarrinhoLoja[]>(CARRINHO, null, () => []);
    for (const { quantidade, ...produto } of itens) this.adicionar(produto, quantidade);
    this.armazenamento.gravar(CARRINHO, null, []);
    this.visitanteImportado.set(true);
  }
}
