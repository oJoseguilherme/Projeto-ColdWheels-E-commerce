import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ProdutoLoja, StoreConsumerService } from '../../../../services/store-consumer.service';
import { StoreUiService } from '../../../../services/store-ui.service';

@Component({
  selector: 'app-store-product-card',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <article class="cw-rcard" (click)="abrirDetalhe()">
      <div class="cw-rcard-media">
        @if (produto.emOferta) {
          <span class="cw-rcard-badge">{{ produto.descontoPercentual }}% OFF</span>
        } @else if (produto.lancamento) {
          <span class="cw-rcard-badge new">NOVO</span>
        }
        <button
          type="button"
          class="cw-rcard-fav"
          [class.active]="consumer.isFavorito(produto.tipoSlug, produto.id)"
          (click)="onFavorito($event)"
          [attr.aria-label]="consumer.isFavorito(produto.tipoSlug, produto.id) ? 'Remover dos favoritos' : 'Salvar nos favoritos'"
        >
          <mat-icon>{{ consumer.isFavorito(produto.tipoSlug, produto.id) ? 'favorite' : 'favorite_border' }}</mat-icon>
        </button>
        <img [src]="produto.imagemUrl" [alt]="produto.nome" loading="lazy" />
        @if (adicionadoVisivel()) {
          <div class="cw-added-card-overlay" role="status">
            <span>Adicionado ao carrinho</span>
          </div>
        }
      </div>

      <div class="cw-rcard-body">
        <span class="cw-rcard-cat">{{ produto.categoriaNome }}</span>
        <h3 class="cw-rcard-title" [title]="produto.nome">{{ produto.nome }}</h3>

        <div class="cw-rcard-rating">
          <span class="stars">★ {{ produto.avaliacao.toFixed(1) }}</span>
          <span class="count">({{ produto.totalAvaliacoes }})</span>
        </div>

        <div class="cw-rcard-price">
          <span class="old">{{ formatar(produto.precoOriginal) }}</span>
          <div class="row">
            <strong>{{ formatar(produto.preco) }}</strong>
            <span class="off">{{ produto.descontoPercentual }}% OFF</span>
          </div>
          <span class="inst">em 6x {{ formatar(produto.preco / 6) }} sem juros</span>
        </div>

        <div class="cw-rcard-ship">
          @if (produto.estoque > 0) {
            <mat-icon>local_shipping</mat-icon>
            <span>Frete grátis</span>
          } @else {
            <span class="esgotado">Indisponível</span>
          }
        </div>

        <button
          type="button"
          class="cw-rcard-cta"
          [disabled]="produto.estoque <= 0"
          (click)="onAdicionar($event)"
        >
          <mat-icon>add_shopping_cart</mat-icon>
          <span>{{ produto.estoque > 0 ? 'Adicionar ao carrinho' : 'Indisponível' }}</span>
        </button>
      </div>
    </article>
  `,
  styles: [`
    .cw-rcard {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      cursor: pointer;
      transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
    }
    .cw-rcard:hover {
      transform: translateY(-4px);
      border-color: #7dd3fc;
      box-shadow: 0 14px 30px rgba(15, 23, 42, 0.1);
    }
    .cw-rcard-media {
      position: relative;
      height: 195px;
      background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .cw-rcard-media img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      transition: transform 0.25s ease;
    }
    .cw-rcard:hover .cw-rcard-media img { transform: scale(1.05); }
    .cw-rcard-badge {
      position: absolute;
      top: 10px;
      left: 10px;
      background: #0284c7;
      color: #fff;
      font-size: 0.7rem;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 6px;
    }
    .cw-rcard-badge.new { background: #0f766e; }
    .cw-rcard-fav {
      position: absolute;
      top: 8px;
      right: 8px;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid #e2e8f0;
      background: rgba(255,255,255,0.92);
      color: #64748b;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .cw-rcard-fav.active { color: #e11d48; border-color: #fecdd3; }
    .cw-rcard-fav mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .cw-rcard-body {
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }
    .cw-rcard-cat {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #0284c7;
      letter-spacing: 0.03em;
    }
    .cw-rcard-title {
      margin: 0;
      font-size: 0.94rem;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.3;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
      min-height: 2.45em;
    }
    .cw-rcard-rating {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 0.78rem;
    }
    .cw-rcard-rating .stars { color: #0284c7; font-weight: 700; }
    .cw-rcard-rating .count { color: #64748b; }
    .cw-rcard-price { display: flex; flex-direction: column; gap: 2px; margin-top: 2px; }
    .cw-rcard-price .old { font-size: 0.78rem; color: #94a3b8; text-decoration: line-through; }
    .cw-rcard-price .row { display: flex; align-items: baseline; gap: 6px; }
    .cw-rcard-price strong { font-size: 1.22rem; color: #0f172a; }
    .cw-rcard-price .off { font-size: 0.76rem; font-weight: 700; color: #00a650; }
    .cw-rcard-price .inst { font-size: 0.78rem; color: #00a650; font-weight: 500; }
    .cw-rcard-ship {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 0.78rem;
      font-weight: 700;
      color: #00a650;
      margin-top: 2px;
    }
    .cw-rcard-ship mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-rcard-ship .esgotado { color: #dc2626; }
    .cw-rcard-cta {
      margin-top: auto;
      padding: 9px 12px;
      border-radius: 9px;
      border: none;
      background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%);
      color: #fff;
      font-size: 0.84rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
    }
    .cw-rcard-cta:disabled { opacity: 0.5; cursor: not-allowed; background: #94a3b8; }
    .cw-rcard-cta mat-icon { font-size: 17px; width: 17px; height: 17px; }
    .cw-added-card-overlay {
      position: absolute; inset: 0; z-index: 8; display: flex; align-items: center;
      justify-content: center; padding: 14px; pointer-events: none; animation: cwAddedPop 0.22s ease;
    }
    .cw-added-card-overlay span {
      width: 92%; padding: 14px 12px; border-radius: 14px;
      background: rgba(255, 255, 255, 0.92); backdrop-filter: blur(4px);
      border: 1px solid rgba(15, 23, 42, 0.14); box-shadow: 0 10px 26px rgba(15, 23, 42, 0.16);
      color: #0f172a; font-size: 0.96rem; font-weight: 600; text-align: center; line-height: 1.3;
    }
    @keyframes cwAddedPop {
      from { opacity: 0; transform: scale(0.92); }
      to { opacity: 1; transform: scale(1); }
    }
  `]
})
export class StoreProductCardComponent {
  private readonly router = inject(Router);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);

  @Input({ required: true }) produto!: ProdutoLoja;
  @Output() adicionar = new EventEmitter<ProdutoLoja>();

  readonly adicionadoVisivel = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  abrirDetalhe(): void {
    void this.router.navigate(['/loja/produto', this.produto.tipoSlug, this.produto.id]);
  }

  onFavorito(e: Event): void {
    e.stopPropagation();
    const salvo = this.consumer.toggleFavorito(this.produto.tipoSlug, this.produto.id);
    this.ui.mostrarToast(
      salvo ? `"${this.produto.nome}" salvo nos favoritos!` : 'Removido dos favoritos.',
      'info'
    );
  }

  onAdicionar(e: Event): void {
    e.stopPropagation();
    this.adicionar.emit(this.produto);
    this.adicionadoVisivel.set(true);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.adicionadoVisivel.set(false), 1800);
  }

  formatar(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
}
