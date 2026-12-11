import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';

import { AuthService } from '../../../auth/auth.service';
import { CartService } from '../../../services/cart.service';
import { Pedido, PedidoService } from '../../../services/pedido.service';
import {
  PedidoCliente,
  STATUS_PEDIDO_INFO,
  StatusPedido,
  StoreConsumerService
} from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';
import { StoreTrackingMapComponent } from '../shared/store-tracking-map/store-tracking-map';
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-store-orders',
  standalone: true,
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent, StoreTrackingMapComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <nav class="cw-crumb" aria-label="Breadcrumb">
          <a routerLink="/">Início</a>
          <mat-icon>chevron_right</mat-icon>
          <a routerLink="/minha-conta">Minha Conta</a>
          <mat-icon>chevron_right</mat-icon>
          @if (pedidoAtual(); as ped) {
            <a routerLink="/meus-pedidos">Meus Pedidos</a>
            <mat-icon>chevron_right</mat-icon>
            <span>{{ ped.numero }}</span>
          } @else {
            <span>Meus Pedidos</span>
          }
        </nav>

        @if (pedidoAtual(); as ped) {
          <!-- DETALHE DO PEDIDO -->
          <section class="cw-detail-card">
            <header class="cw-det-head">
              <div>
                <h1>Pedido {{ ped.numero }}</h1>
                <p>Realizado em {{ ped.data }} · {{ ped.modalidadeEntrega }}</p>
              </div>
              <span
                class="cw-status-badge"
                [style.color]="statusInfo[ped.status].cor"
                [style.background]="statusInfo[ped.status].bg"
              >
                <mat-icon>{{ statusInfo[ped.status].icone }}</mat-icon>
                {{ statusInfo[ped.status].label }}
              </span>
            </header>

            <!-- Barra de progresso dos estados -->
            @if (ped.status !== 'CANCELADO' && ped.status !== 'PROBLEMA_ENTREGA') {
              <ol class="cw-progress-bar">
                @for (st of etapasProgresso; track st.etapa) {
                  <li [class.done]="statusInfo[ped.status].etapa >= st.etapa">
                    <span>{{ st.etapa }}</span>
                    <small>{{ st.label }}</small>
                  </li>
                }
              </ol>
            } @else if (ped.status === 'PROBLEMA_ENTREGA') {
              <div class="cw-alert-banner warn">
                <mat-icon>report_problem</mat-icon>
                <div>
                  <strong>Ocorrência na entrega</strong>
                  <p>Houve um imprevisto na tentativa de entrega. Nossa equipe já está atuando ou você pode abrir uma solicitação no pós-venda.</p>
                </div>
              </div>
            } @else {
              <div class="cw-alert-banner err">
                <mat-icon>cancel</mat-icon>
                <div>
                  <strong>Pedido cancelado</strong>
                  <p>Este pedido foi cancelado. Caso tenha havido pagamento, o estorno é processado automaticamente.</p>
                </div>
              </div>
            }

            <!-- Ações rápidas do pedido -->
            <div class="cw-det-actions">
              <button type="button" class="cw-btn-pri" (click)="comprarNovamente(ped)">
                <mat-icon>replay</mat-icon> Comprar novamente
              </button>
              @if (ped.status === 'SAIU_PARA_ENTREGA' || ped.status === 'EM_TRANSPORTE' || ped.status === 'ENVIADO') {
                <button type="button" class="cw-btn-ok" (click)="confirmarEntrega(ped)">
                  <mat-icon>verified</mat-icon> Confirmar entrega
                </button>
              }
              @if (ped.status === 'AGUARDANDO_PAGAMENTO') {
                <button type="button" class="cw-btn-ok" (click)="retentarPagamento(ped)">
                  <mat-icon>payments</mat-icon> Pagar agora
                </button>
              }
              <button type="button" class="cw-btn-sec" (click)="modalDoc.set('comprovante')">
                <mat-icon>receipt</mat-icon> Comprovante
              </button>
              <button type="button" class="cw-btn-sec" (click)="modalDoc.set('nfe')">
                <mat-icon>description</mat-icon> Nota Fiscal
              </button>
              <a [routerLink]="['/pos-venda', ped.id]" class="cw-btn-sec">
                <mat-icon>support_agent</mat-icon> Troca / Devolução / Avaliar
              </a>
            </div>

            <div class="cw-det-grid">
              <!-- Itens do pedido -->
              <div class="cw-box">
                <h2>Itens do pedido ({{ ped.itens.length }})</h2>
                @for (it of ped.itens; track it.tipo + '-' + it.id) {
                  <div class="cw-item-row">
                    <img [src]="it.imagemUrl" [alt]="it.nome" />
                    <div>
                      <a [routerLink]="['/loja/produto', it.tipoSlug, it.id]">{{ it.nome }}</a>
                      <small>{{ it.quantidade }}x · {{ formatar(it.precoUnitario) }}</small>
                    </div>
                    <strong>{{ formatar(it.precoUnitario * it.quantidade) }}</strong>
                  </div>
                }
                <hr />
                <div class="cw-sum-line"><span>Subtotal</span><span>{{ formatar(ped.subtotal) }}</span></div>
                <div class="cw-sum-line"><span>Frete</span><span>{{ ped.frete === 0 ? 'Grátis' : formatar(ped.frete) }}</span></div>
                <div class="cw-sum-line total"><span>Total</span><strong>{{ formatar(ped.total) }}</strong></div>
              </div>

              <!-- Rastreamento e Endereço -->
              <div class="cw-box">
                <h2>Rastreamento da entrega</h2>
                @if (pedidoRealIdSelecionado(); as realId) {
                  <app-store-tracking-map [pedidoId]="realId" />
                }
                <p class="cw-track-code">
                  Código: <strong>{{ ped.codigoRastreio }}</strong> · Previsão: {{ ped.previsaoEntrega }}
                </p>
                <ul class="cw-timeline">
                  @for (ev of ped.rastreio; track ev.data + ev.titulo) {
                    <li>
                      <span class="dot"></span>
                      <div>
                        <strong>{{ ev.titulo }}</strong>
                        <p>{{ ev.descricao }}</p>
                        <small>{{ ev.data }} — {{ ev.local }}</small>
                      </div>
                    </li>
                  }
                </ul>
                <hr />
                <h3>Endereço de entrega</h3>
                <p class="cw-addr-txt">
                  {{ ped.endereco.destinatario }}<br />
                  {{ ped.endereco.logradouro }}, {{ ped.endereco.numero }} — {{ ped.endereco.bairro }}<br />
                  {{ ped.endereco.cidade }}/{{ ped.endereco.uf }} · CEP {{ ped.endereco.cep }}
                </p>
              </div>
            </div>
          </section>

          <!-- Modal Comprovante / Nota Fiscal -->
          @if (modalDoc(); as doc) {
            <div class="cw-modal-bg" (click)="modalDoc.set(null)">
              <div class="cw-doc-modal" (click)="$event.stopPropagation()">
                <div class="cw-doc-head">
                  <h2>{{ doc === 'nfe' ? 'Nota Fiscal Eletrônica (DANFE)' : 'Comprovante de Pagamento' }}</h2>
                  <button type="button" (click)="modalDoc.set(null)" aria-label="Fechar"><mat-icon>close</mat-icon></button>
                </div>
                @if (doc === 'nfe') {
                  <div class="cw-doc-body">
                    <p><strong>Emitente:</strong> ColdWheels Colecionáveis Ltda · CNPJ 12.345.678/0001-99</p>
                    <p><strong>NF-e Nº:</strong> {{ ped.notaFiscalNumero }} · Série 1</p>
                    <p><strong>Chave de acesso:</strong> <code>{{ ped.chaveNfe }}</code></p>
                    <p><strong>Destinatário:</strong> {{ ped.endereco.destinatario }} — {{ ped.endereco.cidade }}/{{ ped.endereco.uf }}</p>
                    <p><strong>Valor total da nota:</strong> {{ formatar(ped.total) }}</p>
                  </div>
                } @else {
                  <div class="cw-doc-body">
                    <p><strong>Pedido:</strong> {{ ped.numero }}</p>
                    <p><strong>Data:</strong> {{ ped.data }}</p>
                    <p><strong>Forma de pagamento:</strong> {{ ped.formaPagamento }} {{ ped.parcelas && ped.parcelas > 1 ? '(' + ped.parcelas + 'x sem juros)' : '(à vista)' }}</p>
                    <p><strong>Status:</strong> {{ statusInfo[ped.status].label }}</p>
                    <p><strong>Valor pago:</strong> {{ formatar(ped.total) }}</p>
                  </div>
                }
                <button type="button" class="cw-btn-pri" (click)="imprimirDoc()">Imprimir / Salvar PDF</button>
              </div>
            </div>
          }
        } @else {
          <!-- LISTAGEM DE TODOS OS PEDIDOS -->
          <header class="cw-list-head">
            <div>
              <h1>Meus Pedidos ({{ pedidosFiltrados().length }})</h1>
              <p>Acompanhe entregas, notas fiscais, comprovantes e solicite pós-venda.</p>
            </div>
            <div class="cw-list-filters">
              <input type="search" [(ngModel)]="buscaPedido" placeholder="Buscar nº do pedido ou produto..." />
              <select [ngModel]="filtroStatus()" (ngModelChange)="filtroStatus.set($event)">
                <option value="">Todos os status (9 estados)</option>
                @for (st of todosStatus; track st) {
                  <option [value]="st">{{ statusInfo[st].label }}</option>
                }
              </select>
            </div>
          </header>

          <!-- Pedidos reais do backend com rastreamento ao vivo -->
          @if (pedidosReais().length > 0) {
            <section class="cw-real-orders-box">
              <h2><mat-icon>location_on</mat-icon> Seus pedidos reais com rastreamento em tempo real ({{ pedidosReais().length }})</h2>
              <div class="cw-real-grid">
                @for (pr of pedidosReais(); track pr.id) {
                  <article class="cw-real-card">
                    <div>
                      <strong>{{ pr.numeroPedido }}</strong>
                      <small>{{ pr.status }} · {{ pr.itensTotais }} item(ns) · {{ formatar(pr.quantiaTotal) }}</small>
                    </div>
                    <a [routerLink]="['/rastrear', pr.id]" class="cw-btn-pri">
                      <mat-icon>map</mat-icon> Rastrear ao vivo
                    </a>
                  </article>
                }
              </div>
            </section>
          }

          <div class="cw-orders-stack">
            @for (ped of pedidosFiltrados(); track ped.id) {
              <article class="cw-order-card">
                <div class="cw-oc-top">
                  <div>
                    <strong>Pedido {{ ped.numero }}</strong>
                    <span>{{ ped.data }}</span>
                  </div>
                  <span
                    class="cw-status-badge"
                    [style.color]="statusInfo[ped.status].cor"
                    [style.background]="statusInfo[ped.status].bg"
                  >
                    <mat-icon>{{ statusInfo[ped.status].icone }}</mat-icon>
                    {{ statusInfo[ped.status].label }}
                  </span>
                </div>

                <div class="cw-oc-body">
                  <div class="cw-oc-items">
                    @for (it of ped.itens; track it.tipo + '-' + it.id) {
                      <div class="cw-oc-item">
                        <img [src]="it.imagemUrl" [alt]="it.nome" />
                        <div>
                          <strong>{{ it.nome }}</strong>
                          <small>{{ it.quantidade }}x · {{ formatar(it.precoUnitario) }}</small>
                        </div>
                      </div>
                    }
                  </div>
                  <div class="cw-oc-right">
                    <span class="cw-oc-total">Total: <strong>{{ formatar(ped.total) }}</strong></span>
                    <div class="cw-oc-btns">
                      <a [routerLink]="['/meus-pedidos', ped.id]" class="cw-btn-pri">Ver detalhes</a>
                      <button type="button" class="cw-btn-sec" (click)="comprarNovamente(ped)">Comprar novamente</button>
                    </div>
                  </div>
                </div>
              </article>
            } @empty {
              <div class="cw-empty">Nenhum pedido encontrado para este filtro.</div>
            }
          </div>
        }
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-container { max-width: 1180px; margin: 0 auto; padding: 20px 16px 48px; }
    .cw-crumb { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #64748b; margin-bottom: 16px; flex-wrap: wrap; }
    .cw-crumb a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .cw-crumb mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-list-head {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px 24px;
      margin-bottom: 18px; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px;
    }
    .cw-list-head h1 { margin: 0 0 4px; font-size: 1.5rem; }
    .cw-list-head p { margin: 0; color: #64748b; font-size: 0.9rem; }
    .cw-list-filters { display: flex; gap: 10px; flex-wrap: wrap; }
    .cw-list-filters input, .cw-list-filters select {
      padding: 9px 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; font-size: 0.88rem;
    }
    .cw-orders-stack { display: grid; gap: 14px; }
    .cw-order-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
    .cw-oc-top {
      padding: 14px 18px; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
    }
    .cw-oc-top div { display: flex; align-items: center; gap: 12px; }
    .cw-oc-top span { font-size: 0.84rem; color: #64748b; }
    .cw-status-badge {
      display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px;
      border-radius: 999px; font-size: 0.8rem; font-weight: 700;
    }
    .cw-status-badge mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-oc-body { padding: 16px 18px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .cw-oc-items { display: grid; gap: 10px; }
    .cw-oc-item { display: flex; align-items: center; gap: 12px; }
    .cw-oc-item img { width: 56px; height: 56px; object-fit: contain; background: #f8fafc; border-radius: 8px; padding: 4px; }
    .cw-oc-item div { display: flex; flex-direction: column; font-size: 0.9rem; }
    .cw-oc-item small { color: #64748b; }
    .cw-oc-right { display: flex; flex-direction: column; align-items: flex-end; gap: 10px; }
    .cw-oc-btns { display: flex; gap: 8px; flex-wrap: wrap; }
    .cw-detail-card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px; display: grid; gap: 20px; }
    .cw-det-head { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; }
    .cw-det-head h1 { margin: 0 0 4px; font-size: 1.5rem; }
    .cw-det-head p { margin: 0; color: #64748b; font-size: 0.9rem; }
    .cw-progress-bar {
      list-style: none; padding: 0; margin: 0;
      display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px;
    }
    .cw-progress-bar li {
      display: flex; flex-direction: column; align-items: center; text-align: center; gap: 6px;
      font-size: 0.76rem; color: #94a3b8;
    }
    .cw-progress-bar li span {
      width: 28px; height: 28px; border-radius: 50%; background: #e2e8f0; color: #475569;
      display: flex; align-items: center; justify-content: center; font-weight: 700;
    }
    .cw-progress-bar li.done { color: #0369a1; font-weight: 700; }
    .cw-progress-bar li.done span { background: #0284c7; color: #fff; }
    .cw-alert-banner {
      display: flex; align-items: flex-start; gap: 12px; padding: 14px 16px; border-radius: 10px; font-size: 0.9rem;
    }
    .cw-alert-banner.warn { background: #ffedd5; color: #9a3412; }
    .cw-alert-banner.err { background: #fee2e2; color: #991b1b; }
    .cw-alert-banner p { margin: 4px 0 0; }
    .cw-det-actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .cw-det-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    .cw-box { padding: 18px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0; display: flex; flex-direction: column; gap: 12px; }
    .cw-box h2, .cw-box h3 { margin: 0; font-size: 1.05rem; }
    .cw-item-row { display: flex; align-items: center; gap: 12px; }
    .cw-item-row img { width: 52px; height: 52px; object-fit: contain; background: #fff; border-radius: 8px; padding: 4px; }
    .cw-item-row div { flex: 1; display: flex; flex-direction: column; }
    .cw-item-row a { color: #0f172a; font-weight: 700; text-decoration: none; font-size: 0.9rem; }
    .cw-item-row small { color: #64748b; }
    .cw-sum-line { display: flex; justify-content: space-between; font-size: 0.9rem; }
    .cw-sum-line.total { font-size: 1.08rem; font-weight: 700; padding-top: 6px; border-top: 1px solid #cbd5e1; }
    .cw-track-code { margin: 0; font-size: 0.86rem; color: #334155; }
    .cw-timeline { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
    .cw-timeline li { display: flex; gap: 10px; align-items: flex-start; font-size: 0.86rem; }
    .cw-timeline .dot { width: 10px; height: 10px; border-radius: 50%; background: #0284c7; margin-top: 5px; flex-shrink: 0; }
    .cw-timeline p { margin: 2px 0; color: #475569; }
    .cw-timeline small { color: #64748b; }
    .cw-addr-txt { margin: 0; font-size: 0.88rem; color: #475569; line-height: 1.5; }
    .cw-btn-pri, .cw-btn-sec, .cw-btn-ok {
      padding: 9px 15px; border-radius: 9px; font-weight: 700; font-size: 0.86rem;
      text-decoration: none; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; border: none;
    }
    .cw-btn-pri { background: #0284c7; color: #fff; }
    .cw-btn-ok { background: #059669; color: #fff; }
    .cw-btn-sec { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
    .cw-btn-pri mat-icon, .cw-btn-sec mat-icon, .cw-btn-ok mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .cw-modal-bg {
      position: fixed; inset: 0; z-index: 1200; background: rgba(15,23,42,0.6);
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .cw-doc-modal {
      width: 100%; max-width: 520px; background: #fff; border-radius: 16px; padding: 24px; display: grid; gap: 16px;
    }
    .cw-doc-head { display: flex; justify-content: space-between; align-items: center; }
    .cw-doc-head h2 { margin: 0; font-size: 1.15rem; }
    .cw-doc-head button { border: none; background: #f1f5f9; width: 34px; height: 34px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
    .cw-doc-body p { margin: 6px 0; font-size: 0.9rem; color: #334155; }
    .cw-doc-body code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.8rem; }
    .cw-empty { background: #fff; padding: 36px; border-radius: 12px; text-align: center; color: #64748b; }
    .cw-real-orders-box {
      background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 14px; padding: 18px 20px; margin-bottom: 18px;
      display: grid; gap: 12px;
    }
    .cw-real-orders-box h2 { margin: 0; font-size: 1.05rem; color: #0c4a6e; display: flex; align-items: center; gap: 6px; }
    .cw-real-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; }
    .cw-real-card {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px;
      display: flex; justify-content: space-between; align-items: center; gap: 10px;
    }
    .cw-real-card div { display: flex; flex-direction: column; }
    .cw-real-card small { color: #64748b; }
    @media (max-width: 900px) {
      .cw-det-grid { grid-template-columns: 1fr; }
      .cw-progress-bar { grid-template-columns: repeat(2, 1fr); }
    }
  `]
})
export class StoreOrdersComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly pedidoService = inject(PedidoService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);

  readonly pedidosReais = signal<Pedido[]>([]);
  readonly pedidoRealIdSelecionado = computed(() => {
    const ped = this.pedidoAtual();
    if (!ped) return null;
    const match = this.pedidosReais().find(
      (r) => String(r.id) === ped.id || r.numeroPedido.toLowerCase() === ped.numero.toLowerCase()
    );
    return match ? match.id : null;
  });

  readonly statusInfo = STATUS_PEDIDO_INFO;
  readonly todosStatus: StatusPedido[] = [
    'AGUARDANDO_PAGAMENTO',
    'PAGAMENTO_APROVADO',
    'EM_PREPARACAO',
    'ENVIADO',
    'EM_TRANSPORTE',
    'SAIU_PARA_ENTREGA',
    'ENTREGUE',
    'CANCELADO',
    'PROBLEMA_ENTREGA'
  ];

  readonly etapasProgresso = [
    { etapa: 1, label: 'Aguardando' },
    { etapa: 2, label: 'Aprovado' },
    { etapa: 3, label: 'Preparação' },
    { etapa: 4, label: 'Enviado' },
    { etapa: 5, label: 'Transporte' },
    { etapa: 6, label: 'Saiu p/ entrega' },
    { etapa: 7, label: 'Entregue' }
  ];

  readonly pedidoId = signal<string | null>(null);
  readonly filtroStatus = signal<string>('');
  readonly modalDoc = signal<'comprovante' | 'nfe' | null>(null);
  buscaPedido = '';
  private sub?: Subscription;

  readonly pedidoAtual = computed(() => {
    const id = this.pedidoId();
    return id ? this.consumer.buscarPedido(id) ?? null : null;
  });

  readonly pedidosFiltrados = computed(() => {
    const q = this.buscaPedido.trim().toLowerCase();
    const st = this.filtroStatus();
    return this.consumer.pedidos().filter((p) => {
      if (st && p.status !== st) return false;
      if (q) {
        const alvo = `${p.numero} ${p.itens.map((i) => i.nome).join(' ')}`.toLowerCase();
        if (!alvo.includes(q)) return false;
      }
      return true;
    });
  });

  ngOnInit(): void {
    if (this.auth.autenticado()) {
      this.pedidoService.getMeusPedidos().pipe(catchError(() => of([] as Pedido[]))).subscribe((lista) => {
        this.pedidosReais.set(lista);
      });
    }
    this.sub = this.route.paramMap.subscribe((params) => {
      this.pedidoId.set(params.get('id'));
      this.modalDoc.set(null);
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  comprarNovamente(ped: PedidoCliente): void {
    for (const it of ped.itens) {
      this.cart.adicionar(
        {
          id: it.id,
          tipo: it.tipo,
          nome: it.nome,
          preco: it.precoUnitario,
          imagemUrl: it.imagemUrl
        },
        it.quantidade
      );
    }
    this.ui.mostrarToast('Itens adicionados ao carrinho!', 'sucesso');
    void this.router.navigate(['/loja/carrinho']);
  }

  async confirmarEntrega(ped: PedidoCliente): Promise<void> {
    const ok = await this.ui.confirmar({
      titulo: 'Confirmar recebimento',
      mensagem: `Confirma que recebeu o pedido ${ped.numero} em perfeitas condições?`,
      confirmarTexto: 'Sim, recebi'
    });
    if (ok) {
      this.consumer.atualizarStatusPedido(ped.id, 'ENTREGUE', 'Entrega confirmada pelo cliente.');
      this.ui.mostrarToast('Entrega confirmada! Agora você já pode avaliar seus produtos.', 'sucesso');
    }
  }

  retentarPagamento(ped: PedidoCliente): void {
    this.consumer.atualizarStatusPedido(ped.id, 'PAGAMENTO_APROVADO', 'Pagamento aprovado na nova tentativa.');
    this.ui.mostrarToast('Pagamento aprovado com sucesso!', 'sucesso');
  }

  imprimirDoc(): void {
    if (typeof window !== 'undefined') window.print();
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
