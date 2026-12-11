import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { catchError, of } from 'rxjs';

import { Carrinho } from '../../../models/carrinho.model';
import { Pista } from '../../../models/pista.model';
import { CarrinhoService } from '../../../services/carrinho.service';
import { PistaService } from '../../../services/pista.service';
import { CarrinhoFotoService } from '../../../services/carrinho-foto.service';
import { PistaFotoService } from '../../../services/pista-foto.service';
import { AuthService } from '../../../services/auth.service';
import { CartService } from '../../../services/cart.service';
import { I18nService } from '../../../services/i18n.service';

import { StoreHeaderComponent } from '../store-header/store-header';
import { ShowcaseHeroComponent, ShowcaseItem } from '../showcase-hero/showcase-hero';
import { LoginModalComponent } from '../login-modal/login-modal';
import { FrostSpotlightDirective } from '../../../directives/frost-spotlight.directive';
import { InteractiveCardDirective } from '../../../directives/interactive-card.directive';
import { ScrollRevealDirective } from '../../../directives/scroll-reveal.directive';

interface CatalogoItem {
  id: number;
  tipo: 'CARRINHO' | 'PISTA';
  nome: string;
  preco: number;
  precoOriginal: number;
  descontoPercentual: number;
  imagemUrl: string;
  subtitulo: string;
  categoriaNome: string;
  marcaOuColecao: string;
  detalheExtra: string;
  anoOuPecas: string;
  estoque: number;
}

const CORES_CARROS = ['#034e7b', '#0a3d6b', '#0c5f8a', '#163a5f'];
const CORES_PISTAS = ['#064e73', '#0e5a78', '#083b66', '#1a4d7a'];

const SHOWCASE_CARROS_3D: { keywords: string[]; pngUrl: string }[] = [
  { keywords: ['porsche', '930', 'rwb'], pngUrl: '/assets/showcase/carro-porsche.png?v=2' },
  { keywords: ['mustang rtr', 'spec 5', 'mustang'], pngUrl: '/assets/showcase/carro-mustang.png?v=2' },
  { keywords: ['battista', 'pininfarina', 'eurospeed'], pngUrl: '/assets/showcase/carro-battista.png?v=2' },
  { keywords: ['ferrari', 'testarossa'], pngUrl: '/assets/showcase/carro-ferrari.png?v=2' }
];

const SHOWCASE_PISTAS_3D: { keywords: string[]; pngUrl: string }[] = [
  { keywords: ['loop', 'campeonato'], pngUrl: '/assets/showcase/pista-loop.png?v=2' },
  { keywords: ['super lancamento', 'lancamento', 'lanca'], pngUrl: '/assets/showcase/pista-lancamento.png?v=2' },
  { keywords: ['sprint', 'racing'], pngUrl: '/assets/showcase/pista-sprint.png?v=2' },
  { keywords: ['equilibrio', 'balance', 'steam'], pngUrl: '/assets/showcase/pista-equilibrio.png?v=2' }
];

