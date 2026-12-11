import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, OnInit, QueryList, ViewChild, ViewChildren, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { Carrinho } from '../../../models/carrinho.model';
import { Pista } from '../../../models/pista.model';
import { Categoria } from '../../../models/categoria.model';
import { CarrinhoService } from '../../../services/carrinho.service';
import { PistaService } from '../../../services/pista.service';
import { CategoriaService } from '../../../services/categoria.service';
import { CarrinhoFotoService } from '../../../services/carrinho-foto.service';
import { PistaFotoService } from '../../../services/pista-foto.service';
import { AuthService } from '../../../services/auth.service';
import { CartService } from '../../../services/cart.service';
import { I18nService } from '../../../services/i18n.service';

import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';
import { PistaLateralAnimadaComponent } from '../pista-lateral-animada/pista-lateral-animada';
import { LoginModalComponent } from '../login-modal/login-modal';
import { BlurRevealComponent } from '../../shared/blur-reveal/blur-reveal';
import { HighlightedTextComponent } from '../../shared/highlighted-text/highlighted-text';
import { FrostSpotlightDirective } from '../../../directives/frost-spotlight.directive';
import { InteractiveCardDirective } from '../../../directives/interactive-card.directive';
import { ScrollRevealDirective } from '../../../directives/scroll-reveal.directive';

export interface ProdutoVitrine {
  id: number;
  tipo: 'CARRINHO' | 'PISTA';
  nome: string;
  descricao: string;
  preco: number;
  precoOriginal: number;
  descontoPercentual: number;
  imagemUrl: string;
  subtitulo: string;
  categoriaNome: string;
  categoriaId?: number;
  estoque: number;
  freteGratis: boolean;
  destaque1212: boolean;
}

interface FlocoNeve {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  blur: number;
  drift: number;
}

interface HeroSlide {
  id: string;
  badgeDia: string;
  badgeNome: string;
  subtitulo: string;
  destaqueGrande: string;
  pillAcao: string;
  rodapeLegal: string;
  temaClasse: string;
  secaoAlvo: string;
}

