import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Subscription } from 'rxjs';

import { AuthService } from '../../../auth/auth.service';
import { CartService } from '../../../services/cart.service';
import { NOMES_PAGAMENTO, Pedido, PedidoService, ROTULOS_STATUS_PEDIDO } from '../../../services/pedido.service';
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

            <!-- Pista de corrida de progresso dos estados -->
            @if (ped.status !== 'CANCELADO' && ped.status !== 'PROBLEMA_ENTREGA') {
              <div class="cw-racetrack-wrap" role="region" aria-label="Progresso da entrega na pista">
                <div class="cw-racetrack">
                  <!-- Zebras superior e inferior -->
                  <div class="cw-curb cw-curb-top" aria-hidden="true"></div>
                  <div class="cw-curb cw-curb-bottom" aria-hidden="true"></div>

                  <!-- Linha de START antes de Aguardando -->
                  <div class="cw-gate cw-gate-start" aria-hidden="true">
                    <span class="cw-gate-tag">START</span>
                    <span class="cw-checkered-line"></span>
                  </div>

                  <!-- Linha de FINISH no Entregue -->
                  <div class="cw-gate cw-gate-finish" aria-hidden="true">
                    <span class="cw-gate-tag">FINISH</span>
                    <span class="cw-checkered-line"></span>
                  </div>

                  <!-- Faixa central tracejada do asfalto -->
                  <div class="cw-road-dashes" aria-hidden="true"></div>

                  <!-- Rastro de progresso azul-gelo -->
                  <div
                    class="cw-road-progress"
                    [style.width.%]="posicaoCarrinho(ped.status)"
                    aria-hidden="true"
                  ></div>

                  <!-- Carrinho ColdWheels correndo no meio dos estados -->
                  <div
                    class="cw-race-car"
                    [style.left.%]="posicaoCarrinho(ped.status)"
                    [title]="'Status atual: ' + statusInfo[ped.status].label"
                  >
                    <svg viewBox="0 0 88 38" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                      <!-- Rastro de vento / nitro -->
                      <path d="M2 18 H12" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
                      <path d="M5 23 H14" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
                      <!-- Sombra sob o carro -->
                      <ellipse cx="48" cy="33" rx="31" ry="3.5" fill="rgba(0,0,0,0.45)"/>
                      <!-- Carroceria esportiva ColdWheels -->
                      <path d="M16 25 L19 16 L31 14 L42 7 L61 7 L73 14 L82 17 C84 18 85 20 85 23 L83 27 L16 27 Z" fill="#0ea5e9" stroke="#e0f2fe" stroke-width="1.4"/>
                      <!-- Faixa de corrida branca -->
                      <path d="M20 20 H82" stroke="#ffffff" stroke-width="2" opacity="0.9"/>
                      <!-- Vidros escuros -->
                      <path d="M35 14 L43 9 H58 L67 14 Z" fill="#0f172a"/>
                      <!-- Aerofólio traseiro -->
                      <path d="M14 14 L21 15 L19 19 L14 17 Z" fill="#0284c7" stroke="#bae6fd" stroke-width="1"/>
                      <!-- Farol dianteiro brilhante -->
                      <ellipse cx="83" cy="20" rx="2.5" ry="2" fill="#fef08a"/>
                      <!-- Rodas -->
                      <circle cx="30" cy="27" r="6.5" fill="#0f172a" stroke="#cbd5e1" stroke-width="2"/>
                      <circle cx="30" cy="27" r="2.2" fill="#38bdf8"/>
                      <circle cx="69" cy="27" r="6.5" fill="#0f172a" stroke="#cbd5e1" stroke-width="2"/>
                      <circle cx="69" cy="27" r="2.2" fill="#38bdf8"/>
                    </svg>
                  </div>
                </div>

                <!-- Checkpoints numerados abaixo da pista -->
                <ol class="cw-progress-bar">
                  @for (st of etapasProgresso; track st.etapa) {
                    <li
                      [class.done]="statusInfo[ped.status].etapa >= st.etapa"
                      [class.current]="statusInfo[ped.status].etapa === st.etapa"
                    >
                      <span>{{ st.etapa }}</span>
                      <small>{{ st.label }}</small>
                    </li>
                  }
                </ol>
              </div>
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
                  <app-store-tracking-map [pedidoId]="realId" [mostrarCodigo]="true" />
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
              <h2><mat-icon>location_on</mat-icon> Meus pedidos ({{ pedidosReais().length }})</h2>
              <div class="cw-real-list">
                @for (pr of pedidosReais(); track pr.id) {
                  <article class="cw-real-row">
                    <div class="cw-real-left">
                      <div class="cw-real-thumb">
                        <img [src]="imagemPedido(pr)" [alt]="resumoItensPedido(pr) || pr.numeroPedido" />
                        @if ((pr.itens?.length ?? 0) > 1) {
                          <span class="cw-real-thumb-more">+{{ pr.itens!.length - 1 }}</span>
                        }
                      </div>
                      <div class="cw-real-info">
                        <strong>{{ pr.numeroPedido }}</strong>
                        @if (resumoItensPedido(pr); as resumo) {
                          <span class="cw-real-items-summary">{{ resumo }}</span>
                        }
                        <small>
                          {{ statusPedidoApi[pr.status] }} · {{ pr.itensTotais }} item(ns) · {{ formatar(pr.quantiaTotal) }}
                          @if (pr.pagamento) { · {{ nomesPagamento[pr.pagamento] }}{{ pr.pixReal ? '' : ' · demonstração' }} }
                        </small>
                      </div>
                    </div>
                    <div class="cw-real-actions">
                      @if (pr.pixReal && pr.status === 'PENDENTE') {
                        <a routerLink="/loja/checkout" [queryParams]="{ pix: pr.id }" class="cw-btn-pri">
                          <mat-icon>pix</mat-icon> Pagar com Pix
                        </a>
                      }
                      @if (pr.status === 'ENVIADO') {
                        <a [routerLink]="['/rastrear', pr.id]" class="cw-btn-pri">
                          <mat-icon>map</mat-icon> Rastrear entrega
                        </a>
                      }
                    </div>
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
    /* Pista de corrida do progresso do pedido */
    .cw-racetrack-wrap {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 6px 0 4px;
    }
    .cw-racetrack {
      position: relative;
      height: 76px;
      border-radius: 14px;
      background: linear-gradient(180deg, #1e293b 0%, #0f172a 50%, #1e293b 100%);
      border: 1px solid #334155;
      overflow: hidden;
      box-shadow: inset 0 4px 12px rgba(0, 0, 0, 0.45), 0 6px 18px -8px rgba(15, 23, 42, 0.35);
    }
    .cw-curb {
      position: absolute;
      left: 0;
      right: 0;
      height: 6px;
      background: repeating-linear-gradient(
        90deg,
        #0284c7 0px,
        #0284c7 14px,
        #f8fafc 14px,
        #f8fafc 28px
      );
      opacity: 0.92;
      z-index: 2;
    }
    .cw-curb-top { top: 0; }
    .cw-curb-bottom { bottom: 0; }
    .cw-road-dashes {
      position: absolute;
      left: 48px;
      right: 48px;
      top: 50%;
      height: 3px;
      transform: translateY(-50%);
      background: repeating-linear-gradient(
        90deg,
        rgba(226, 232, 240, 0.55) 0px,
        rgba(226, 232, 240, 0.55) 16px,
        transparent 16px,
        transparent 32px
      );
      z-index: 1;
    }
    .cw-road-progress {
      position: absolute;
      left: 0;
      top: 50%;
      height: 5px;
      transform: translateY(-50%);
      background: linear-gradient(90deg, #38bdf8 0%, #0ea5e9 75%, #7dd3fc 100%);
      box-shadow: 0 0 14px rgba(56, 189, 248, 0.75);
      border-radius: 0 999px 999px 0;
      transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);
      z-index: 2;
    }
    .cw-gate {
      position: absolute;
      top: 6px;
      bottom: 6px;
      display: flex;
      align-items: center;
      gap: 4px;
      z-index: 3;
    }
    .cw-gate-start { left: 10px; }
    .cw-gate-finish { right: 10px; flex-direction: row-reverse; }
    .cw-checkered-line {
      width: 12px;
      height: 100%;
      background-image: conic-gradient(#0f172a 90deg, #ffffff 90deg 180deg, #0f172a 180deg 270deg, #ffffff 270deg);
      background-size: 8px 8px;
      border-radius: 2px;
      box-shadow: 0 0 6px rgba(0, 0, 0, 0.4);
    }
    .cw-gate-tag {
      font-size: 0.62rem;
      font-weight: 900;
      letter-spacing: 0.1em;
      padding: 2px 5px;
      border-radius: 4px;
      color: #ffffff;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.45);
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      line-height: 1;
    }
    .cw-gate-start .cw-gate-tag { border-color: #38bdf8; color: #7dd3fc; }
    .cw-gate-finish .cw-gate-tag { border-color: #34d399; color: #6ee7b7; }
    .cw-race-car {
      position: absolute;
      top: 50%;
      transform: translate(-50%, -52%);
      width: 72px;
      height: 32px;
      z-index: 4;
      transition: left 0.65s cubic-bezier(0.22, 1, 0.36, 1);
      filter: drop-shadow(0 4px 8px rgba(14, 165, 233, 0.45));
      animation: cwCarIdle 1.4s ease-in-out infinite;
    }
    .cw-race-car svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    @keyframes cwCarIdle {
      0%, 100% { transform: translate(-50%, -52%); }
      50% { transform: translate(-50%, -56%); }
    }
    .cw-progress-bar {
      list-style: none; padding: 0 22px; margin: 0;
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
    .cw-progress-bar li.current span {
      box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.32);
    }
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
    .cw-real-list { display: flex; flex-direction: column; gap: 10px; }
    .cw-real-row {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px 16px;
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
    }
    .cw-real-left { display: flex; align-items: center; gap: 14px; min-width: 0; flex: 1; }
    .cw-real-thumb {
      position: relative; width: 64px; height: 64px; flex-shrink: 0;
      border-radius: 10px; border: 1px solid #e2e8f0; background: #f8fafc;
      display: flex; align-items: center; justify-content: center; overflow: hidden;
    }
    .cw-real-thumb img { width: 100%; height: 100%; object-fit: contain; padding: 4px; }
    .cw-real-thumb-more {
      position: absolute; bottom: 2px; right: 2px;
      background: rgba(15, 23, 42, 0.82); color: #fff;
      font-size: 0.68rem; font-weight: 700; padding: 1px 5px; border-radius: 999px;
    }
    .cw-real-info { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
    .cw-real-info strong { font-size: 0.95rem; color: #0f172a; }
    .cw-real-items-summary {
      font-size: 0.85rem; color: #334155; font-weight: 500;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .cw-real-info small { color: #64748b; font-size: 0.82rem; }
    .cw-real-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .cw-real-actions .cw-btn-pri { white-space: nowrap; }
    @media (max-width: 900px) {
      .cw-det-grid { grid-template-columns: 1fr; }
      .cw-progress-bar { grid-template-columns: repeat(2, 1fr); }
      .cw-real-row { flex-direction: column; align-items: stretch; }
      .cw-real-actions { justify-content: flex-end; }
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

  readonly nomesPagamento = NOMES_PAGAMENTO;
  readonly statusPedidoApi = ROTULOS_STATUS_PEDIDO;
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
    this.consumer.carregarCatalogo().subscribe();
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

  imagemPedido(pr: Pedido): string {
    const primeiro = pr.itens?.[0];
    if (primeiro) {
      const prod = this.consumer
        .produtos()
        .find((p) => p.tipo === primeiro.tipoProduto && p.id === primeiro.idProduto);
      if (prod?.imagemUrl) {
        return prod.imagemUrl;
      }
      if (primeiro.tipoProduto === 'PISTA') {
        return '/assets/showcase/pista-loop.png';
      }
    }
    return '/assets/showcase/carro-porsche.png';
  }

  resumoItensPedido(pr: Pedido): string {
    const itens = pr.itens;
    if (!itens?.length) return '';
    const primeiro = itens[0];
    const prod = this.consumer
      .produtos()
      .find((p) => p.tipo === primeiro.tipoProduto && p.id === primeiro.idProduto);
    const nome = primeiro.nomeProduto || prod?.nome || 'Produto ColdWheels';
    return itens.length > 1 ? `${nome} (+${itens.length - 1} outro${itens.length > 2 ? 's' : ''})` : nome;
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

  posicaoCarrinho(status: StatusPedido): number {
    const etapa = this.statusInfo[status]?.etapa ?? 1;
    // Posiciona o carrinho entre o estado atual e o próximo (no meio dos estados),
    // cruzando a linha FINISH ao atingir a etapa 7 (Entregue).
    const mapa: Record<number, number> = {
      1: 15,
      2: 28,
      3: 41,
      4: 54,
      5: 67,
      6: 80,
      7: 91
    };
    return mapa[etapa] ?? 15;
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
