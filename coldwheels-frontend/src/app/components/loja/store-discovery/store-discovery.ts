import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Subscription, combineLatest } from 'rxjs';

import { AuthService } from '../../../auth/auth.service';
import { CartService } from '../../../services/cart.service';
import { ProdutoLoja, StoreConsumerService } from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';
import { StoreProductCardComponent } from '../shared/store-product-card/store-product-card';

type ModoDescoberta =
  | 'catalogo'
  | 'categoria'
  | 'subcategoria'
  | 'busca'
  | 'ofertas'
  | 'lancamentos'
  | 'mais-vendidos'
  | 'colecoes'
  | 'favoritos'
  | 'recentes';

@Component({
  selector: 'app-store-discovery',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    MatIconModule,
    StoreHeaderComponent,
    StoreFooterComponent,
    StoreProductCardComponent
  ],
  template: `
    <div class="cw-disc-page">
      <app-store-header
        [termoBusca]="termoBusca()"
        (termoBuscaChange)="onBuscaHeader($event)"
        (abrirCarrinho)="irCarrinho()"
        (navegarSecao)="onNav($event)"
      />

      <main class="cw-disc-container">
        <!-- Buscas relacionadas (estilo ML) -->
        @if (modo() === 'busca') {
          <div class="cw-related-searches">
            <strong>Buscas relacionadas:</strong>
            @for (term of buscasRelacionadas(); track term; let last = $last) {
              <a [routerLink]="['/loja/busca']" [queryParams]="{ q: term }">{{ term }}</a>
              @if (!last) { <span class="cw-dot">-</span> }
            }
          </div>
        }

        <div class="cw-disc-layout">
          <!-- Sidebar esquerda limpa estilo ML -->
          <aside class="cw-filters-ml" aria-label="Filtros de produtos">
            <nav class="cw-crumb" aria-label="Breadcrumb">
              <a routerLink="/">Início</a>
              <mat-icon>chevron_right</mat-icon>
              @if (modo() === 'categoria' || modo() === 'subcategoria') {
                <a routerLink="/loja/categorias">Categorias</a>
                <mat-icon>chevron_right</mat-icon>
              }
              @if (modo() === 'subcategoria' && categoriaSlug()) {
                <a [routerLink]="['/loja/categoria', categoriaSlug()]">{{ nomeCategoriaAtual() }}</a>
                <mat-icon>chevron_right</mat-icon>
              }
              <span>{{ modo() === 'busca' ? 'Busca' : tituloPagina() }}</span>
            </nav>

            <div class="cw-sidebar-title">
              <h1>{{ modo() === 'busca' ? (termoBusca() || 'Todos os produtos') : tituloPagina() }}</h1>
              <span class="cw-sidebar-count">{{ filtrados().length }} {{ filtrados().length === 1 ? 'resultado' : 'resultados' }}</span>
            </div>

            @if (temFiltrosAtivos()) {
              <button type="button" class="cw-clear-filters-pill" (click)="limparFiltros()">
                Limpar filtros ×
              </button>
            }

            <!-- Cards de Toggle Switch estilo ML -->
            <div class="cw-toggle-cards">
              <label class="cw-toggle-card">
                <div class="cw-toggle-info">
                  <span class="cw-full-label">
                    <span class="cw-bolt">⚡</span><strong>FULL</strong> com frete grátis
                  </span>
                  <small>Em carrinhos a partir de R$ 249</small>
                </div>
                <input
                  type="checkbox"
                  class="cw-switch"
                  [ngModel]="apenasFull()"
                  (ngModelChange)="apenasFull.set($event); pagina.set(1)"
                />
              </label>

              <label class="cw-toggle-card">
                <div class="cw-toggle-info">
                  <span class="cw-toggle-main">Frete grátis</span>
                </div>
                <input
                  type="checkbox"
                  class="cw-switch"
                  [ngModel]="apenasFreteGratis()"
                  (ngModelChange)="apenasFreteGratis.set($event); pagina.set(1)"
                />
              </label>
            </div>

            <!-- Filtros em lista limpa -->
            <div class="cw-ml-filter-section">
              <h3>Tipo</h3>
              <ul>
                <li>
                  <button type="button" [class.active]="filtroTipo() === ''" (click)="filtroTipo.set(''); pagina.set(1)">
                    Todos os produtos
                  </button>
                </li>
                <li>
                  <button type="button" [class.active]="filtroTipo() === 'CARRINHO'" (click)="filtroTipo.set('CARRINHO'); pagina.set(1)">
                    Miniaturas Die-Cast
                  </button>
                </li>
                <li>
                  <button type="button" [class.active]="filtroTipo() === 'PISTA'" (click)="filtroTipo.set('PISTA'); pagina.set(1)">
                    Pistas & Loops
                  </button>
                </li>
              </ul>
            </div>

            @if (marcasDisponiveis().length > 0) {
              <div class="cw-ml-filter-section">
                <h3>Marca</h3>
                <ul>
                  @for (m of marcasDisponiveis(); track m) {
                    <li>
                      <button
                        type="button"
                        [class.active]="filtroMarca() === m"
                        (click)="toggleMarca(m)"
                      >
                        {{ m }}
                      </button>
                    </li>
                  }
                </ul>
              </div>
            }

            <div class="cw-ml-filter-section">
              <h3>Preço</h3>
              <ul>
                <li>
                  <button type="button" [class.active]="faixaPreco() === 'ate50'" (click)="toggleFaixaPreco('ate50')">
                    Até R$ 50
                  </button>
                </li>
                <li>
                  <button type="button" [class.active]="faixaPreco() === '50a150'" (click)="toggleFaixaPreco('50a150')">
                    R$ 50 a R$ 150
                  </button>
                </li>
                <li>
                  <button type="button" [class.active]="faixaPreco() === 'mais150'" (click)="toggleFaixaPreco('mais150')">
                    Mais de R$ 150
                  </button>
                </li>
              </ul>
            </div>

            <div class="cw-ml-filter-section">
              <label class="cw-filter-check">
                <input
                  type="checkbox"
                  [ngModel]="apenasEmEstoque()"
                  (ngModelChange)="apenasEmEstoque.set($event); pagina.set(1)"
                />
                <span>Apenas em estoque</span>
              </label>
            </div>
          </aside>

          <!-- Coluna direita: Banner oficial + Ordenação + Grade de resultados -->
          <section class="cw-disc-results">
            <!-- Banner oficial ColdWheels (estilo ML) -->
            @if (modo() === 'busca') {
              <div class="cw-official-banner">
                <div class="cw-banner-left">
                  <div class="cw-banner-avatar">
                    <img
                      src="/api/arquivos/assets/coldwheels-sidebar-logo.webp"
                      alt="ColdWheels Oficial"
                    />
                  </div>
                  <div class="cw-banner-brand">
                    <div class="cw-banner-brand-name">
                      <strong>ColdWheels</strong>
                      <mat-icon class="cw-verified-badge" aria-label="Loja Oficial">verified</mat-icon>
                    </div>
                    <span class="cw-banner-followers">+10 mil colecionadores · Loja Oficial</span>
                    <a routerLink="/loja/catalogo" class="cw-banner-cta">Ir para a loja</a>
                  </div>
                </div>
                <div class="cw-banner-right">
                  <span class="cw-banner-kicker">COLEÇÃO GELO 2026</span>
                  <h2>Miniaturas Die-Cast &amp; Pistas Oficiais</h2>
                </div>
              </div>
            }

            <!-- Pílulas de Coleções quando em /loja/colecoes -->
            @if (modo() === 'colecoes' && colecoesDisponiveis().length > 0) {
              <div class="cw-collection-chips">
                <button
                  type="button"
                  [class.active]="colecaoAtiva() === ''"
                  (click)="colecaoAtiva.set(''); pagina.set(1)"
                >
                  Todas as coleções
                </button>
                @for (col of colecoesDisponiveis(); track col) {
                  <button
                    type="button"
                    [class.active]="colecaoAtiva() === col"
                    (click)="colecaoAtiva.set(col); pagina.set(1)"
                  >
                    {{ col }}
                  </button>
                }
              </div>
            }

            <!-- Barra de ordenação alinhada à direita -->
            <div class="cw-sort-bar">
              <label class="cw-sort-label-ml">
                <span>Ordenar por</span>
                <select [ngModel]="ordenacao()" (ngModelChange)="ordenacao.set($event); pagina.set(1)">
                  <option value="relevancia">Mais relevantes</option>
                  <option value="menor-preco">Menor preço</option>
                  <option value="maior-preco">Maior preço</option>
                  <option value="maior-desconto">Maior desconto</option>
                  <option value="mais-vendidos">Mais vendidos</option>
                  <option value="avaliacao">Melhor avaliados</option>
                </select>
              </label>
            </div>

            @if (consumer.carregandoCatalogo()) {
              <div class="cw-grid">
                @for (s of [1, 2, 3, 4, 5, 6, 7, 8]; track s) {
                  <div class="cw-skel-card"></div>
                }
              </div>
            } @else if (paginados().length === 0) {
              <!-- Estado vazio / Pesquisa sem resultados -->
              <div class="cw-empty-box">
                <mat-icon>{{ modo() === 'busca' ? 'search_off' : modo() === 'favoritos' ? 'favorite_border' : 'inventory_2' }}</mat-icon>
                <h2>
                  @if (modo() === 'busca') {
                    Nenhum resultado encontrado para "{{ termoBusca() }}"
                  } @else if (modo() === 'favoritos') {
                    Sua lista de favoritos está vazia
                  } @else if (modo() === 'recentes') {
                    Você ainda não visualizou nenhum produto
                  } @else {
                    Nenhum produto corresponde aos filtros selecionados
                  }
                </h2>
                <p>
                  @if (modo() === 'busca') {
                    Verifique a ortografia, tente palavras mais genéricas como "Porsche", "Ferrari" ou "Pista", ou explore o catálogo completo.
                  } @else {
                    Explore nossas miniaturas colecionáveis, pistas e ofertas 12/12!
                  }
                </p>
                <div class="cw-empty-actions">
                  @if (temFiltrosAtivos() || termoBusca()) {
                    <button type="button" class="cw-btn-sec" (click)="limparFiltros()">Limpar filtros e busca</button>
                  }
                  <a routerLink="/loja/catalogo" class="cw-btn-pri">Ver catálogo completo</a>
                  <a routerLink="/loja/ofertas" class="cw-btn-sec">Ver ofertas 12/12</a>
                </div>
              </div>
            } @else {
              <div class="cw-grid">
                @for (item of paginados(); track item.tipoSlug + '-' + item.id) {
                  <app-store-product-card [produto]="item" (adicionar)="adicionarAoCarrinho($event)" />
                }
              </div>

              <!-- Paginação -->
              @if (totalPaginas() > 1) {
                <nav class="cw-pagination" aria-label="Paginação">
                  <button type="button" [disabled]="pagina() <= 1" (click)="mudarPagina(pagina() - 1)">
                    <mat-icon>chevron_left</mat-icon> Anterior
                  </button>
                  <span>Página {{ pagina() }} de {{ totalPaginas() }}</span>
                  <button type="button" [disabled]="pagina() >= totalPaginas()" (click)="mudarPagina(pagina() + 1)">
                    Próxima <mat-icon>chevron_right</mat-icon>
                  </button>
                </nav>
              }
            }
          </section>
        </div>
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-disc-page { min-height: 100vh; background: #ebebeb; color: #0f172a; }
    .cw-disc-container { max-width: 1280px; margin: 0 auto; padding: 14px 18px 48px; }

    /* Barra de buscas relacionadas */
    .cw-related-searches {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      font-size: 0.84rem;
      color: #475569;
      margin-bottom: 18px;
      padding: 4px 0;
    }
    .cw-related-searches strong { color: #1e293b; font-weight: 700; margin-right: 2px; }
    .cw-related-searches a {
      color: #475569;
      text-decoration: none;
      transition: color 0.14s ease;
    }
    .cw-related-searches a:hover { color: #0284c7; text-decoration: underline; }
    .cw-related-searches .cw-dot { color: #94a3b8; }

    .cw-disc-layout { display: grid; grid-template-columns: 245px minmax(0, 1fr); gap: 24px; align-items: start; }

    /* Sidebar estilo ML */
    .cw-filters-ml {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .cw-crumb { display: flex; align-items: center; gap: 4px; font-size: 0.8rem; color: #64748b; flex-wrap: wrap; }
    .cw-crumb a { color: #64748b; text-decoration: none; }
    .cw-crumb a:hover { color: #0284c7; }
    .cw-crumb mat-icon { font-size: 14px; width: 14px; height: 14px; }

    .cw-sidebar-title h1 {
      margin: 0;
      font-size: 1.45rem;
      font-weight: 700;
      color: #0f172a;
      text-transform: capitalize;
      line-height: 1.2;
      word-break: break-word;
    }
    .cw-sidebar-count {
      display: block;
      margin-top: 3px;
      font-size: 0.82rem;
      color: #64748b;
    }

    .cw-clear-filters-pill {
      align-self: flex-start;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0284c7;
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
    }

    /* Toggle cards estilo ML */
    .cw-toggle-cards {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .cw-toggle-card {
      background: #ffffff;
      border-radius: 8px;
      padding: 13px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
    }
    .cw-toggle-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .cw-full-label {
      font-size: 0.84rem;
      color: #0f172a;
      font-weight: 600;
    }
    .cw-full-label strong {
      color: #00a650;
      font-style: italic;
      font-weight: 800;
    }
    .cw-bolt {
      color: #00a650;
      margin-right: 2px;
    }
    .cw-toggle-info small {
      font-size: 0.75rem;
      color: #64748b;
    }
    .cw-toggle-main {
      font-size: 0.86rem;
      font-weight: 600;
      color: #0f172a;
    }

    /* Switch estilizado */
    .cw-switch {
      appearance: none;
      -webkit-appearance: none;
      width: 38px;
      height: 22px;
      border-radius: 999px;
      background: #cbd5e1;
      position: relative;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.18s ease;
    }
    .cw-switch::after {
      content: '';
      position: absolute;
      top: 3px;
      left: 3px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
      transition: transform 0.18s ease;
    }
    .cw-switch:checked {
      background: #0284c7;
    }
    .cw-switch:checked::after {
      transform: translateX(16px);
    }

    /* Seções de filtros em lista limpa */
    .cw-ml-filter-section {
      padding-top: 6px;
    }
    .cw-ml-filter-section h3 {
      margin: 0 0 8px;
      font-size: 0.92rem;
      font-weight: 700;
      color: #0f172a;
    }
    .cw-ml-filter-section ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .cw-ml-filter-section button {
      border: none;
      background: transparent;
      padding: 2px 0;
      font-size: 0.86rem;
      color: #475569;
      cursor: pointer;
      text-align: left;
      transition: color 0.14s ease;
    }
    .cw-ml-filter-section button:hover {
      color: #0284c7;
    }
    .cw-ml-filter-section button.active {
      color: #0284c7;
      font-weight: 700;
    }
    .cw-filter-check {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.85rem;
      color: #334155;
      cursor: pointer;
    }

    /* Banner oficial ColdWheels no topo dos resultados */
    .cw-official-banner {
      background: linear-gradient(110deg, #1e293b 0%, #334155 48%, #0c4a6e 100%);
      border-radius: 10px;
      padding: 20px 26px;
      margin-bottom: 16px;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12);
    }
    .cw-banner-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .cw-banner-avatar {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      background: #ffffff;
      padding: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
      flex-shrink: 0;
    }
    .cw-banner-avatar img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
    .cw-banner-brand {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .cw-banner-brand-name {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 1.15rem;
    }
    .cw-verified-badge {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: #38bdf8;
    }
    .cw-banner-followers {
      font-size: 0.82rem;
      color: #cbd5e1;
    }
    .cw-banner-cta {
      margin-top: 4px;
      align-self: flex-start;
      padding: 6px 14px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.18);
      color: #ffffff;
      font-size: 0.8rem;
      font-weight: 700;
      text-decoration: none;
      transition: background 0.15s ease;
    }
    .cw-banner-cta:hover {
      background: rgba(255, 255, 255, 0.28);
    }
    .cw-banner-right {
      text-align: right;
    }
    .cw-banner-kicker {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.12em;
      color: #7dd3fc;
      margin-bottom: 4px;
    }
    .cw-banner-right h2 {
      margin: 0;
      font-size: 1.3rem;
      font-weight: 700;
      color: #ffffff;
    }

    /* Barra de ordenação */
    .cw-sort-bar {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      margin-bottom: 14px;
    }
    .cw-sort-label-ml {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.86rem;
      font-weight: 600;
      color: #334155;
    }
    .cw-sort-label-ml select {
      border: none;
      background: transparent;
      color: #0f172a;
      font-weight: 600;
      font-size: 0.86rem;
      cursor: pointer;
      padding: 4px 6px;
      outline: none;
    }

    .cw-collection-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .cw-collection-chips button {
      border: 1px solid #cbd5e1; background: #fff; color: #334155; padding: 8px 14px;
      border-radius: 999px; font-size: 0.84rem; font-weight: 600; cursor: pointer;
    }
    .cw-collection-chips button.active { background: #0284c7; border-color: #0284c7; color: #fff; }

    .cw-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 16px; }
    .cw-skel-card { height: 340px; border-radius: 14px; background: #e2e8f0; }
    .cw-empty-box {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 48px 24px;
      text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px;
    }
    .cw-empty-box mat-icon { font-size: 52px; width: 52px; height: 52px; color: #0284c7; }
    .cw-empty-box h2 { margin: 0; font-size: 1.25rem; }
    .cw-empty-box p { margin: 0; color: #64748b; max-width: 480px; font-size: 0.92rem; line-height: 1.5; }
    .cw-empty-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 10px; }
    .cw-btn-pri, .cw-btn-sec {
      padding: 10px 18px; border-radius: 10px; font-weight: 700; font-size: 0.88rem;
      text-decoration: none; cursor: pointer;
    }
    .cw-btn-pri { background: #0284c7; color: #fff; border: none; }
    .cw-btn-sec { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
    .cw-pagination {
      margin-top: 24px; display: flex; align-items: center; justify-content: center; gap: 16px;
      font-size: 0.9rem; font-weight: 600; color: #334155;
    }
    .cw-pagination button {
      display: inline-flex; align-items: center; gap: 4px; padding: 8px 14px;
      border-radius: 8px; border: 1px solid #cbd5e1; background: #fff; cursor: pointer; font-weight: 600;
    }
    .cw-pagination button:disabled { opacity: 0.45; cursor: not-allowed; }
    @media (max-width: 900px) {
      .cw-disc-layout { grid-template-columns: 1fr; }
      .cw-filters { position: static; }
    }
  `]
})
export class StoreDiscoveryComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly ui = inject(StoreUiService);
  readonly consumer = inject(StoreConsumerService);

  readonly modo = signal<ModoDescoberta>('catalogo');
  readonly categoriaSlug = signal('');
  readonly subcategoriaSlug = signal('');
  readonly termoBusca = signal('');
  readonly filtroTipo = signal('');
  readonly filtroMarca = signal('');
  readonly faixaPreco = signal<'' | 'ate50' | '50a150' | 'mais150'>('');
  readonly apenasFull = signal(false);
  readonly apenasFreteGratis = signal(false);
  readonly apenasEmEstoque = signal(false);
  readonly colecaoAtiva = signal('');
  readonly ordenacao = signal('relevancia');
  readonly pagina = signal(1);
  readonly porPagina = 12;

  private sub?: Subscription;

  readonly buscasRelacionadas = computed(() => {
    const marcas = this.marcasDisponiveis().slice(0, 4);
    const extras = ['pista', 'die-cast', 'esportivo', 'coleção'];
    return Array.from(new Set([...marcas, ...extras])).slice(0, 7);
  });

  readonly marcasDisponiveis = computed(() =>
    Array.from(new Set(this.consumer.produtos().map((p) => p.marca))).sort()
  );

  readonly colecoesDisponiveis = computed(() =>
    Array.from(new Set(this.consumer.produtos().map((p) => p.colecao))).sort()
  );

  readonly nomeCategoriaAtual = computed(() => {
    const slug = this.categoriaSlug();
    const match = this.consumer.produtos().find((p) => p.categoriaSlug === slug);
    return match?.categoriaNome || slug.replace(/-/g, ' ');
  });

  readonly tituloPagina = computed(() => {
    switch (this.modo()) {
      case 'categoria': return this.nomeCategoriaAtual();
      case 'subcategoria': return this.subcategoriaSlug().replace(/-/g, ' ');
      case 'busca': return this.termoBusca() ? `Resultados para "${this.termoBusca()}"` : 'Pesquisa de produtos';
      case 'ofertas': return 'Ofertas e Promoções 12/12';
      case 'lancamentos': return 'Lançamentos ColdWheels';
      case 'mais-vendidos': return 'Produtos Mais Vendidos';
      case 'colecoes': return 'Coleções Especiais';
      case 'favoritos': return 'Meus Favoritos';
      case 'recentes': return 'Visualizados Recentemente';
      default: return 'Catálogo Completo';
    }
  });

  readonly subtituloPagina = computed(() => {
    switch (this.modo()) {
      case 'ofertas': return 'Miniaturas e pistas com preços congelados e frete grátis.';
      case 'lancamentos': return 'As novidades mais recentes da garagem ColdWheels.';
      case 'mais-vendidos': return 'Os favoritos dos colecionadores em todo o Brasil.';
      case 'colecoes': return 'Linhas temáticas exclusivas selecionadas para sua vitrine.';
      case 'favoritos': return 'Os produtos que você salvou para acompanhar ou comprar depois.';
      case 'recentes': return 'Retome exatamente de onde parou na sua navegação.';
      default: return 'Use os filtros ao lado para encontrar a miniatura ou pista ideal.';
    }
  });

  readonly baseProdutos = computed<ProdutoLoja[]>(() => {
    const todos = this.consumer.produtos();
    switch (this.modo()) {
      case 'categoria':
        return todos.filter((p) => p.categoriaSlug === this.categoriaSlug());
      case 'subcategoria':
        return todos.filter(
          (p) => p.categoriaSlug === this.categoriaSlug() && p.subcategoriaSlug === this.subcategoriaSlug()
        );
      case 'ofertas':
        return todos.filter((p) => p.emOferta);
      case 'lancamentos':
        return todos.filter((p) => p.lancamento);
      case 'mais-vendidos':
        return todos.filter((p) => p.maisVendido);
      case 'colecoes':
        return this.colecaoAtiva()
          ? todos.filter((p) => p.colecao === this.colecaoAtiva())
          : todos;
      case 'favoritos':
        return this.consumer.favoritosProdutos();
      case 'recentes':
        return this.consumer.recentesProdutos();
      default:
        return todos;
    }
  });

  readonly filtrados = computed(() => {
    const busca = this.termoBusca().trim().toLowerCase();
    let lista = this.baseProdutos().filter((p) => {
      if (busca) {
        const alvo = `${p.nome} ${p.categoriaNome} ${p.marca} ${p.colecao} ${p.cor}`.toLowerCase();
        if (!alvo.includes(busca)) return false;
      }
      if (this.filtroTipo() && p.tipo !== this.filtroTipo()) return false;
      if (this.filtroMarca() && p.marca !== this.filtroMarca()) return false;
      if (this.faixaPreco() === 'ate50' && p.preco > 50) return false;
      if (this.faixaPreco() === '50a150' && (p.preco < 50 || p.preco > 150)) return false;
      if (this.faixaPreco() === 'mais150' && p.preco <= 150) return false;
      if (this.apenasFull() && !p.emOferta && p.estoque <= 0) return false;
      if (this.apenasFreteGratis() && p.preco < 80 && !p.emOferta) return false;
      if (this.apenasEmEstoque() && p.estoque <= 0) return false;
      return true;
    });

    switch (this.ordenacao()) {
      case 'menor-preco': lista = [...lista].sort((a, b) => a.preco - b.preco); break;
      case 'maior-preco': lista = [...lista].sort((a, b) => b.preco - a.preco); break;
      case 'maior-desconto': lista = [...lista].sort((a, b) => b.descontoPercentual - a.descontoPercentual); break;
      case 'mais-vendidos': lista = [...lista].sort((a, b) => b.vendidos - a.vendidos); break;
      case 'avaliacao': lista = [...lista].sort((a, b) => b.avaliacao - a.avaliacao); break;
    }
    return lista;
  });

  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.filtrados().length / this.porPagina)));

  readonly paginados = computed(() => {
    const inicio = (this.pagina() - 1) * this.porPagina;
    return this.filtrados().slice(inicio, inicio + this.porPagina);
  });

  readonly temFiltrosAtivos = computed(
    () =>
      Boolean(this.filtroTipo()) ||
      Boolean(this.filtroMarca()) ||
      Boolean(this.faixaPreco()) ||
      this.apenasFull() ||
      this.apenasFreteGratis() ||
      this.apenasEmEstoque() ||
      Boolean(this.colecaoAtiva())
  );

  ngOnInit(): void {
    this.consumer.carregarCatalogo().subscribe();
    this.sub = combineLatest([this.route.data, this.route.paramMap, this.route.queryParamMap]).subscribe(
      ([data, params, query]) => {
        this.modo.set((data['modo'] as ModoDescoberta) || 'catalogo');
        this.categoriaSlug.set(params.get('slug') || '');
        this.subcategoriaSlug.set(params.get('sub') || '');
        this.termoBusca.set(query.get('q') || '');
        this.pagina.set(1);
      }
    );
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  onBuscaHeader(termo: string): void {
    this.termoBusca.set(termo);
    this.pagina.set(1);
  }

  toggleMarca(marca: string): void {
    this.filtroMarca.set(this.filtroMarca() === marca ? '' : marca);
    this.pagina.set(1);
  }

  toggleFaixaPreco(faixa: 'ate50' | '50a150' | 'mais150'): void {
    this.faixaPreco.set(this.faixaPreco() === faixa ? '' : faixa);
    this.pagina.set(1);
  }

  limparFiltros(): void {
    this.filtroTipo.set('');
    this.filtroMarca.set('');
    this.faixaPreco.set('');
    this.apenasFull.set(false);
    this.apenasFreteGratis.set(false);
    this.apenasEmEstoque.set(false);
    this.colecaoAtiva.set('');
    this.pagina.set(1);
  }

  mudarPagina(p: number): void {
    this.pagina.set(p);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  adicionarAoCarrinho(produto: ProdutoLoja): void {
    this.auth.exigirLogin('Entre na sua conta ColdWheels para adicionar produtos ao carrinho.', () => {
      this.cart.adicionar({
        id: produto.id,
        tipo: produto.tipo,
        nome: produto.nome,
        preco: produto.preco,
        precoOriginal: produto.precoOriginal,
        imagemUrl: produto.imagemUrl,
        subtitulo: produto.subtitulo
      });
      this.ui.mostrarToast(`"${produto.nome}" adicionado ao carrinho!`, 'sucesso');
    });
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
