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
        <!-- Breadcrumb -->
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
          <span>{{ tituloPagina() }}</span>
        </nav>

        <!-- Cabeçalho da seção -->
        <header class="cw-disc-head">
          <div>
            <h1>{{ tituloPagina() }}</h1>
            <p>{{ subtituloPagina() }}</p>
          </div>

          <div class="cw-disc-controls">
            <span class="cw-count">{{ filtrados().length }} resultado(s)</span>
            <label class="cw-sort-label">
              <span>Ordenar:</span>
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
        </header>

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

        <div class="cw-disc-layout">
          <!-- Sidebar de filtros -->
          <aside class="cw-filters" aria-label="Filtros de produtos">
            <div class="cw-filters-head">
              <h2><mat-icon>tune</mat-icon> Filtros</h2>
              @if (temFiltrosAtivos()) {
                <button type="button" class="cw-clear-btn" (click)="limparFiltros()">Limpar</button>
              }
            </div>

            <div class="cw-filter-group">
              <label for="f-tipo">Tipo</label>
              <select id="f-tipo" [ngModel]="filtroTipo()" (ngModelChange)="filtroTipo.set($event); pagina.set(1)">
                <option value="">Todos</option>
                <option value="CARRINHO">Miniaturas Die-Cast</option>
                <option value="PISTA">Pistas & Loops</option>
              </select>
            </div>

            <div class="cw-filter-group">
              <label for="f-marca">Marca</label>
              <select id="f-marca" [ngModel]="filtroMarca()" (ngModelChange)="filtroMarca.set($event); pagina.set(1)">
                <option value="">Todas as marcas</option>
                @for (m of marcasDisponiveis(); track m) {
                  <option [value]="m">{{ m }}</option>
                }
              </select>
            </div>

            <div class="cw-filter-group">
              <label for="f-preco">Preço máximo: R$ {{ filtroPrecoMax() }}</label>
              <input
                id="f-preco"
                type="range"
                min="50"
                max="1000"
                step="10"
                [ngModel]="filtroPrecoMax()"
                (ngModelChange)="filtroPrecoMax.set(+$event); pagina.set(1)"
              />
            </div>

            <label class="cw-filter-check">
              <input
                type="checkbox"
                [ngModel]="apenasEmEstoque()"
                (ngModelChange)="apenasEmEstoque.set($event); pagina.set(1)"
              />
              <span>Apenas disponíveis em estoque</span>
            </label>

            <div class="cw-filter-shortcuts">
              <h3>Acesso rápido</h3>
              <a routerLink="/loja/ofertas">Ofertas 12/12</a>
              <a routerLink="/loja/lancamentos">Lançamentos</a>
              <a routerLink="/loja/mais-vendidos">Mais vendidos</a>
              <a routerLink="/loja/favoritos">Meus favoritos</a>
              <a routerLink="/loja/recentes">Vistos recentemente</a>
            </div>
          </aside>

          <!-- Grade de resultados -->
          <section class="cw-disc-results">
            @if (consumer.carregandoCatalogo()) {
              <div class="cw-grid">
                @for (s of [1, 2, 3, 4, 5, 6]; track s) {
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
                    Verifique a ortografia, tente palavras mais genéricas como "Porsche", "Ferrari" ou "Loop", ou explore o catálogo completo.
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
    .cw-disc-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-disc-container { max-width: 1240px; margin: 0 auto; padding: 20px 16px 40px; }
    .cw-crumb { display: flex; align-items: center; gap: 6px; font-size: 0.84rem; color: #64748b; margin-bottom: 14px; flex-wrap: wrap; }
    .cw-crumb a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .cw-crumb mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-disc-head {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 20px 24px;
      margin-bottom: 18px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;
    }
    .cw-disc-head h1 { margin: 0 0 4px; font-size: 1.55rem; }
    .cw-disc-head p { margin: 0; color: #64748b; font-size: 0.9rem; }
    .cw-disc-controls { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
    .cw-count { font-size: 0.85rem; font-weight: 600; color: #475569; }
    .cw-sort-label { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; color: #475569; }
    .cw-sort-label select {
      border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 10px;
      background: #f8fafc; color: #0f172a; font-weight: 600;
    }
    .cw-collection-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .cw-collection-chips button {
      border: 1px solid #cbd5e1; background: #fff; color: #334155; padding: 8px 14px;
      border-radius: 999px; font-size: 0.84rem; font-weight: 600; cursor: pointer;
    }
    .cw-collection-chips button.active { background: #0284c7; border-color: #0284c7; color: #fff; }
    .cw-disc-layout { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 20px; align-items: start; }
    .cw-filters {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px;
      display: flex; flex-direction: column; gap: 16px; position: sticky; top: 88px;
    }
    .cw-filters-head { display: flex; align-items: center; justify-content: space-between; }
    .cw-filters-head h2 { margin: 0; font-size: 1rem; display: flex; align-items: center; gap: 6px; }
    .cw-clear-btn { border: none; background: transparent; color: #0284c7; font-size: 0.82rem; font-weight: 700; cursor: pointer; }
    .cw-filter-group { display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; }
    .cw-filter-group label { font-weight: 600; color: #334155; }
    .cw-filter-group select { border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px; background: #f8fafc; }
    .cw-filter-check { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; color: #334155; cursor: pointer; }
    .cw-filter-shortcuts {
      padding-top: 12px; border-top: 1px solid #f1f5f9; display: flex; flex-direction: column; gap: 7px;
    }
    .cw-filter-shortcuts h3 { margin: 0 0 4px; font-size: 0.82rem; text-transform: uppercase; color: #64748b; }
    .cw-filter-shortcuts a { color: #0369a1; text-decoration: none; font-size: 0.85rem; font-weight: 600; }
    .cw-filter-shortcuts a:hover { text-decoration: underline; }
    .cw-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 16px; }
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
  readonly filtroPrecoMax = signal(1000);
  readonly apenasEmEstoque = signal(false);
  readonly colecaoAtiva = signal('');
  readonly ordenacao = signal('relevancia');
  readonly pagina = signal(1);
  readonly porPagina = 9;

  private sub?: Subscription;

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
      if (p.preco > this.filtroPrecoMax()) return false;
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
      this.filtroPrecoMax() < 1000 ||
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

  limparFiltros(): void {
    this.filtroTipo.set('');
    this.filtroMarca.set('');
    this.filtroPrecoMax.set(1000);
    this.apenasEmEstoque.set(false);
    this.colecaoAtiva.set('');
    this.termoBusca.set('');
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