@Component({
  selector: 'app-store-catalog-page',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    StoreHeaderComponent,
    ShowcaseHeroComponent,
    LoginModalComponent,
    FrostSpotlightDirective,
    InteractiveCardDirective,
    ScrollRevealDirective
  ],
  templateUrl: './store-catalog-page.html',
  styleUrl: './store-catalog-page.css'
})
export class StoreCatalogPageComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly carrinhoService = inject(CarrinhoService);
  private readonly pistaService = inject(PistaService);
  private readonly carrinhoFotoService = inject(CarrinhoFotoService);
  private readonly pistaFotoService = inject(PistaFotoService);

  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly i18n = inject(I18nService);

  readonly tipo = signal<'carros' | 'pistas'>('carros');
  readonly carregando = signal(true);
  readonly termoBusca = signal('');
  readonly carrinhoAberto = signal(false);
  readonly toastMensagem = signal<string | null>(null);
  readonly ultimoAdicionadoKey = signal<string | null>(null);
  readonly itensCatalogo = signal<CatalogoItem[]>([]);

  private toastTimer?: ReturnType<typeof setTimeout>;
  private adicionadoTimer?: ReturnType<typeof setTimeout>;
  private routeDataSub?: { unsubscribe(): void };

  readonly heroWord = computed(() => (this.tipo() === 'carros' ? 'RACE OUT' : 'TOP SPEED'));

  readonly panelTitle = computed(() =>
    this.tipo() === 'carros'
      ? this.i18n.t().produtos.miniaturasTitulo
      : this.i18n.t().produtos.pistasTitulo
  );

  readonly itensFiltrados = computed(() => {
    const busca = this.termoBusca().trim().toLowerCase();
    const lista = this.variarSemRepetirAdjacente(
      this.itensCatalogo().filter(
        (p) => !busca || p.nome.toLowerCase().includes(busca) || p.categoriaNome.toLowerCase().includes(busca)
      )
    );
    return lista;
  });

  readonly showcaseItems = computed<ShowcaseItem[]>(() => {
    const t = this.i18n.t();
    const isCarros = this.tipo() === 'carros';
    const cores = isCarros ? CORES_CARROS : CORES_PISTAS;
    const catalogo = this.itensCatalogo();
    if (!catalogo.length) return [];

    const normalizar = (s: string) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    // Emparelha os 4 renders 3D transparentes com os respectivos produtos reais do banco
    const mapa3D = isCarros ? SHOWCASE_CARROS_3D : SHOWCASE_PISTAS_3D;
    const usadosIds = new Set<number>();
    const pares: { item: CatalogoItem; heroImg: string }[] = [];

    for (const def of mapa3D) {
      const match =
        catalogo.find(
          (p) => !usadosIds.has(p.id) && def.keywords.some((kw) => normalizar(p.nome).includes(kw))
        ) || catalogo.find((p) => !usadosIds.has(p.id));

      if (match) {
        usadosIds.add(match.id);
        pares.push({ item: match, heroImg: def.pngUrl });
      }
    }

    return pares.map(({ item, heroImg }, idx) => ({
      id: item.id,
      nome: item.nome,
      imagemUrl: heroImg,
      corHex: cores[idx % cores.length],
      precoFormatado: this.formatarMoeda(item.preco),
      raw: item,
      specs: isCarros
        ? [
            { icon: 'scale', label: 'Scale', value: item.detalheExtra },
            { icon: 'brand', label: 'Brand', value: item.marcaOuColecao },
            { icon: 'speed', label: 'Edition', value: item.anoOuPecas },
            { icon: 'tag', label: 'Category', value: this.i18n.traduzirCategoria(item.categoriaNome) },
            { icon: 'bolt', label: 'Discount', value: `${item.descontoPercentual}% OFF` },
            { icon: 'shipping', label: 'Delivery', value: t.produtos.freteGratis }
          ]
        : [
            { icon: 'brand', label: 'Line', value: item.marcaOuColecao },
            { icon: 'scale', label: 'Pieces', value: item.anoOuPecas },
            { icon: 'speed', label: 'Type', value: t.produtos.conjuntoOficial },
            { icon: 'tag', label: 'Category', value: this.i18n.traduzirCategoria(item.categoriaNome) },
            { icon: 'bolt', label: 'Discount', value: `${item.descontoPercentual}% OFF` },
            { icon: 'shipping', label: 'Delivery', value: t.produtos.freteGratis }
          ]
    }));
  });

  ngOnInit(): void {
    this.routeDataSub = this.route.data.subscribe((data) => {
      const tipoRota = data['tipo'] === 'pistas' ? 'pistas' : 'carros';
      this.tipo.set(tipoRota);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      this.carregarDados(tipoRota);
    });
  }

  ngOnDestroy(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.routeDataSub?.unsubscribe();
  }

  private carregarDados(tipo: 'carros' | 'pistas'): void {
    this.carregando.set(true);

    if (tipo === 'carros') {
      this.carrinhoService
        .findAllSemPaginacao()
        .pipe(catchError(() => of([] as Carrinho[])))
        .subscribe((carrinhos) => {
          const semJanio = (c: Carrinho) =>
            !(c.nome || '')
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
              .includes('janio');

          const lista = carrinhos.filter(semJanio).map((c, idx) => this.mapearCarrinho(c, idx));
          this.itensCatalogo.set(lista);
          this.carregando.set(false);
        });
    } else {
      this.pistaService
        .findAll()
        .pipe(catchError(() => of([] as Pista[])))
        .subscribe((pistas) => {
          const lista = pistas.map((p, idx) => this.mapearPista(p, idx));
          this.itensCatalogo.set(lista);
          this.carregando.set(false);
        });
    }
  }

  private mapearCarrinho(c: Carrinho, idx: number): CatalogoItem {
    const descontos = [25, 20, 35, 15, 30, 40, 20, 25];
    const desconto = descontos[idx % descontos.length];
    const precoBase = Number(c.preco) || 45.0;
    const precoOriginal = Number((precoBase / (1 - desconto / 100)).toFixed(2));
    const foto =
      this.carrinhoFotoService.getFotoPrincipal(c) ||
      '/api/arquivos/assets/carrinhos/ferrari-testarossa/frente.webp';

    return {
      id: c.id,
      tipo: 'CARRINHO',
      nome: c.nome,
      preco: precoBase,
      precoOriginal,
      descontoPercentual: desconto,
      imagemUrl: foto,
      subtitulo: `${c.escala || '1:64'} • ${c.marca?.nome || 'ColdWheels'}`,
      categoriaNome: c.categoria?.nome || 'Miniaturas',
      marcaOuColecao: c.marca?.nome || 'ColdWheels',
      detalheExtra: c.escala || '1:64',
      anoOuPecas: c.anoLancamento ? String(c.anoLancamento) : 'Die-Cast',
      estoque: c.estoque ?? 10
    };
  }

  private mapearPista(p: Pista, idx: number): CatalogoItem {
    const descontos = [30, 25, 35, 20, 28];
    const desconto = descontos[idx % descontos.length];
    const precoBase = Number(p.preco) || 189.9;
    const precoOriginal = Number((precoBase / (1 - desconto / 100)).toFixed(2));
    const foto =
      this.pistaFotoService.getFotoPrincipal(p) ||
      '/api/arquivos/assets/pistas/campeonato-loop/principal.webp';

    return {
      id: p.id,
      tipo: 'PISTA',
      nome: p.nome,
      preco: precoBase,
      precoOriginal,
      descontoPercentual: desconto,
      imagemUrl: foto,
      subtitulo: `${p.colecao || this.i18n.t().produtos.pistaRadical}`,
      categoriaNome: 'Pistas',
      marcaOuColecao: p.colecao || this.i18n.t().produtos.pistaRadical,
      detalheExtra: this.i18n.t().produtos.conjuntoOficial,
      anoOuPecas: p.quantidadePecas ? `${p.quantidadePecas} ${this.i18n.t().produtos.pecas}` : 'Loop Pro',
      estoque: p.estoque ?? 8
    };
  }

  private variarSemRepetirAdjacente(lista: CatalogoItem[]): CatalogoItem[] {
    const restantes = [...lista];
    const resultado: CatalogoItem[] = [];
    while (restantes.length > 0) {
      const ultima = resultado.length > 0 ? resultado[resultado.length - 1].imagemUrl : null;
      const usadas = new Set(resultado.map((p) => p.imagemUrl));
      let idx = restantes.findIndex((p) => !usadas.has(p.imagemUrl));
      if (idx === -1) idx = restantes.findIndex((p) => p.imagemUrl !== ultima);
      if (idx === -1) idx = 0;
      resultado.push(restantes.splice(idx, 1)[0]);
    }
    return resultado;
  }

  onBuscaChange(termo: string): void {
    this.termoBusca.set(termo);
  }

  onNavegarSecao(secaoId: string): void {
    if (secaoId === 'miniaturas' && this.tipo() === 'carros') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (secaoId === 'pistas' && this.tipo() === 'pistas') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    this.router.navigate(['/'], { fragment: secaoId });
  }

  onComprarHero(item: ShowcaseItem): void {
    const prod = item.raw as CatalogoItem | undefined;
    if (prod) {
      this.adicionarAoCarrinho(prod);
    }
  }

  abrirProduto(produto: CatalogoItem): void {
    const tipoSlug = produto.tipo === 'CARRINHO' ? 'carro' : 'pista';
    void this.router.navigate(['/loja/produto', tipoSlug, produto.id]);
  }

  adicionarAoCarrinho(produto: CatalogoItem): void {
    this.auth.exigirLogin(this.i18n.t().toasts.exigirLogin, () => {
      this.cart.adicionar({
        id: produto.id,
        tipo: produto.tipo,
        nome: produto.nome,
        preco: produto.preco,
        precoOriginal: produto.precoOriginal,
        imagemUrl: produto.imagemUrl,
        subtitulo: produto.subtitulo
      });
      this.sinalizarAdicionadoNoCard(`${produto.tipo}-${produto.id}`);
    });
  }

  private sinalizarAdicionadoNoCard(chave: string): void {
    this.ultimoAdicionadoKey.set(chave);
    if (this.adicionadoTimer) clearTimeout(this.adicionadoTimer);
    this.adicionadoTimer = setTimeout(() => {
      if (this.ultimoAdicionadoKey() === chave) {
        this.ultimoAdicionadoKey.set(null);
      }
    }, 1800);
  }

  abrirCarrinho(): void {
    this.carrinhoAberto.set(true);
  }

  fecharCarrinho(): void {
    this.carrinhoAberto.set(false);
  }

  finalizarCompraDemo(): void {
    this.auth.exigirLogin(this.i18n.t().toasts.exigirLogin, () => {
      this.carrinhoAberto.set(false);
      void this.router.navigate(['/loja/checkout']);
    });
  }

  formatarMoeda(valor: number): string {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  calcularParcela(valor: number): string {
    return this.formatarMoeda(valor / 6);
  }

  private mostrarToast(msg: string): void {
    this.toastMensagem.set(msg);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastMensagem.set(null), 3200);
  }
}
