import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../../auth/auth.service';
import { CartService, ItemCarrinhoLoja } from '../../../services/cart.service';
import {
  ProdutoLoja,
  StoreConsumerService
} from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';

@Component({
  selector: 'app-store-cart',
  standalone: true,
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-amz-page">
      <app-store-header (navegarSecao)="onNav($event)" />

      <main class="cw-amz-container">
        @if (cart.podeImportarVisitante()) {
          <p><button type="button" class="cw-amz-btn-sec" (click)="cart.importarCarrinhoVisitante()">
            Trazer itens do carrinho de visitante
          </button></p>
        }
        @if (cart.itens().length === 0) {
          <section class="cw-amz-card cw-amz-empty">
            <mat-icon>shopping_cart</mat-icon>
            <h1>Seu carrinho da ColdWheels está vazio</h1>
            <p>Adicione miniaturas die-cast ou pistas oficiais para aproveitar frete grátis e parcelamento sem juros.</p>
            <div class="cw-empty-btns">
              <a routerLink="/loja/carros" class="cw-amz-btn-pri">Explorar Carros</a>
              <a routerLink="/loja/pistas" class="cw-amz-btn-sec">Explorar Pistas</a>
              <a routerLink="/loja/favoritos" class="cw-amz-btn-sec">Ver salvos para mais tarde</a>
            </div>
          </section>
        } @else {
          <div class="cw-amz-grid">
            <!-- COLUNA ESQUERDA: Card principal estilo Amazon -->
            <div class="cw-amz-left">
              <section class="cw-amz-card">
                <header class="cw-amz-head">
                  <h1>Carrinho de compras</h1>
                  <span class="cw-amz-price-col-label">Preço</span>
                </header>

                <div class="cw-amz-items">
                  @for (item of cart.itens(); track item.tipo + '-' + item.id) {
                    <article class="cw-amz-item">
                      <a
                        [routerLink]="['/loja/produto', item.tipo === 'CARRINHO' ? 'carro' : 'pista', item.id]"
                        class="cw-amz-thumb"
                      >
                        <img [src]="item.imagemUrl" [alt]="item.nome" />
                      </a>

                      <div class="cw-amz-details">
                        <a
                          [routerLink]="['/loja/produto', item.tipo === 'CARRINHO' ? 'carro' : 'pista', item.id]"
                          class="cw-amz-item-title"
                        >
                          {{ item.nome }}
                        </a>
                        <span class="cw-amz-stock">Em estoque</span>

                        <div class="cw-amz-specs">
                          <span><strong>Tipo:</strong> {{ item.tipo === 'CARRINHO' ? 'Miniatura Die-Cast' : 'Pista Oficial' }}</span>
                          @if (item.subtitulo) {
                            <span><strong>Detalhes:</strong> {{ item.subtitulo }}</span>
                          }
                        </div>

                        <div class="cw-amz-item-actions">
                          <!-- Seletor em pílula estilo Amazon [ 🗑️ 1 + ] -->
                          <div class="cw-amz-qty-pill">
                            <button
                              type="button"
                              (click)="diminuirOuRemover(item)"
                              [attr.aria-label]="item.quantidade === 1 ? 'Excluir item' : 'Diminuir quantidade'"
                            >
                              @if (item.quantidade === 1) {
                                <mat-icon>delete_outline</mat-icon>
                              } @else {
                                <span>−</span>
                              }
                            </button>
                            <strong>{{ item.quantidade }}</strong>
                            <button
                              type="button"
                              (click)="cart.alterarQuantidade(item.id, item.tipo, 1)"
                              aria-label="Aumentar quantidade"
                            >
                              <span>+</span>
                            </button>
                          </div>

                          <span class="cw-sep">|</span>
                          <button type="button" class="cw-amz-link" (click)="confirmarRemocao(item)">Excluir</button>
                          <span class="cw-sep">|</span>
                          <button type="button" class="cw-amz-link" (click)="salvarParaMaisTarde(item)">Salvar para mais tarde</button>
                          <span class="cw-sep">|</span>
                          <button type="button" class="cw-amz-link" (click)="compartilharItem(item)">Compartilhar</button>
                        </div>
                      </div>

                      <div class="cw-amz-price-col">
                        <span class="cw-amz-offer-tag">Ofertas 12/12</span>
                        <strong class="cw-amz-price">{{ formatar(item.preco * item.quantidade) }}</strong>
                        @if (item.precoOriginal) {
                          <span class="cw-amz-old">De: {{ formatar(item.precoOriginal * item.quantidade) }}</span>
                        }
                        <p class="cw-amz-pay-note">
                          à vista no Pix ou em até 6x de {{ formatar((item.preco * item.quantidade) / 6) }} sem juros
                        </p>
                      </div>
                    </article>
                  }
                </div>

                <footer class="cw-amz-subtotal-foot">
                  Subtotal ({{ cart.totalItens() }} {{ cart.totalItens() === 1 ? 'produto' : 'produtos' }}):
                  <strong>{{ formatar(cart.subtotal()) }}</strong>
                </footer>
              </section>
            </div>

            <!-- COLUNA DIREITA FIXA: Resumo da compra (estilo ML adaptado ColdWheels) -->
            <aside class="cw-amz-right">
              <section class="cw-amz-card cw-summary-card">
                <header class="cw-summary-head">
                  <h2>Resumo da compra</h2>
                </header>

                <div class="cw-summary-body">
                  <div class="cw-summary-row">
                    <span>Produtos ({{ cart.totalItens() }})</span>
                    <span class="cw-money">
                      R$&nbsp;{{ inteiro(precoOriginalTotal()) }}<sup>{{ centavos(precoOriginalTotal()) }}</sup>
                    </span>
                  </div>

                  @if (descontoProdutos() > 0) {
                    <div class="cw-summary-row">
                      <span>Desconto de produtos</span>
                      <span class="cw-money cw-money-green">
                        - R$&nbsp;{{ inteiro(descontoProdutos()) }}<sup>{{ centavos(descontoProdutos()) }}</sup>
                      </span>
                    </div>
                  }

                  @if (descontoCupom() > 0 && consumer.cupomAtivo(); as cupom) {
                    <div class="cw-summary-row">
                      <span>Cupom ({{ cupom.codigo }})</span>
                      <span class="cw-money cw-money-green">
                        - R$&nbsp;{{ inteiro(descontoCupom()) }}<sup>{{ centavos(descontoCupom()) }}</sup>
                      </span>
                    </div>
                  }

                  <div class="cw-summary-row">
                    <span>Envios</span>
                    <span class="cw-ship-values">
                      @if (freteOriginal() > valorFrete()) {
                        <span class="cw-strike">
                          R$&nbsp;{{ inteiro(freteOriginal()) }}<sup>{{ centavos(freteOriginal()) }}</sup>
                        </span>
                      }
                      @if (valorFrete() === 0) {
                        <span class="cw-money cw-money-green">Grátis</span>
                      } @else {
                        <span class="cw-money">
                          R$&nbsp;{{ inteiro(valorFrete()) }}<sup>{{ centavos(valorFrete()) }}</sup>
                        </span>
                      }
                    </span>
                  </div>

                  <div class="cw-coupon-trigger-wrap">
                    @if (consumer.cupomAtivo(); as cupom) {
                      <div class="cw-active-coupon-pill">
                        <button type="button" class="cw-coupon-link" (click)="abrirModalCupom()">
                          <svg class="cw-ticket-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/>
                            <path d="M9 5v14" stroke-dasharray="2.5 2.5"/>
                          </svg>
                          <span>Cupom <strong>{{ cupom.codigo }}</strong> aplicado</span>
                        </button>
                        <button type="button" class="cw-coupon-remove-x" (click)="removerCupom()" aria-label="Remover cupom">
                          ×
                        </button>
                      </div>
                    } @else {
                      <button type="button" class="cw-coupon-link" (click)="abrirModalCupom()">
                        <svg class="cw-ticket-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/>
                          <path d="M9 5v14" stroke-dasharray="2.5 2.5"/>
                        </svg>
                        <span>Inserir código do cupom</span>
                      </button>
                    }
                  </div>

                  <div class="cw-summary-total-block">
                    <div class="cw-summary-total-row">
                      <span class="cw-total-label">Total</span>
                      <div class="cw-total-values">
                        @if (economiaTotal() > 0) {
                          <span class="cw-strike cw-total-strike">
                            R$&nbsp;{{ inteiro(totalSemDescontos()) }}<sup>{{ centavos(totalSemDescontos()) }}</sup>
                          </span>
                        }
                        <strong class="cw-total-final">
                          R$&nbsp;{{ inteiro(total()) }}<sup>{{ centavos(total()) }}</sup>
                        </strong>
                      </div>
                    </div>

                    @if (economiaTotal() > 0) {
                      <div class="cw-savings-line">
                        Economize R$&nbsp;{{ inteiro(economiaTotal()) }}<sup>{{ centavos(economiaTotal()) }}</sup>
                      </div>
                    }
                  </div>

                  <a routerLink="/loja/checkout" class="cw-continue-btn">
                    Continuar ({{ cart.totalItens() }})
                  </a>
                </div>
              </section>

              <!-- Relacionado aos itens que você visualizou -->
              @if (relacionados().length > 0) {
                <section class="cw-amz-card cw-amz-related-box">
                  <h2>Relacionado aos itens que você visualizou</h2>
                  <div class="cw-amz-rel-list">
                    @for (rel of relacionados(); track rel.tipoSlug + '-' + rel.id) {
                      <article class="cw-amz-rel-item">
                        <a [routerLink]="['/loja/produto', rel.tipoSlug, rel.id]" class="cw-rel-thumb">
                          <img [src]="rel.imagemUrl" [alt]="rel.nome" loading="lazy" />
                        </a>
                        <div class="cw-rel-info">
                          <a [routerLink]="['/loja/produto', rel.tipoSlug, rel.id]" class="cw-rel-title">
                            {{ rel.nome }}
                          </a>
                          <span class="cw-rel-stars">★★★★★ <small>({{ rel.totalAvaliacoes }})</small></span>
                          <div class="cw-rel-price">
                            <span class="off">-{{ rel.descontoPercentual }}%</span>
                            <strong>{{ formatar(rel.preco) }}</strong>
                          </div>
                          <button type="button" class="cw-rel-add-btn" (click)="adicionarRelacionado(rel)">
                            Adicionar ao carrinho
                          </button>
                        </div>
                      </article>
                    }
                  </div>
                </section>
              }
            </aside>
          </div>
        }
      </main>

      <app-store-footer />

      <!-- MODAL DE CUPONS (estilo ML adaptado ColdWheels) -->
      @if (modalCupomAberto()) {
        <div class="cw-coupon-backdrop" (click)="fecharModalCupom()">
          <div class="cw-coupon-modal" role="dialog" aria-modal="true" aria-labelledby="cw-coupon-title" (click)="$event.stopPropagation()">
            <header class="cw-coupon-modal-head">
              <h2 id="cw-coupon-title">Cupons</h2>
              <button type="button" class="cw-coupon-close" (click)="fecharModalCupom()" aria-label="Fechar">
                ×
              </button>
            </header>

            <p class="cw-coupon-modal-desc">
              Você pode aplicar um cupom promocional da ColdWheels. O desconto será aplicado conforme suas condições ao concluir a compra.
            </p>

            <label class="cw-coupon-field-label" for="cw-coupon-input">Inserir código do cupom</label>
            <form class="cw-coupon-input-group" [class.has-error]="erroCupom()" (ngSubmit)="aplicarCupom()">
              <input
                id="cw-coupon-input"
                type="text"
                name="codigoCupom"
                [(ngModel)]="codigoCupom"
                (input)="erroCupom.set('')"
                placeholder="Insira seu código aqui"
                autocomplete="off"
              />
              <button type="submit" [disabled]="!codigoCupom.trim()">Inserir</button>
            </form>

            @if (erroCupom()) {
              <p class="cw-coupon-error">{{ erroCupom() }}</p>
            }

            <hr class="cw-coupon-divider" />

            @if (consumer.cupomAtivo(); as cupom) {
              <div class="cw-coupon-applied-card">
                <div class="cw-coupon-applied-info">
                  <div class="cw-coupon-applied-top">
                    <span class="cw-coupon-code-badge">{{ cupom.codigo }}</span>
                    <span class="cw-coupon-status-pill">Aplicado</span>
                  </div>
                  <strong>{{ cupom.descricao }}</strong>
                  @if (descontoCupom() > 0) {
                    <small>Desconto no seu carrinho: − {{ formatar(descontoCupom()) }}</small>
                  }
                </div>
                <button type="button" class="cw-coupon-applied-remove" (click)="removerCupom()">
                  Remover
                </button>
              </div>
            } @else {
              <div class="cw-coupon-empty">
                <svg class="cw-tumbleweed-svg" viewBox="0 0 140 82" fill="none" stroke="#1e293b" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <!-- Rastro de pulos -->
                  <path d="M16 58 Q30 44 40 70" stroke-dasharray="4 4"/>
                  <path d="M40 70 Q54 38 72 70" stroke-dasharray="4 4"/>
                  <!-- Chão -->
                  <line x1="30" y1="74" x2="108" y2="74" stroke-width="1.5"/>
                  <!-- Bolinha/tumbleweed -->
                  <circle cx="92" cy="40" r="22" stroke-dasharray="6 3"/>
                  <path d="M75 34 Q88 22 104 30 Q114 42 100 54 Q84 60 74 46 Z"/>
                  <path d="M80 28 C88 38, 96 28, 106 38"/>
                  <path d="M77 44 C87 36, 97 48, 108 42"/>
                  <path d="M88 20 C84 32, 96 42, 90 58"/>
                  <path d="M98 22 C94 34, 82 44, 96 56"/>
                  <!-- Tracinhos de movimento -->
                  <line x1="72" y1="16" x2="76" y2="21"/>
                  <line x1="84" y1="12" x2="86" y2="17"/>
                  <line x1="116" y1="24" x2="121" y2="21"/>
                </svg>
                <h3>Você não tem cupons disponíveis</h3>
                <p>Se você tiver um código do cupom, insira-o para aplicar.</p>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .cw-amz-page {
      min-height: 100vh;
      background: #eaeded;
      color: #0f172a;
      font-family: var(--cw-font-body, 'Archivo', system-ui, sans-serif);
    }

    .cw-amz-container {
      max-width: 1320px;
      margin: 0 auto;
      padding: 20px 18px 48px;
    }

    .cw-amz-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 320px;
      gap: 20px;
      align-items: start;
    }

    .cw-amz-left, .cw-amz-right {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .cw-amz-right {
      position: sticky;
      top: 86px;
    }

    .cw-amz-card {
      background: #ffffff;
      border-radius: 6px;
      padding: 20px 22px;
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
    }

    /* Cabeçalho do carrinho */
    .cw-amz-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-bottom: 10px;
      border-bottom: 1px solid #e2e8f0;
    }

    .cw-amz-head h1 {
      margin: 0;
      font-size: 1.65rem;
      font-weight: 500;
      color: #0f172a;
    }

    .cw-amz-price-col-label {
      font-size: 0.85rem;
      color: #64748b;
    }

    /* Itens do carrinho */
    .cw-amz-items {
      display: flex;
      flex-direction: column;
    }

    .cw-amz-item {
      display: grid;
      grid-template-columns: 164px minmax(0, 1fr) 190px;
      gap: 18px;
      padding: 20px 0;
      border-bottom: 1px solid #e2e8f0;
      align-items: start;
    }

    .cw-amz-thumb {
      width: 164px;
      height: 164px;
      background: #f8fafc;
      border-radius: 8px;
      padding: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
    }

    .cw-amz-thumb img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }

    .cw-amz-details {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .cw-amz-item-title {
      font-size: 1.12rem;
      font-weight: 600;
      color: #0f172a;
      text-decoration: none;
      line-height: 1.35;
    }

    .cw-amz-item-title:hover {
      color: #0284c7;
    }

    .cw-amz-stock {
      font-size: 0.8rem;
      font-weight: 600;
      color: #007600;
    }

    .cw-amz-specs {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: 0.82rem;
      color: #334155;
      margin-top: 2px;
    }

    /* Ações e seletor em pílula estilo Amazon */
    .cw-amz-item-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-top: 10px;
    }

    .cw-amz-qty-pill {
      display: inline-flex;
      align-items: center;
      gap: 14px;
      height: 34px;
      padding: 0 10px;
      border-radius: 999px;
      border: 2.5px solid #38bdf8;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
    }

    .cw-amz-qty-pill button {
      border: none;
      background: transparent;
      color: #0f172a;
      font-size: 1.05rem;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0 2px;
    }

    .cw-amz-qty-pill mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .cw-amz-qty-pill strong {
      font-size: 0.9rem;
      min-width: 16px;
      text-align: center;
    }

    .cw-sep {
      color: #cbd5e1;
      font-size: 0.85rem;
    }

    .cw-amz-link {
      border: none;
      background: transparent;
      padding: 0;
      color: #007185;
      font-size: 0.82rem;
      font-weight: 500;
      cursor: pointer;
    }

    .cw-amz-link:hover {
      text-decoration: underline;
      color: #0284c7;
    }

    /* Coluna de preço à direita do item */
    .cw-amz-price-col {
      text-align: right;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 3px;
    }

    .cw-amz-offer-tag {
      font-size: 0.78rem;
      font-weight: 800;
      color: #0284c7;
    }

    .cw-amz-price {
      font-size: 1.25rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cw-amz-old {
      font-size: 0.8rem;
      color: #64748b;
      text-decoration: line-through;
    }

    .cw-amz-pay-note {
      margin: 4px 0 0;
      font-size: 0.78rem;
      color: #475569;
      line-height: 1.4;
    }

    .cw-amz-subtotal-foot {
      text-align: right;
      padding-top: 14px;
      font-size: 1.12rem;
      color: #0f172a;
    }

    /* Resumo da compra (coluna direita) */
    .cw-summary-card {
      padding: 0;
      overflow: hidden;
    }

    .cw-summary-head {
      padding: 18px 22px 14px;
      border-bottom: 1px solid #e2e8f0;
    }

    .cw-summary-head h2 {
      margin: 0;
      font-size: 1.08rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cw-summary-body {
      padding: 18px 22px 22px;
      display: flex;
      flex-direction: column;
      gap: 11px;
    }

    .cw-summary-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      font-size: 0.92rem;
      color: #1e293b;
    }

    .cw-money {
      font-weight: 500;
      color: #0f172a;
      white-space: nowrap;
    }

    .cw-money sup,
    .cw-strike sup,
    .cw-total-final sup,
    .cw-savings-line sup {
      font-size: 0.65em;
      font-weight: 600;
      vertical-align: super;
      margin-left: 1px;
    }

    .cw-money-green {
      color: #00a650;
      font-weight: 600;
    }

    .cw-ship-values {
      display: inline-flex;
      align-items: baseline;
      gap: 6px;
      white-space: nowrap;
    }

    .cw-strike {
      font-size: 0.82rem;
      color: #64748b;
      text-decoration: line-through;
    }

    .cw-coupon-trigger-wrap {
      padding: 4px 0 6px;
    }

    .cw-coupon-link {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border: none;
      background: transparent;
      padding: 0;
      color: #0284c7;
      font-size: 0.92rem;
      font-weight: 600;
      cursor: pointer;
      transition: color 0.15s ease;
    }

    .cw-coupon-link:hover {
      color: #0369a1;
      text-decoration: underline;
    }

    .cw-ticket-icon {
      width: 20px;
      height: 20px;
      flex-shrink: 0;
    }

    .cw-active-coupon-pill {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      border-radius: 8px;
      background: #f0f9ff;
      border: 1px solid #bae6fd;
    }

    .cw-coupon-remove-x {
      border: none;
      background: transparent;
      color: #64748b;
      font-size: 1.2rem;
      line-height: 1;
      cursor: pointer;
      padding: 2px 4px;
    }

    .cw-coupon-remove-x:hover {
      color: #dc2626;
    }

    .cw-summary-total-block {
      margin-top: 4px;
      padding-top: 10px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .cw-summary-total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
    }

    .cw-total-label {
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cw-total-values {
      display: inline-flex;
      align-items: baseline;
      gap: 7px;
      white-space: nowrap;
    }

    .cw-total-strike {
      font-size: 0.85rem;
    }

    .cw-total-final {
      font-size: 1.25rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cw-savings-line {
      text-align: right;
      font-size: 0.88rem;
      font-weight: 600;
      color: #00a650;
    }

    .cw-continue-btn {
      margin-top: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 46px;
      border-radius: 8px;
      background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
      color: #ffffff;
      font-size: 0.98rem;
      font-weight: 700;
      text-decoration: none;
      box-shadow: 0 2px 8px rgba(2, 132, 199, 0.25);
      transition: filter 0.18s ease, transform 0.15s ease;
    }

    .cw-continue-btn:hover {
      filter: brightness(1.06);
    }

    /* Modal de Cupons */
    .cw-coupon-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1200;
      background: rgba(15, 23, 42, 0.55);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .cw-coupon-modal {
      width: 100%;
      max-width: 560px;
      max-height: 90vh;
      overflow-y: auto;
      background: #ffffff;
      border-radius: 10px;
      padding: 28px 32px 34px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
      color: #0f172a;
    }

    .cw-coupon-modal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 12px;
    }

    .cw-coupon-modal-head h2 {
      margin: 0;
      font-size: 1.45rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cw-coupon-close {
      border: none;
      background: transparent;
      color: #64748b;
      font-size: 1.65rem;
      line-height: 1;
      cursor: pointer;
      padding: 4px;
      border-radius: 6px;
    }

    .cw-coupon-close:hover {
      background: #f1f5f9;
      color: #0f172a;
    }

    .cw-coupon-modal-desc {
      margin: 0 0 20px;
      font-size: 0.94rem;
      line-height: 1.5;
      color: #334155;
    }

    .cw-coupon-field-label {
      display: block;
      font-size: 0.85rem;
      font-weight: 500;
      color: #1e293b;
      margin-bottom: 7px;
    }

    .cw-coupon-input-group {
      display: flex;
      align-items: center;
      gap: 8px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 5px 6px 5px 14px;
      background: #ffffff;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .cw-coupon-input-group:focus-within {
      border-color: #0284c7;
      box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.14);
    }

    .cw-coupon-input-group.has-error {
      border-color: #dc2626;
    }

    .cw-coupon-input-group input {
      flex: 1;
      border: none;
      outline: none;
      font-size: 0.95rem;
      color: #0f172a;
      background: transparent;
      min-width: 0;
    }

    .cw-coupon-input-group input::placeholder {
      color: #94a3b8;
    }

    .cw-coupon-input-group button {
      border: none;
      border-radius: 6px;
      padding: 9px 18px;
      background: #e0f2fe;
      color: #0284c7;
      font-size: 0.88rem;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }

    .cw-coupon-input-group button:not(:disabled):hover {
      background: #0284c7;
      color: #ffffff;
    }

    .cw-coupon-input-group button:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .cw-coupon-error {
      margin: 8px 0 0;
      font-size: 0.84rem;
      color: #dc2626;
      font-weight: 500;
    }

    .cw-coupon-divider {
      border: none;
      border-top: 1px solid #e2e8f0;
      margin: 22px 0;
    }

    .cw-coupon-applied-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 16px 18px;
      border-radius: 10px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
    }

    .cw-coupon-applied-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .cw-coupon-applied-top {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .cw-coupon-code-badge {
      font-size: 0.82rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #0369a1;
      background: #e0f2fe;
      padding: 2px 8px;
      border-radius: 6px;
    }

    .cw-coupon-status-pill {
      font-size: 0.76rem;
      font-weight: 700;
      color: #15803d;
      background: #dcfce7;
      padding: 2px 8px;
      border-radius: 999px;
    }

    .cw-coupon-applied-info strong {
      font-size: 0.94rem;
      color: #0f172a;
    }

    .cw-coupon-applied-info small {
      font-size: 0.84rem;
      color: #15803d;
      font-weight: 600;
    }

    .cw-coupon-applied-remove {
      border: 1px solid #fecaca;
      background: #ffffff;
      color: #dc2626;
      border-radius: 6px;
      padding: 7px 12px;
      font-size: 0.82rem;
      font-weight: 700;
      cursor: pointer;
      flex-shrink: 0;
    }

    .cw-coupon-applied-remove:hover {
      background: #fef2f2;
    }

    .cw-coupon-empty {
      padding: 28px 16px 18px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .cw-tumbleweed-svg {
      width: 140px;
      height: 82px;
      margin-bottom: 6px;
    }

    .cw-coupon-empty h3 {
      margin: 0;
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cw-coupon-empty p {
      margin: 0;
      font-size: 0.9rem;
      color: #475569;
      max-width: 280px;
      line-height: 1.45;
    }

    /* Relacionados na coluna direita */
    .cw-amz-related-box h2 {
      margin: 0 0 14px;
      font-size: 1rem;
      font-weight: 700;
      color: #0f172a;
    }

    .cw-amz-rel-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .cw-amz-rel-item {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }

    .cw-rel-thumb {
      width: 72px;
      height: 72px;
      background: #f8fafc;
      border-radius: 6px;
      padding: 6px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .cw-rel-thumb img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }

    .cw-rel-info {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }

    .cw-rel-title {
      font-size: 0.84rem;
      font-weight: 600;
      color: #007185;
      text-decoration: none;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .cw-rel-title:hover { text-decoration: underline; }
    .cw-rel-stars { font-size: 0.78rem; color: #0284c7; }
    .cw-rel-stars small { color: #64748b; }
    .cw-rel-price { display: flex; align-items: baseline; gap: 6px; font-size: 0.9rem; }
    .cw-rel-price .off { color: #cc0c39; font-weight: 700; font-size: 0.8rem; }

    .cw-rel-add-btn {
      margin-top: 4px;
      align-self: flex-start;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid #cbd5e1;
      background: #f0f9ff;
      color: #0369a1;
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
    }

    .cw-rel-add-btn:hover { background: #e0f2fe; }

    /* Carrinho vazio */
    .cw-amz-empty {
      padding: 56px 24px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    .cw-amz-empty mat-icon { font-size: 56px; width: 56px; height: 56px; color: #0284c7; }
    .cw-amz-empty h1 { margin: 0; font-size: 1.5rem; }
    .cw-amz-empty p { margin: 0; color: #64748b; max-width: 480px; }
    .cw-empty-btns { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 8px; }
    .cw-amz-btn-pri, .cw-amz-btn-sec {
      padding: 10px 20px; border-radius: 999px; font-weight: 700; text-decoration: none; font-size: 0.9rem;
    }
    .cw-amz-btn-pri { background: #0284c7; color: #fff; }
    .cw-amz-btn-sec { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }

    @media (max-width: 980px) {
      .cw-amz-grid { grid-template-columns: 1fr; }
      .cw-amz-right { position: static; }
      .cw-amz-item { grid-template-columns: 110px 1fr; }
      .cw-amz-price-col { grid-column: 1 / -1; align-items: flex-start; text-align: left; }
      .cw-amz-price-col-label { display: none; }
    }
  `]
})
export class StoreCartComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);
  private readonly router = inject(Router);

  readonly modalCupomAberto = signal(false);
  readonly erroCupom = signal('');
  codigoCupom = '';
  readonly freteAtivo = computed(() => this.consumer.freteSelecionado());

  readonly relacionados = computed<ProdutoLoja[]>(() => {
    const noCarrinho = new Set(this.cart.itens().map((i) => `${i.tipo}-${i.id}`));
    return this.consumer
      .produtos()
      .filter((p) => !noCarrinho.has(`${p.tipo}-${p.id}`))
      .slice(0, 3);
  });

  readonly precoOriginalTotal = computed(() =>
    Number(
      this.cart
        .itens()
        .reduce((acc, item) => acc + (item.precoOriginal ?? item.preco) * item.quantidade, 0)
        .toFixed(2)
    )
  );

  readonly descontoProdutos = computed(() =>
    Math.max(0, Number((this.precoOriginalTotal() - this.cart.subtotal()).toFixed(2)))
  );

  readonly descontoCupom = computed(() => {
    const cupom = this.consumer.cupomAtivo();
    if (!cupom?.percentual) return 0;
    return Number(((this.cart.subtotal() * cupom.percentual) / 100).toFixed(2));
  });

  readonly freteOriginal = computed(() => (this.cart.itens().length > 0 ? 21.8 : 0));

  readonly valorFrete = computed(() => {
    if (this.cart.itens().length === 0) return 0;
    if (this.consumer.cupomAtivo()?.freteGratis) return 0;
    if (this.freteAtivo()) return this.freteAtivo()!.valor;
    return this.cart.subtotal() >= 249 ? 0 : 5.99;
  });

  readonly totalSemDescontos = computed(() =>
    Number((this.precoOriginalTotal() + this.freteOriginal()).toFixed(2))
  );

  readonly total = computed(() =>
    Math.max(0, Number((this.cart.subtotal() - this.descontoCupom() + this.valorFrete()).toFixed(2)))
  );

  readonly economiaTotal = computed(() =>
    Math.max(0, Number((this.totalSemDescontos() - this.total()).toFixed(2)))
  );

  ngOnInit(): void {
    this.consumer.carregarCatalogo().subscribe();
  }

  diminuirOuRemover(item: ItemCarrinhoLoja): void {
    if (item.quantidade === 1) {
      void this.confirmarRemocao(item);
      return;
    }
    this.cart.alterarQuantidade(item.id, item.tipo, -1);
  }

  salvarParaMaisTarde(item: ItemCarrinhoLoja): void {
    const slug = item.tipo === 'CARRINHO' ? 'carro' : 'pista';
    if (!this.consumer.isFavorito(slug, item.id)) {
      this.consumer.toggleFavorito(slug, item.id);
    }
    this.cart.remover(item.id, item.tipo);
    this.ui.mostrarToast(`"${item.nome}" salvo nos favoritos para mais tarde!`, 'info');
  }

  compartilharItem(item: ItemCarrinhoLoja): void {
    const slug = item.tipo === 'CARRINHO' ? 'carro' : 'pista';
    if (typeof window !== 'undefined' && navigator.clipboard) {
      const url = `${window.location.origin}/loja/produto/${slug}/${item.id}`;
      navigator.clipboard.writeText(url).then(
        () => this.ui.mostrarToast('Link do produto copiado!', 'sucesso'),
        () => this.ui.mostrarToast('Não foi possível copiar o link.', 'erro')
      );
    }
  }

  adicionarRelacionado(prod: ProdutoLoja): void {
    this.auth.exigirLogin('Entre na sua conta ColdWheels para adicionar produtos ao carrinho.', () => {
      this.cart.adicionar({
        id: prod.id,
        tipo: prod.tipo,
        nome: prod.nome,
        preco: prod.preco,
        precoOriginal: prod.precoOriginal,
        imagemUrl: prod.imagemUrl,
        subtitulo: prod.subtitulo
      });
      this.ui.mostrarToast(`"${prod.nome}" adicionado ao carrinho!`, 'sucesso');
    });
  }

  async confirmarRemocao(item: ItemCarrinhoLoja): Promise<void> {
    const ok = await this.ui.confirmar({
      titulo: 'Excluir item do carrinho',
      mensagem: `Deseja remover "${item.nome}" do seu carrinho?`,
      confirmarTexto: 'Excluir',
      perigoso: true
    });
    if (ok) {
      this.cart.remover(item.id, item.tipo);
      this.ui.mostrarToast('Item removido do carrinho.', 'info');
    }
  }

  abrirModalCupom(): void {
    this.erroCupom.set('');
    this.codigoCupom = '';
    this.modalCupomAberto.set(true);
  }

  fecharModalCupom(): void {
    this.modalCupomAberto.set(false);
    this.erroCupom.set('');
  }

  aplicarCupom(): void {
    const codigo = this.codigoCupom.trim();
    if (!codigo) return;
    const res = this.consumer.aplicarCupom(codigo);
    if (!res.ok) {
      this.erroCupom.set(res.mensagem);
      return;
    }
    this.erroCupom.set('');
    this.codigoCupom = '';
    this.ui.mostrarToast(res.mensagem, 'sucesso');
  }

  removerCupom(): void {
    this.consumer.removerCupom();
    this.ui.mostrarToast('Cupom removido do pedido.', 'info');
  }

  inteiro(v: number): string {
    const [intPart] = Math.abs(v).toFixed(2).split('.');
    return Number(intPart).toLocaleString('pt-BR');
  }

  centavos(v: number): string {
    const [, decPart] = Math.abs(v).toFixed(2).split('.');
    return decPart;
  }

  formatar(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