@Component({
  selector: 'app-store-home',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    StoreHeaderComponent,
    StoreFooterComponent,
    PistaLateralAnimadaComponent,
    LoginModalComponent,
    BlurRevealComponent,
    HighlightedTextComponent,
    FrostSpotlightDirective,
    InteractiveCardDirective,
    ScrollRevealDirective
  ],
  templateUrl: './store-home.html',
  styleUrls: ['./store-home.css', './store-home-promocoes.css', './store-home-produtos.css']
})
export class StoreHomeComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly ngZone = inject(NgZone);
  private readonly carrinhoService = inject(CarrinhoService);
  private readonly pistaService = inject(PistaService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly carrinhoFotoService = inject(CarrinhoFotoService);
  private readonly pistaFotoService = inject(PistaFotoService);

  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly i18n = inject(I18nService);

  @ViewChild('amazonCardsTrack') amazonCardsTrack?: ElementRef<HTMLDivElement>;
  @ViewChildren('bigCardEl') bigCardEls?: QueryList<ElementRef<HTMLElement>>;

  readonly carregando = signal(true);
  readonly termoBusca = signal('');
  readonly categoriaSelecionada = signal<number | null>(null);
  readonly slideAtual = signal(0);
  readonly carrinhoAberto = signal(false);
  readonly toastMensagem = signal<string | null>(null);
  readonly ultimoAdicionadoKey = signal<string | null>(null);
  private adicionadoTimer?: ReturnType<typeof setTimeout>;

  readonly carrinhosVitrine = signal<ProdutoVitrine[]>([]);
  readonly pistasVitrine = signal<ProdutoVitrine[]>([]);
  readonly categorias = signal<Categoria[]>([]);

  // Contagem regressiva 12/12
  readonly countdown = signal({ dias: '03', horas: '12', minutos: '45', segundos: '00' });

  // Flocos de neve orgânicos exclusivos da seção especial Ofertas 12/12
  readonly flocosNeve1212: readonly FlocoNeve[] = Array.from({ length: 54 }, (_, idx) => {
    const camada = idx % 3; // 0: fundo, 1: meio, 2: frente
    return {
      id: idx,
      left: +((idx * 29.7 + 2.5) % 97).toFixed(1),
      size: camada === 0 ? 4 : camada === 1 ? 6.5 : 9.5,
      duration: camada === 0 ? 12.5 + (idx % 4) : camada === 1 ? 9 + (idx % 3) : 7 + (idx % 3),
      delay: -((idx * 0.85) % 13),
      opacity: camada === 0 ? 0.44 : camada === 1 ? 0.72 : 0.92,
      blur: camada === 0 ? 1 : camada === 1 ? 0.35 : 0.75,
      drift: (idx % 2 === 0 ? 1 : -1) * (16 + (idx % 5) * 6)
    };
  });

  get slides() {
    return this.i18n.t().hero.slides;
  }

  readonly todosProdutos = computed(() => [
    ...this.carrinhosVitrine(),
    ...this.pistasVitrine()
  ]);

  readonly ofertas1212 = computed(() => {
    const busca = this.termoBusca().trim().toLowerCase();
    const normalizar = (texto: string) =>
      texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    const permitidoNaPromocao = (p: ProdutoVitrine) => {
      const n = normalizar(p.nome);
      return !n.includes('janio') && !n.includes('super lancamento');
    };

    const correspondeBusca = (p: ProdutoVitrine) =>
      !busca || p.nome.toLowerCase().includes(busca) || p.categoriaNome.toLowerCase().includes(busca);

    const carrosElegiveis = this.carrinhosVitrine().filter((p) => permitidoNaPromocao(p) && correspondeBusca(p));
    const pistasElegiveis = this.pistasVitrine().filter((p) => permitidoNaPromocao(p) && correspondeBusca(p));

    // Seleciona carros priorizando variedade visual (evitando imagens repetidas quando houver opções)
    const carrosVariados: ProdutoVitrine[] = [];
    const imagensUsadas = new Set<string>();
    for (const c of carrosElegiveis) {
      if (!imagensUsadas.has(c.imagemUrl)) {
        carrosVariados.push(c);
        imagensUsadas.add(c.imagemUrl);
      }
    }
    for (const c of carrosElegiveis) {
      if (!carrosVariados.includes(c)) {
        carrosVariados.push(c);
      }
    }

    // Intercala carros e pistas de forma equilibrada nas 2 linhas (até 4 pistas + 4 carros = 8 itens)
    const pistasSelecionadas = pistasElegiveis.slice(0, 4);
    const resultado: ProdutoVitrine[] = [];
    let ci = 0;
    let pi = 0;

    // Padrão intercalado: Linha 1 [Carro, Pista, Carro, Pista] | Linha 2 [Pista, Carro, Pista, Carro]
    const padrao: ('C' | 'P')[] = ['C', 'P', 'C', 'P', 'P', 'C', 'P', 'C'];
    for (const tipo of padrao) {
      if (resultado.length >= 8) break;
      if (tipo === 'P' && pi < pistasSelecionadas.length) {
        resultado.push(pistasSelecionadas[pi++]);
      } else if (tipo === 'C' && ci < carrosVariados.length) {
        resultado.push(carrosVariados[ci++]);
      } else if (ci < carrosVariados.length) {
        resultado.push(carrosVariados[ci++]);
      } else if (pi < pistasSelecionadas.length) {
        resultado.push(pistasSelecionadas[pi++]);
      }
    }

    return resultado;
  });

  readonly carrinhosFiltrados = computed(() => {
    const busca = this.termoBusca().trim().toLowerCase();
    const catId = this.categoriaSelecionada();
    const filtrados = this.variarSemRepetirAdjacente(
      this.carrinhosVitrine().filter((p) => {
        const okBusca = !busca || p.nome.toLowerCase().includes(busca) || p.subtitulo.toLowerCase().includes(busca);
        const okCat = catId === null || p.categoriaId === catId;
        return okBusca && okCat;
      })
    );
    // Na vitrine padrão (sem busca), mantém apenas linhas completas de 4 cards (sem card órfão)
    if (!busca && filtrados.length >= 4) {
      return filtrados.slice(0, Math.floor(filtrados.length / 4) * 4);
    }
    return filtrados;
  });

  readonly pistasFiltradas = computed(() => {
    const busca = this.termoBusca().trim().toLowerCase();
    const filtradas = this.variarSemRepetirAdjacente(
      this.pistasVitrine().filter(
        (p) => !busca || p.nome.toLowerCase().includes(busca) || p.subtitulo.toLowerCase().includes(busca)
      )
    );
    // Na vitrine padrão (sem busca), mantém apenas linhas completas de 3 cards (sem card órfão)
    if (!busca && filtradas.length >= 3) {
      return filtradas.slice(0, Math.floor(filtradas.length / 3) * 3);
    }
    return filtradas;
  });

  private readonly carrosImagensUnicas = computed(() => {
    const vistos = new Set<string>();
    const unicos: ProdutoVitrine[] = [];
    for (const c of this.carrinhosVitrine()) {
      if (!vistos.has(c.imagemUrl)) {
        vistos.add(c.imagemUrl);
        unicos.push(c);
      }
    }
    return unicos.length > 0 ? unicos : this.carrinhosVitrine();
  });

  // Produtos em destaque no Hero e nos Cards Grandes (cada card com imagem distinta)
  readonly destaquesHero = computed(() => this.carrosImagensUnicas().slice(0, 2));
  readonly maisVendidoDestaque = computed(
    () => this.carrosImagensUnicas()[1] ?? this.carrosImagensUnicas()[0] ?? null
  );
  readonly pistaDestaque = computed(() => this.pistasVitrine()[0] ?? null);
  readonly classicoDestaque = computed(
    () => this.carrosImagensUnicas()[2] ?? this.carrosImagensUnicas()[0] ?? null
  );
  readonly pixDestaque = computed(
    () => this.carrosImagensUnicas()[3] ?? this.carrosImagensUnicas()[1] ?? this.carrosImagensUnicas()[0] ?? null
  );

  readonly cardsDestaqueIds = ['1212', 'bestsellers', 'tracks', 'classics', 'pix'] as const;
  readonly cardsDestaqueLoop = [
    ...this.cardsDestaqueIds.map((id, idx) => ({ key: `a-${idx}-${id}`, id })),
    ...this.cardsDestaqueIds.map((id, idx) => ({ key: `b-${idx}-${id}`, id }))
  ];

  // Física de mola suave e elegante controlada pelas setas dos cards grandes
  private readonly fanSim = {
    pos: 0,
    vel: 0,
    target: 0
  };
  private fanRafId?: number;

  private slideTimer?: ReturnType<typeof setInterval>;
  private countdownTimer?: ReturnType<typeof setInterval>;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private slidePausado = false;

  ngOnInit(): void {
    this.carregarCatalogo();
    this.iniciarSlideAutoPlay();
    this.atualizarCountdown();
    this.countdownTimer = setInterval(() => this.atualizarCountdown(), 1000);
  }

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    this.iniciarLoopCardsFan();
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      setTimeout(() => this.rolarParaSecao(hash), 180);
    }
  }

  ngOnDestroy(): void {
    if (this.slideTimer) clearInterval(this.slideTimer);
    if (this.countdownTimer) clearInterval(this.countdownTimer);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    if (this.fanRafId) cancelAnimationFrame(this.fanRafId);
  }

  private variarSemRepetirAdjacente(lista: ProdutoVitrine[]): ProdutoVitrine[] {
    const restantes = [...lista];
    const resultado: ProdutoVitrine[] = [];

    while (restantes.length > 0) {
      const ultimaImg = resultado.length > 0 ? resultado[resultado.length - 1].imagemUrl : null;
      const penultimaImg = resultado.length > 1 ? resultado[resultado.length - 2].imagemUrl : null;
      const usadas = new Set(resultado.map((p) => p.imagemUrl));

      let idx = restantes.findIndex((p) => !usadas.has(p.imagemUrl));
      if (idx === -1) {
        idx = restantes.findIndex((p) => p.imagemUrl !== ultimaImg && p.imagemUrl !== penultimaImg);
      }
      if (idx === -1) {
        idx = restantes.findIndex((p) => p.imagemUrl !== ultimaImg);
      }
      if (idx === -1) {
        idx = 0;
      }

      resultado.push(restantes.splice(idx, 1)[0]);
    }

    return resultado;
  }

  private carregarCatalogo(): void {
    this.carregando.set(true);

    forkJoin({
      carrinhos: this.carrinhoService.findAllSemPaginacao().pipe(catchError(() => of([] as Carrinho[]))),
      pistas: this.pistaService.findAll().pipe(catchError(() => of([] as Pista[]))),
      categorias: this.categoriaService.findAll().pipe(catchError(() => of([] as Categoria[])))
    }).subscribe(({ carrinhos, pistas, categorias }) => {
      const semJanio = (c: Carrinho) =>
        !(c.nome || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase()
          .includes('janio');

      const listaCarrinhos = carrinhos.length > 0
        ? carrinhos.filter(semJanio).map((c, idx) => this.mapearCarrinho(c, idx))
        : this.getCarrinhosFallback();

      const listaPistas = pistas.length > 0
        ? pistas.map((p, idx) => this.mapearPista(p, idx))
        : this.getPistasFallback();

      this.carrinhosVitrine.set(listaCarrinhos);
      this.pistasVitrine.set(listaPistas);
      this.categorias.set(categorias);
      this.carregando.set(false);
    });
  }

  private mapearCarrinho(c: Carrinho, idx: number): ProdutoVitrine {
    const descontos = [25, 20, 35, 15, 30, 40, 20, 25];
    const desconto = descontos[idx % descontos.length];
    const precoBase = Number(c.preco) || 39.9;
    const precoOriginal = Number((precoBase / (1 - desconto / 100)).toFixed(2));
    const foto = this.carrinhoFotoService.getFotoPrincipal(c)
      || '/api/arquivos/assets/carrinhos/ferrari-testarossa/frente.webp';

    return {
      id: c.id,
      tipo: 'CARRINHO',
      nome: c.nome,
      descricao: c.descricao || 'Miniatura Die-Cast colecionável oficial ColdWheels.',
      preco: precoBase,
      precoOriginal,
      descontoPercentual: desconto,
      imagemUrl: foto,
      subtitulo: `${c.escala || '1:64'} • ${c.marca?.nome || 'ColdWheels'}${c.anoLancamento ? ' • ' + c.anoLancamento : ''}`,
      categoriaNome: c.categoria?.nome || 'Miniaturas',
      categoriaId: c.categoria?.id ?? c.idCategoria,
      estoque: c.estoque ?? 10,
      freteGratis: precoBase >= 79 || desconto >= 25,
      destaque1212: idx < 6
    };
  }

  private mapearPista(p: Pista, idx: number): ProdutoVitrine {
    const descontos = [30, 25, 35, 20, 28];
    const desconto = descontos[idx % descontos.length];
    const precoBase = Number(p.preco) || 189.9;
    const precoOriginal = Number((precoBase / (1 - desconto / 100)).toFixed(2));
    const foto = this.pistaFotoService.getFotoPrincipal(p)
      || '/api/arquivos/assets/pistas/campeonato-loop/principal.webp';

    return {
      id: p.id,
      tipo: 'PISTA',
      nome: p.nome,
      descricao: p.descricao || 'Pista de alta velocidade ColdWheels.',
      preco: precoBase,
      precoOriginal,
      descontoPercentual: desconto,
      imagemUrl: foto,
      subtitulo: `${p.colecao || this.i18n.t().produtos.pistaRadical}${p.quantidadePecas ? ' • ' + p.quantidadePecas + ' ' + this.i18n.t().produtos.pecas : ''}`,
      categoriaNome: 'Pistas',
      estoque: p.estoque ?? 8,
      freteGratis: true,
      destaque1212: idx < 4
    };
  }

  // Controle do Carrossel Hero
  proximoSlide(): void {
    this.slideAtual.update((i) => (i + 1) % this.slides.length);
  }

  slideAnterior(): void {
    this.slideAtual.update((i) => (i - 1 + this.slides.length) % this.slides.length);
  }

  irParaSlide(index: number): void {
    this.slideAtual.set(index);
  }

  pausarAutoPlay(pausar: boolean): void {
    this.slidePausado = pausar;
  }

  private iniciarSlideAutoPlay(): void {
    this.slideTimer = setInterval(() => {
      if (!this.slidePausado) {
        this.proximoSlide();
      }
    }, 5500);
  }

  // Navegação infinita suave e elegante pelas setas (física de mola amortecida)
  rolarCardsDestaque(direcao: 'left' | 'right'): void {
    const delta = direcao === 'right' ? 1 : -1;
    this.fanSim.target = Math.round(this.fanSim.target) + delta;
  }

  aoClicarCardDestaque(secaoId: string): void {
    this.rolarParaSecao(secaoId);
  }

  private getCardStepPx(): number {
    if (typeof window !== 'undefined' && window.innerWidth <= 560) {
      return 260;
    }
    return 302; // 292px card + 10px gap
  }

  private iniciarLoopCardsFan(): void {
    const n = this.cardsDestaqueLoop.length;
    const wrapSlot = (val: number): number => {
      let o = ((val % n) + n) % n;
      // Permite o card deslizar inteiro para fora pela esquerda (o = -1.1) antes de girar para a direita
      if (o >= n - 1.1) o -= n;
      return o;
    };

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const autoSlideSpeed = 0.24; // cards/s deslizando suavemente da direita para a esquerda

    this.ngZone.runOutsideAngular(() => {
      let last = performance.now();
      const step = (t: number) => {
        this.fanRafId = requestAnimationFrame(step);
        const dt = Math.min(0.033, (t - last) / 1000);
        last = t;

        const s = this.fanSim;
        if (!prefersReducedMotion) {
          s.target += autoSlideSpeed * dt;
        }
        let d = s.target - s.pos;
        // Mola mais lenta e amortecida (crítica) para uma transição fluida e elegante
        const force = 62 * d - 16 * s.vel;
        s.vel += force * dt;
        s.pos += s.vel * dt;
        d = s.target - s.pos;
        if (Math.abs(d) < 0.0004 && Math.abs(s.vel) < 0.0015) {
          s.pos = s.target;
          s.vel = 0;
        }

        const cards = this.bigCardEls?.toArray();
        if (!cards || cards.length === 0) return;

        const stepPx = this.getCardStepPx();
        const motionFactor = Math.min(1, Math.abs(s.vel) * 0.45);

        for (let i = 0; i < cards.length; i++) {
          const el = cards[i].nativeElement;
          const o = wrapSlot(i - s.pos);
          const x = o * stepPx;

          // Leve movimento em leque bem sutil e elegante durante a passagem
          const distFromFocus = o - 1.5;
          const rot = Math.max(-4.5, Math.min(4.5, distFromFocus * 1.15 * (0.25 + motionFactor * 0.9) - s.vel * 0.85));
          const y = Math.pow(Math.abs(distFromFocus), 1.35) * (1.8 + motionFactor * 4.2);
          const scale = 1 - Math.min(0.045, Math.abs(distFromFocus) * 0.01 * (0.35 + motionFactor));

          // Mantém opacidade total enquanto o card está visível na tela (sem espaço vazio na direita)
          const op = o <= -1.05 || o >= n - 1.12 ? 0 : 1;

          const z = 40 - Math.round(Math.abs(o) * 4);
          el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
          el.style.zIndex = String(z);
          el.style.opacity = op.toFixed(3);
          el.style.pointerEvents = op < 0.25 ? 'none' : 'auto';
        }
      };

      this.fanRafId = requestAnimationFrame(step);
    });
  }

  // Navegação e filtros
  onBuscaChange(termo: string): void {
    this.termoBusca.set(termo);
  }

  selecionarCategoria(id: number | null): void {
    this.categoriaSelecionada.set(id);
  }

  rolarParaSecao(secaoId: string): void {
    const alvo = document.getElementById(secaoId);
    if (alvo) {
      alvo.scrollIntoView({
        behavior: 'smooth',
        block: secaoId === 'destaques' ? 'center' : 'start'
      });
    }
  }

  private readonly router = inject(Router);

  // Ação de Compra: exige login apenas ao adicionar ao carrinho!
  abrirProduto(produto: ProdutoVitrine): void {
    const tipoSlug = produto.tipo === 'CARRINHO' ? 'carro' : 'pista';
    void this.router.navigate(['/loja/produto', tipoSlug, produto.id]);
  }

  adicionarAoCarrinho(produto: ProdutoVitrine): void {
    this.auth.exigirLogin(
      this.i18n.t().toasts.exigirLogin,
      () => {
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
      }
    );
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
    const parcela = valor / 6;
    return this.formatarMoeda(parcela);
  }

  private mostrarToast(msg: string): void {
    this.toastMensagem.set(msg);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastMensagem.set(null), 3200);
  }

  private atualizarCountdown(): void {
    const agora = new Date();
    const fim1212 = new Date(agora.getFullYear(), 11, 12, 23, 59, 59);
    const diff = Math.max(0, fim1212.getTime() - agora.getTime());

    const dias = Math.floor(diff / (1000 * 60 * 60 * 24));
    const horas = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutos = Math.floor((diff / (1000 * 60)) % 60);
    const segundos = Math.floor((diff / 1000) % 60);

    this.countdown.set({
      dias: String(dias).padStart(2, '0'),
      horas: String(horas).padStart(2, '0'),
      minutos: String(minutos).padStart(2, '0'),
      segundos: String(segundos).padStart(2, '0')
    });
  }

  // Fallback caso o backend não esteja rodando no momento da visualização
  private getCarrinhosFallback(): ProdutoVitrine[] {
    const base = '/api/arquivos/assets/carrinhos';
    return [
      {
        id: 1, tipo: 'CARRINHO', nome: 'Ferrari Testarossa 1984',
        descricao: 'Clássico italiano die-cast escala 1:64.',
        preco: 89.9, precoOriginal: 119.9, descontoPercentual: 25,
        imagemUrl: `${base}/ferrari-testarossa/frente.webp`,
        subtitulo: '1:64 • Ferrari • 1984', categoriaNome: 'Esportivos',
        estoque: 12, freteGratis: true, destaque1212: true
      },
      {
        id: 2, tipo: 'CARRINHO', nome: 'Porsche 930 RWB',
        descricao: 'Widebody exclusivo de colecionador.',
        preco: 94.9, precoOriginal: 129.9, descontoPercentual: 27,
        imagemUrl: `${base}/porsche-930/frente.webp`,
        subtitulo: '1:64 • Porsche • Premium', categoriaNome: 'Premium',
        estoque: 9, freteGratis: true, destaque1212: true
      },
      {
        id: 3, tipo: 'CARRINHO', nome: 'BMW M3 E30 Touring',
        descricao: 'Ícone alemão de pista e colecionismo.',
        preco: 79.9, precoOriginal: 109.9, descontoPercentual: 27,
        imagemUrl: `${base}/bmw-m3/frente.webp`,
        subtitulo: '1:64 • BMW • Clássicos', categoriaNome: 'Clássicos',
        estoque: 15, freteGratis: true, destaque1212: true
      },
      {
        id: 4, tipo: 'CARRINHO', nome: 'Ford Mustang RTR Spec 5',
        descricao: 'Máquina de drift com acabamento metálico.',
        preco: 69.9, precoOriginal: 99.9, descontoPercentual: 30,
        imagemUrl: `${base}/mustang-rtr/frente.webp`,
        subtitulo: '1:64 • Ford • Drift', categoriaNome: 'Muscle Cars',
        estoque: 18, freteGratis: true, destaque1212: true
      },
      {
        id: 5, tipo: 'CARRINHO', nome: 'Shelby Cobra 427 S/C',
        descricao: 'Lenda americana com pintura metálica.',
        preco: 74.9, precoOriginal: 94.9, descontoPercentual: 21,
        imagemUrl: `${base}/shelby-cobra/frente.webp`,
        subtitulo: '1:64 • Shelby • Clássicos', categoriaNome: 'Clássicos',
        estoque: 7, freteGratis: false, destaque1212: true
      },
      {
        id: 6, tipo: 'CARRINHO', nome: 'Lancia Stratos Zero',
        descricao: 'Lenda do rally mundial em miniatura.',
        preco: 84.9, precoOriginal: 114.9, descontoPercentual: 26,
        imagemUrl: `${base}/lancia-stratos/frente.webp`,
        subtitulo: '1:64 • Lancia • Rally', categoriaNome: 'Rally',
        estoque: 10, freteGratis: true, destaque1212: true
      }
    ];
  }

  private getPistasFallback(): ProdutoVitrine[] {
    const base = '/api/arquivos/assets/pistas';
    return [
      {
        id: 1, tipo: 'PISTA', nome: 'Pista Campeonato de Loop',
        descricao: 'Loop duplo de alta velocidade com lançador.',
        preco: 219.9, precoOriginal: 319.9, descontoPercentual: 31,
        imagemUrl: `${base}/campeonato-loop/principal.webp`,
        subtitulo: 'Action Loop • 18 peças', categoriaNome: 'Pistas',
        estoque: 6, freteGratis: true, destaque1212: true
      },
      {
        id: 2, tipo: 'PISTA', nome: 'Pista Super Lançamento',
        descricao: 'Impulsor turbo para saltos radicais.',
        preco: 179.9, precoOriginal: 249.9, descontoPercentual: 28,
        imagemUrl: `${base}/super-lancamento/principal.webp`,
        subtitulo: 'Turbo Track • 14 peças', categoriaNome: 'Pistas',
        estoque: 8, freteGratis: true, destaque1212: true
      },
      {
        id: 3, tipo: 'PISTA', nome: 'Pista Lança e Bate',
        descricao: 'Acrobacias e colisões em alta velocidade.',
        preco: 159.9, precoOriginal: 219.9, descontoPercentual: 27,
        imagemUrl: `${base}/lanca-e-bate/principal.webp`,
        subtitulo: 'Stunt Series • 12 peças', categoriaNome: 'Pistas',
        estoque: 11, freteGratis: true, destaque1212: false
      }
    ];
  }
}
