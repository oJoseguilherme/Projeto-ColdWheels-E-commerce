import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import {
  SolicitacaoPosVenda,
  StoreConsumerService,
  TipoSolicitacaoPosVenda
} from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';

@Component({
  selector: 'app-store-postsale',
  standalone: true,
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <nav class="cw-crumb" aria-label="Breadcrumb">
          <a routerLink="/">Início</a>
          <mat-icon>chevron_right</mat-icon>
          <a routerLink="/meus-pedidos">Meus Pedidos</a>
          <mat-icon>chevron_right</mat-icon>
          <span>Pós-venda e Avaliações</span>
        </nav>

        <header class="cw-ps-head">
          <h1>Central de Pós-venda</h1>
          <p>Solicite cancelamento, troca, devolução, reembolso ou avalie sua experiência de compra.</p>
          <div class="cw-ps-tabs">
            <button type="button" [class.active]="aba() === 'nova'" (click)="aba.set('nova')">Nova solicitação</button>
            <button type="button" [class.active]="aba() === 'acompanhar'" (click)="aba.set('acompanhar')">
              Acompanhar ({{ consumer.solicitacoes().length }})
            </button>
            <button type="button" [class.active]="aba() === 'avaliar'" (click)="aba.set('avaliar')">Avaliar produto e compra</button>
          </div>
        </header>

        @if (confirmacaoAtual(); as conf) {
          <!-- Tela de confirmação de cancelamento / reembolso / solicitação -->
          <section class="cw-confirm-box">
            <mat-icon>check_circle</mat-icon>
            <h2>
              @switch (conf.tipo) {
                @case ('CANCELAMENTO') { Cancelamento confirmado! }
                @case ('REEMBOLSO') { Solicitação de reembolso confirmada! }
                @case ('TROCA') { Solicitação de troca registrada! }
                @default { Solicitação de devolução registrada! }
              }
            </h2>
            <p>
              Protocolo <strong>{{ conf.protocolo }}</strong> para o pedido <strong>{{ conf.pedidoNumero }}</strong>.
              @if (conf.tipo === 'REEMBOLSO' || conf.tipo === 'CANCELAMENTO') {
                O reembolso será processado no mesmo meio de pagamento utilizado na compra.
              } @else {
                Enviamos o código de postagem reversa gratuita para o seu e-mail.
              }
            </p>
            <div class="cw-row-btns">
              <button type="button" class="cw-btn-pri" (click)="confirmacaoAtual.set(null); aba.set('acompanhar')">
                Acompanhar solicitação
              </button>
              <a [routerLink]="['/meus-pedidos', conf.pedidoId]" class="cw-btn-sec">Voltar ao pedido</a>
            </div>
          </section>
        } @else {
          @switch (aba()) {
            @case ('nova') {
              <form class="cw-card-form" (ngSubmit)="enviarSolicitacao()">
                <h2>Abrir solicitação de pós-venda</h2>

                <div class="cw-type-grid">
                  @for (t of tipos; track t.id) {
                    <button
                      type="button"
                      class="cw-type-btn"
                      [class.active]="tipoSelecionado() === t.id"
                      (click)="tipoSelecionado.set(t.id)"
                    >
                      <mat-icon>{{ t.icone }}</mat-icon>
                      <strong>{{ t.label }}</strong>
                      <small>{{ t.desc }}</small>
                    </button>
                  }
                </div>

                <div class="cw-form-grid">
                  <label>
                    <span>Pedido</span>
                    <select name="pedido" [(ngModel)]="pedidoIdSelecionado" required>
                      @for (p of consumer.pedidos(); track p.id) {
                        <option [value]="p.id">{{ p.numero }} — {{ p.data }} ({{ formatar(p.total) }})</option>
                      }
                    </select>
                  </label>

                  <label>
                    <span>Motivo da solicitação</span>
                    <select name="motivo" [(ngModel)]="motivo" required>
                      <option value="Arrependimento da compra (prazo de 7 dias)">Arrependimento da compra (prazo de 7 dias)</option>
                      <option value="Embalagem ou produto danificado no transporte">Embalagem ou produto danificado no transporte</option>
                      <option value="Produto diferente do anunciado">Produto diferente do anunciado</option>
                      <option value="Defeito de fabricação">Defeito de fabricação</option>
                      <option value="Atraso ou problema na entrega">Atraso ou problema na entrega</option>
                    </select>
                  </label>
                </div>

                <label class="cw-full-field">
                  <span>Descreva o ocorrido</span>
                  <textarea name="desc" [(ngModel)]="descricao" rows="4" placeholder="Informe detalhes que ajudem nossa equipe a agilizar seu atendimento..." required></textarea>
                </label>

                <!-- Envio de imagens e evidências -->
                <div class="cw-upload-box">
                  <label class="cw-upload-label">
                    <mat-icon>add_photo_alternate</mat-icon>
                    <span>Enviar imagens / evidências (opcional)</span>
                    <input type="file" accept="image/*" multiple (change)="onArquivosSelecionados($event)" hidden />
                  </label>
                  @if (evidencias().length > 0) {
                    <div class="cw-preview-grid">
                      @for (img of evidencias(); track img; let idx = $index) {
                        <div class="cw-prev-item">
                          <img [src]="img" alt="Evidência enviada" />
                          <button type="button" (click)="removerEvidencia(idx)" aria-label="Remover imagem">×</button>
                        </div>
                      }
                    </div>
                  }
                </div>

                <button type="submit" class="cw-btn-pri">Enviar solicitação</button>
              </form>
            }

            @case ('acompanhar') {
              <div class="cw-stack">
                @for (s of consumer.solicitacoes(); track s.id) {
                  <article class="cw-sol-card">
                    <div class="cw-sol-top">
                      <div>
                        <strong>{{ s.protocolo }} — {{ s.tipo }}</strong>
                        <span>Pedido {{ s.pedidoNumero }} · Aberto em {{ s.dataAbertura }}</span>
                      </div>
                      <span class="cw-sol-status">{{ s.status.replace('_', ' ') }}</span>
                    </div>
                    <p><strong>Motivo:</strong> {{ s.motivo }}</p>
                    <p>{{ s.descricao }}</p>
                  </article>
                } @empty {
                  <div class="cw-empty">Você não possui solicitações de pós-venda abertas.</div>
                }
              </div>
            }

            @case ('avaliar') {
              <form class="cw-card-form" (ngSubmit)="enviarAvaliacaoCompleta()">
                <h2>Avaliar produto e experiência de compra</h2>
                <div class="cw-form-grid">
                  <label>
                    <span>Pedido adquirido</span>
                    <select name="pedAv" [(ngModel)]="pedidoIdSelecionado">
                      @for (p of consumer.pedidos(); track p.id) {
                        <option [value]="p.id">{{ p.numero }} — {{ p.itens[0]?.nome }}</option>
                      }
                    </select>
                  </label>
                  <label>
                    <span>Nota do produto</span>
                    <select name="notaProd" [(ngModel)]="notaProduto">
                      <option [ngValue]="5">5 estrelas — Excelente</option>
                      <option [ngValue]="4">4 estrelas — Muito bom</option>
                      <option [ngValue]="3">3 estrelas — Bom</option>
                      <option [ngValue]="2">2 estrelas — Regular</option>
                      <option [ngValue]="1">1 estrela — Ruim</option>
                    </select>
                  </label>
                  <label>
                    <span>Nota da experiência de compra e entrega</span>
                    <select name="notaExp" [(ngModel)]="notaExperiencia">
                      <option [ngValue]="5">5 estrelas — Impecável</option>
                      <option [ngValue]="4">4 estrelas — Boa</option>
                      <option [ngValue]="3">3 estrelas — Neutra</option>
                      <option [ngValue]="2">2 estrelas — Pode melhorar</option>
                      <option [ngValue]="1">1 estrela — Insatisfeito</option>
                    </select>
                  </label>
                  <label>
                    <span>Título da avaliação</span>
                    <input type="text" name="titAv" [(ngModel)]="tituloAvaliacao" placeholder="Ex: Chegou perfeito e super rápido" required />
                  </label>
                </div>
                <label class="cw-full-field">
                  <span>Seu comentário</span>
                  <textarea name="comAv" [(ngModel)]="comentarioAvaliacao" rows="4" placeholder="Conte sobre a embalagem, qualidade do die-cast e entrega..." required></textarea>
                </label>
                <button type="submit" class="cw-btn-pri">Publicar avaliação</button>
              </form>
            }
          }
        }
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-container { max-width: 1040px; margin: 0 auto; padding: 20px 16px 48px; }
    .cw-crumb { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #64748b; margin-bottom: 16px; }
    .cw-crumb a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .cw-crumb mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-ps-head {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 22px 24px; margin-bottom: 20px;
    }
    .cw-ps-head h1 { margin: 0 0 6px; font-size: 1.55rem; }
    .cw-ps-head p { margin: 0 0 16px; color: #64748b; font-size: 0.92rem; }
    .cw-ps-tabs { display: flex; flex-wrap: wrap; gap: 8px; }
    .cw-ps-tabs button {
      padding: 9px 16px; border-radius: 999px; border: 1px solid #cbd5e1;
      background: #f8fafc; font-weight: 700; font-size: 0.86rem; cursor: pointer;
    }
    .cw-ps-tabs button.active { background: #0284c7; border-color: #0284c7; color: #fff; }
    .cw-card-form {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px; display: grid; gap: 18px;
    }
    .cw-card-form h2 { margin: 0; font-size: 1.25rem; }
    .cw-type-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .cw-type-btn {
      padding: 14px; border-radius: 12px; border: 1.5px solid #e2e8f0; background: #fff;
      text-align: left; display: flex; flex-direction: column; gap: 4px; cursor: pointer;
    }
    .cw-type-btn.active { border-color: #0284c7; background: #f0f9ff; }
    .cw-type-btn mat-icon { color: #0284c7; }
    .cw-type-btn small { color: #64748b; font-size: 0.78rem; }
    .cw-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .cw-form-grid label, .cw-full-field { display: grid; gap: 5px; font-size: 0.85rem; font-weight: 600; color: #334155; }
    .cw-form-grid select, .cw-form-grid input, .cw-full-field textarea {
      padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: inherit;
    }
    .cw-upload-box { padding: 16px; border-radius: 10px; border: 1.5px dashed #94a3b8; background: #f8fafc; display: grid; gap: 12px; }
    .cw-upload-label { display: inline-flex; align-items: center; gap: 8px; color: #0284c7; font-weight: 700; cursor: pointer; }
    .cw-preview-grid { display: flex; flex-wrap: wrap; gap: 10px; }
    .cw-prev-item { position: relative; width: 76px; height: 76px; border-radius: 8px; overflow: hidden; border: 1px solid #cbd5e1; }
    .cw-prev-item img { width: 100%; height: 100%; object-fit: cover; }
    .cw-prev-item button {
      position: absolute; top: 2px; right: 2px; width: 20px; height: 20px;
      border-radius: 50%; border: none; background: #dc2626; color: #fff; cursor: pointer; font-weight: 700;
    }
    .cw-stack { display: grid; gap: 12px; }
    .cw-sol-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; display: grid; gap: 6px; }
    .cw-sol-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .cw-sol-top div { display: flex; flex-direction: column; }
    .cw-sol-top span { font-size: 0.82rem; color: #64748b; }
    .cw-sol-status { padding: 4px 10px; border-radius: 999px; background: #e0f2fe; color: #0369a1; font-size: 0.78rem; font-weight: 700; }
    .cw-sol-card p { margin: 0; font-size: 0.9rem; color: #334155; }
    .cw-confirm-box {
      background: #fff; border: 1px solid #bbf7d0; border-radius: 16px; padding: 40px 24px;
      text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px;
    }
    .cw-confirm-box mat-icon { font-size: 54px; width: 54px; height: 54px; color: #16a34a; }
    .cw-row-btns { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; margin-top: 8px; }
    .cw-btn-pri, .cw-btn-sec {
      padding: 11px 20px; border-radius: 10px; font-weight: 700; font-size: 0.9rem;
      text-decoration: none; cursor: pointer; border: none; justify-self: start;
    }
    .cw-btn-pri { background: #0284c7; color: #fff; }
    .cw-btn-sec { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
    .cw-empty { background: #fff; padding: 36px; border-radius: 12px; text-align: center; color: #64748b; }
    @media (max-width: 820px) {
      .cw-type-grid, .cw-form-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class StorePostsaleComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);

  readonly aba = signal<'nova' | 'acompanhar' | 'avaliar'>('nova');
  readonly tipoSelecionado = signal<TipoSolicitacaoPosVenda>('TROCA');
  readonly evidencias = signal<string[]>([]);
  readonly confirmacaoAtual = signal<SolicitacaoPosVenda | null>(null);

  readonly tipos: { id: TipoSolicitacaoPosVenda; label: string; desc: string; icone: string }[] = [
    { id: 'CANCELAMENTO', label: 'Cancelamento', desc: 'Cancelar pedido antes ou após envio', icone: 'cancel' },
    { id: 'TROCA', label: 'Troca', desc: 'Trocar por outra unidade ou item', icone: 'swap_horiz' },
    { id: 'DEVOLUCAO', label: 'Devolução', desc: 'Devolver produto em até 30 dias', icone: 'assignment_return' },
    { id: 'REEMBOLSO', label: 'Reembolso', desc: 'Solicitar estorno do valor pago', icone: 'currency_exchange' }
  ];

  pedidoIdSelecionado = '';
  motivo = 'Embalagem ou produto danificado no transporte';
  descricao = '';

  notaProduto = 5;
  notaExperiencia = 5;
  tituloAvaliacao = '';
  comentarioAvaliacao = '';

  ngOnInit(): void {
    const paramId = this.route.snapshot.paramMap.get('pedidoId');
    this.pedidoIdSelecionado = paramId || this.consumer.pedidos()[0]?.id || '';
  }

  onArquivosSelecionados(event: Event): void {
    const files = (event.target as HTMLInputElement).files;
    if (!files) return;
    Array.from(files).slice(0, 4).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          this.evidencias.update((l) => [...l, reader.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  }

  removerEvidencia(idx: number): void {
    this.evidencias.update((l) => l.filter((_, i) => i !== idx));
  }

  enviarSolicitacao(): void {
    const ped = this.consumer.buscarPedido(this.pedidoIdSelecionado);
    if (!ped || !this.descricao.trim()) {
      this.ui.mostrarToast('Selecione um pedido e descreva a solicitação.', 'aviso');
      return;
    }
    const criada = this.consumer.criarSolicitacaoPosVenda({
      pedidoId: ped.id,
      pedidoNumero: ped.numero,
      tipo: this.tipoSelecionado(),
      motivo: this.motivo,
      descricao: this.descricao.trim(),
      evidencias: this.evidencias(),
      valorReembolso: ped.total
    });
    this.descricao = '';
    this.evidencias.set([]);
    this.confirmacaoAtual.set(criada);
    this.ui.mostrarToast(`Solicitação ${criada.protocolo} registrada!`, 'sucesso');
  }

  enviarAvaliacaoCompleta(): void {
    const ped = this.consumer.buscarPedido(this.pedidoIdSelecionado);
    const item = ped?.itens[0];
    this.consumer.adicionarAvaliacao({
      produtoKey: item ? `${item.tipoSlug}-${item.id}` : 'default',
      autor: 'Cliente ColdWheels',
      nota: this.notaProduto,
      titulo: this.tituloAvaliacao.trim() || 'Ótima experiência',
      comentario: `${this.comentarioAvaliacao.trim()} (Experiência de compra: ${this.notaExperiencia}/5 ★)`,
      compraVerificada: true
    });
    this.tituloAvaliacao = '';
    this.comentarioAvaliacao = '';
    this.ui.mostrarToast('Obrigado! Sua avaliação do produto e da experiência foi publicada.', 'sucesso');
  }

  formatar(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
