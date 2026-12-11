import { Injectable, computed, signal } from '@angular/core';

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

const CART_STORAGE_KEY = 'coldwheels_store_cart';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly _itens = signal<ItemCarrinhoLoja[]>(this.carregar());

  readonly itens = this._itens.asReadonly();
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
    this.salvar(lista);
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
    this.salvar(lista);
  }

  remover(id: number, tipo: 'CARRINHO' | 'PISTA'): void {
    const lista = this._itens().filter((item) => !(item.id === id && item.tipo === tipo));
    this._itens.set(lista);
    this.salvar(lista);
  }

  limpar(): void {
    this._itens.set([]);
    this.salvar([]);
  }

  private carregar(): ItemCarrinhoLoja[] {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ItemCarrinhoLoja[]) : [];
    } catch {
      return [];
    }
  }

  private salvar(itens: ItemCarrinhoLoja[]): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(itens));
    } catch {
      // ignora erro de quota
    }
  }
}
