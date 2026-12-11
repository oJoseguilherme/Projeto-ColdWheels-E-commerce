import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';

type TipoStatus = '404' | 'erro' | 'manutencao' | 'sessao-expirada' | 'acesso-negado' | 'sem-conexao';

@Component({
  selector: 'app-store-status-page',
  standalone: true,
  imports: [RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-status-main">
        <section class="cw-status-card">
          <div class="cw-status-icon" [class.warn]="tipo() === 'manutencao' || tipo() === 'sessao-expirada'" [class.err]="tipo() === 'erro' || tipo() === 'acesso-negado'">
            <mat-icon>{{ info().icone }}</mat-icon>
          </div>
          <span class="cw-status-code">{{ info().codigo }}</span>
          <h1>{{ info().titulo }}</h1>
          <p>{{ info().descricao }}</p>

          <div class="cw-status-actions">
            @if (tipo() === 'sessao-expirada') {
              <a routerLink="/entrar" class="cw-btn-pri">Entrar novamente</a>
            } @else if (tipo() === 'sem-conexao' || tipo() === 'erro') {
              <button type="button" class="cw-btn-pri" (click)="recarregar()">Tentar novamente</button>
            }
            <a routerLink="/" class="cw-btn-pri">Ir para a página inicial</a>
            <a routerLink="/ajuda" class="cw-btn-sec">Central de ajuda</a>
          </div>
        </section>
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; display: flex; flex-direction: column; }
    .cw-status-main { flex: 1; display: flex; align-items: center; justify-content: center; padding: 48px 16px; }
    .cw-status-card {
      width: 100%; max-width: 540px; background: #fff; border: 1px solid #e2e8f0;
      border-radius: 18px; padding: 42px 28px; text-align: center;
      display: flex; flex-direction: column; align-items: center; gap: 12px;
      box-shadow: 0 12px 32px rgba(15,23,42,0.06);
    }
    .cw-status-icon {
      width: 68px; height: 68px; border-radius: 50%; background: #e0f2fe; color: #0284c7;
      display: flex; align-items: center; justify-content: center;
    }
    .cw-status-icon.warn { background: #fef3c7; color: #b45309; }
    .cw-status-icon.err { background: #fee2e2; color: #dc2626; }
    .cw-status-icon mat-icon { font-size: 36px; width: 36px; height: 36px; }
    .cw-status-code { font-size: 0.78rem; font-weight: 800; letter-spacing: 0.08em; color: #0284c7; text-transform: uppercase; }
    h1 { margin: 0; font-size: 1.55rem; }
    p { margin: 0; color: #64748b; line-height: 1.55; max-width: 440px; }
    .cw-status-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 12px; }
    .cw-btn-pri, .cw-btn-sec {
      padding: 11px 20px; border-radius: 10px; font-weight: 700; font-size: 0.9rem;
      text-decoration: none; cursor: pointer; border: none;
    }
    .cw-btn-pri { background: #0284c7; color: #fff; }
    .cw-btn-sec { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
  `]
})
export class StoreStatusPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly tipo = signal<TipoStatus>('404');

  readonly info = computed(() => {
    const mapa: Record<TipoStatus, { icone: string; codigo: string; titulo: string; descricao: string }> = {
      '404': {
        icone: 'explore_off',
        codigo: 'ERRO 404',
        titulo: 'Página não encontrada',
        descricao: 'O endereço que você procurou não existe ou foi movido. Que tal voltar para a vitrine da ColdWheels?'
      },
      erro: {
        icone: 'error_outline',
        codigo: 'ERRO 500',
        titulo: 'Algo deu errado por aqui',
        descricao: 'Encontramos um erro interno inesperado ao processar sua solicitação. Nossa equipe já foi notificada.'
      },
      manutencao: {
        icone: 'construction',
        codigo: 'MANUTENÇÃO PROGRAMADA',
        titulo: 'Estamos calibrando as pistas',
        descricao: 'A ColdWheels está passando por uma melhoria rápida para deixar sua experiência ainda mais veloz. Voltamos em instantes!'
      },
      'sessao-expirada': {
        icone: 'lock_clock',
        codigo: 'SESSÃO EXPIRADA',
        titulo: 'Sua sessão expirou por segurança',
        descricao: 'Por proteção à sua conta, precisamos que você faça login novamente para continuar sua compra.'
      },
      'acesso-negado': {
        icone: 'gpp_bad',
        codigo: 'ACESSO RESTRITO · 403',
        titulo: 'Acesso não autorizado',
        descricao: 'Sua conta não possui permissão para acessar esta página. Volte para a loja ou entre com outra conta.'
      },
      'sem-conexao': {
        icone: 'wifi_off',
        codigo: 'SEM CONEXÃO',
        titulo: 'Falha de conexão com a rede',
        descricao: 'Não conseguimos alcançar os servidores da ColdWheels. Verifique sua internet e tente novamente.'
      }
    };
    return mapa[this.tipo()];
  });

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      this.tipo.set((d['statusTipo'] as TipoStatus) || '404');
    });
  }

  recarregar(): void {
    if (typeof window !== 'undefined') window.location.reload();
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
