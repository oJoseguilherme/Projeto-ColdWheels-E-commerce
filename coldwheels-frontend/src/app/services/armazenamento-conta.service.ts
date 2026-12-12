import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { AuthService } from '../auth/auth.service';

@Injectable({ providedIn: 'root' })
export class ArmazenamentoConta {
  private readonly auth = inject(AuthService);
  readonly titular = computed(() => {
    const sessao = this.auth.sessao();
    return sessao.autenticado && sessao.subject ? sessao.subject : null;
  });

  constructor() {
    // As versões anteriores não registravam a quem pertenciam esses dados.
    try {
      const chaves = [
        'coldwheels_store_cart', 'cw_consumer_enderecos', 'cw_consumer_favoritos',
        'cw_consumer_recentes', 'cw_consumer_cartoes', 'cw_consumer_pedidos',
        'cw_consumer_posvenda', 'cw_consumer_avaliacoes', 'cw_consumer_notificacoes',
        'cw_consumer_pref_com', 'cw_consumer_pref_cookies'
      ];
      chaves.forEach(chave => localStorage.removeItem(chave));
    } catch {
      // O navegador pode bloquear o armazenamento local.
    }
  }

  estado<T>(nome: string, inicial: () => T, persistir = true) {
    const chave = computed(() => this.chave(nome, this.titular()));
    const valor = linkedSignal({
      source: chave,
      computation: atual => persistir ? this.lerChave(atual, inicial) : inicial()
    });

    return Object.assign(valor.asReadonly(), {
      set: (proximo: T) => {
        if (persistir) this.gravarChave(chave(), proximo);
        valor.set(proximo);
      }
    });
  }

  ler<T>(nome: string, titular: string | null, inicial: () => T): T {
    return this.lerChave(this.chave(nome, titular), inicial);
  }

  gravar<T>(nome: string, titular: string | null, valor: T): void {
    this.gravarChave(this.chave(nome, titular), valor);
  }

  private chave(nome: string, titular: string | null): string {
    return titular === null
      ? `coldwheels:visitante:${nome}`
      : `coldwheels:conta:${encodeURIComponent(titular)}:${nome}`;
  }

  private lerChave<T>(chave: string, inicial: () => T): T {
    try {
      const salvo = localStorage.getItem(chave);
      if (salvo) return JSON.parse(salvo) as T;
    } catch {
      // A interface pode continuar funcionando sem armazenamento local.
    }
    return inicial();
  }

  private gravarChave<T>(chave: string, valor: T): void {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      // O estado atual continua disponível em memória.
    }
  }
}
