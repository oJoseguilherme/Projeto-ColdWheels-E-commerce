import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { Subscription, catchError, of } from 'rxjs';

import { Carrinho } from '../../../models/carrinho.model';
import { Pista } from '../../../models/pista.model';
import { CarrinhoService } from '../../../services/carrinho.service';
import { PistaService } from '../../../services/pista.service';
import { CarrinhoFotoService } from '../../../services/carrinho-foto.service';
import { PistaFotoService } from '../../../services/pista-foto.service';
import { AuthService } from '../../../auth/auth.service';
import { CartService } from '../../../services/cart.service';
import { I18nService } from '../../../services/i18n.service';
import { OpcaoFrete, StoreConsumerService } from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { ViaCepService } from '../../../services/via-cep.service';

import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';
import { LoginModalComponent } from '../login-modal/login-modal';

interface ProdutoDetalheView {
  id: number;
  tipo: 'CARRINHO' | 'PISTA';
  tipoSlug: 'carro' | 'pista';
  nome: string;
  descricao: string;
  preco: number;
  precoOriginal: number;
  descontoPercentual: number;
  estoque: number;
  categoriaNome: string;
  marcaNome: string;
  fornecedorNome: string | null;
  imagens: string[];
  destaqueLabel: string;
  destaqueValor: string;
  corHex: string | null;
  bullets: string[];
  specsPrincipais: { label: string; value: string }[];
  specsExtras: { label: string; value: string }[];
  subtituloCarrinho: string;
}

interface ProdutoRelacionado {
  id: number;
  tipoSlug: 'carro' | 'pista';
  nome: string;
  preco: number;
  precoOriginal: number;
  descontoPercentual: number;
  imagemUrl: string;
  categoriaNome: string;
}

const COR_MAP: Record<string, string> = {
  vermelho: '#dc2626',
  vermelha: '#dc2626',
  azul: '#2563eb',
  preto: '#111827',
  preta: '#111827',
  branco: '#f8fafc',
  branca: '#f8fafc',
  amarelo: '#eab308',
  amarela: '#eab308',
  verde: '#16a34a',
  laranja: '#ea580c',
  roxo: '#7c3aed',
  roxa: '#7c3aed',
  prata: '#94a3b8',
  cinza: '#64748b',
  dourado: '#ca8a04',
  rosa: '#ec4899'
};

@Component({
  selector: 'app-store-product-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    MatIconModule,
    StoreHeaderComponent,
    StoreFooterComponent,
    LoginModalComponent
  ],
  templateUrl: './store-product-detail.html',
  styleUrl: './store-product-detail.css'
})
export class StoreProductDetailComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly carrinhoService = inject(CarrinhoService);
  private readonly pistaService = inject(PistaService);
  private readonly carrinhoFotoService = inject(CarrinhoFotoService);
  private readonly pistaFotoService = inject(PistaFotoService);

  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly i18n = inject(I18nService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);
  private readonly viaCep = inject(ViaCepService);

  readonly carregando = signal(true);
  readonly naoEncontrado = signal(false);
  readonly produto = signal<ProdutoDetalheView | null>(null);
  readonly relacionados = signal<ProdutoRelacionado[]>([]);
  readonly imagemAtivaIndex = signal(0);
  readonly quantidade = signal(1);
  readonly mostrarPagamentos = signal(false);
  readonly carrinhoAberto = signal(false);
  readonly termoBusca = signal('');
  readonly toastMensagem = signal<string | null>(null);

  // Recursos avançados da página de produto
  readonly lightboxAberto = signal(false);
  readonly modalAdicionadoAberto = signal(false);
  readonly edicaoSelecionada = signal<'padrao' | 'colecionador'>('padrao');
  cepSimulacao = '';
  readonly cidadeCep = signal('');
  readonly opcoesFrete = signal<OpcaoFrete[]>([]);
  emailAviseMe = '';
  readonly aviseMeEnviado = signal(false);
  notaNovaAvaliacao = 5;
  tituloNovaAvaliacao = '';
  comentarioNovaAvaliacao = '';

  readonly favorito = computed(() => {
    const p = this.produto();
    return p ? this.consumer.isFavorito(p.tipoSlug, p.id) : false;
  });

  readonly avaliacoesProduto = computed(() => {
    const p = this.produto();
    return p ? this.consumer.avaliacoesDoProduto(p.tipoSlug, p.id) : [];
  });

  readonly imagemAtiva = computed(() => {
    const p = this.produto();
    if (!p || p.imagens.length === 0) return '';
    return p.imagens[this.imagemAtivaIndex()] ?? p.imagens[0];
  });

  readonly opcoesQuantidade = computed(() => {
    const estoque = this.produto()?.estoque ?? 0;
    const limite = Math.min(Math.max(estoque, 1), 6);
    return Array.from({ length: limite }, (_, i) => i + 1);
  });

  private routeSub?: Subscription;
  private toastTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.routeSub = this.route.paramMap.subscribe((params) => {
      const tipo = params.get('tipo');
      const id = Number(params.get('id'));

      if ((tipo !== 'carro' && tipo !== 'pista') || !Number.isFinite(id) || id <= 0) {
        this.carregando.set(false);
        this.naoEncontrado.set(true);
        this.produto.set(null);
        return;
      }

      this.imagemAtivaIndex.set(0);
      this.quantidade.set(1);
      this.mostrarPagamentos.set(false);
      this.carregarProduto(tipo, id);
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    if (this.toastTimer) clearTimeout(this.toastTimer);
  }

  private carregarProduto(tipo: 'carro' | 'pista', id: number): void {
    this.carregando.set(true);
    this.naoEncontrado.set(false);

    if (tipo === 'carro') {
      this.carrinhoService
        .findById(id)
        .pipe(catchError(() => of(null)))
        .subscribe((c) => {
          if (!c) {
            this.naoEncontrado.set(true);
            this.produto.set(null);
            this.carregando.set(false);
            return;
          }
          this.produto.set(this.mapearCarrinho(c));
          this.consumer.registrarVisualizacao('carro', c.id);
          this.carregando.set(false);
          this.carregarRelacionadosCarros(c.id);
        });
    } else {
      this.pistaService
        .findById(id)
        .pipe(catchError(() => of(null)))
        .subscribe((p) => {
          if (!p) {
            this.naoEncontrado.set(true);
            this.produto.set(null);
            this.carregando.set(false);
            return;
          }
          this.produto.set(this.mapearPista(p));
          this.consumer.registrarVisualizacao('pista', p.id);
          this.carregando.set(false);
          this.carregarRelacionadosPistas(p.id);
        });
    }
  }

  private mapearCarrinho(c: Carrinho): ProdutoDetalheView {
    const preco = Number(c.preco || 0);
    const desconto = this.calcularDesconto(c.id, 18);
    const precoOriginal = Number((preco / (1 - desconto / 100)).toFixed(2));
    const fotos = this.montarGaleria(
      this.carrinhoFotoService.getFotoPrincipal(c),
      this.carrinhoFotoService.getFotoSecundaria(c)
    );
    const marca = c.marca?.nome || 'ColdWheels Die-Cast';
    const categoria = c.categoria?.nome || 'Miniatura Colecionável';
    const cor = c.cor || 'Edição Especial';
    const escala = c.escala || '1:64';
    const ano = c.anoLancamento ? String(c.anoLancamento) : 'Edição Atual';

    const bullets = [
      `Miniatura oficial ${marca} na escala ${escala}.`,
      `Acabamento na cor ${cor} com detalhamento para colecionadores.`,
      `Lançamento ${ano} — linha ${categoria}.`,
      'Produto novo, conferido e embalado com proteção reforçada ColdWheels.'
    ];

    return {
      id: c.id,
      tipo: 'CARRINHO',
      tipoSlug: 'carro',
      nome: c.nome,
      descricao:
        c.descricao?.trim() ||
        `Miniatura colecionável ${c.nome}, produzida pela ${marca} em escala ${escala}. Ideal para vitrines, pistas ColdWheels e colecionadores exigentes.`,
      preco,
      precoOriginal,
      descontoPercentual: desconto,
      estoque: c.estoque ?? 0,
      categoriaNome: categoria,
      marcaNome: marca,
      fornecedorNome: c.fornecedor?.nomeFantasia || c.fornecedor?.razaoSocial || null,
      imagens: fotos,
      destaqueLabel: 'Cor',
      destaqueValor: cor,
      corHex: this.resolverCorHex(cor),
      bullets,
      specsPrincipais: [
        { label: 'Marca', value: marca },
        { label: 'Modelo', value: c.nome },
        { label: 'Escala', value: escala },
        { label: 'Cor', value: cor }
      ],
      specsExtras: [
        { label: 'Categoria', value: categoria },
        { label: 'Ano de lançamento', value: ano },
        { label: 'Fornecedor', value: c.fornecedor?.nomeFantasia || c.fornecedor?.razaoSocial || 'ColdWheels Oficial' },
        { label: 'Condição', value: 'Novo — Lacrado' }
      ],
      subtituloCarrinho: `${escala} • ${cor}`
    };
  }

  private mapearPista(p: Pista): ProdutoDetalheView {
    const preco = Number(p.preco || 0);
    const desconto = this.calcularDesconto(p.id, 15);
    const precoOriginal = Number((preco / (1 - desconto / 100)).toFixed(2));
    const fotos = this.montarGaleria(
      this.pistaFotoService.getFotoPrincipal(p),
      this.pistaFotoService.getFotoSecundaria(p)
    );
    const marca = p.marca?.nome || 'ColdWheels Tracks';
    const colecao = p.colecao || 'Pistas & Loops';
    const pecas = p.quantidadePecas ? `${p.quantidadePecas} peças` : 'Conjunto completo';
    const idade = p.idadeMinima ? `A partir de ${p.idadeMinima} anos` : 'Livre';
    const ano = p.anoLancamento ? String(p.anoLancamento) : 'Edição Atual';

    const bullets = [
      `Conjunto oficial ${marca} da coleção ${colecao}.`,
      `Acompanha ${pecas} com encaixe rápido e alta durabilidade.`,
      `Idade recomendada: ${idade}.`,
      'Compatível com miniaturas escala 1:64 da loja ColdWheels.'
    ];

    return {
      id: p.id,
      tipo: 'PISTA',
      tipoSlug: 'pista',
      nome: p.nome,
      descricao:
        p.descricao?.trim() ||
        `Pista oficial ${p.nome} da coleção ${colecao}. Desenvolvida para manobras de alta velocidade e compatível com miniaturas ColdWheels.`,
      preco,
      precoOriginal,
      descontoPercentual: desconto,
      estoque: p.estoque ?? 0,
      categoriaNome: colecao,
      marcaNome: marca,
      fornecedorNome: p.fornecedor?.nomeFantasia || p.fornecedor?.razaoSocial || null,
      imagens: fotos,
      destaqueLabel: 'Coleção',
      destaqueValor: colecao,
      corHex: null,
      bullets,
      specsPrincipais: [
        { label: 'Marca', value: marca },
        { label: 'Coleção', value: colecao },
        { label: 'Quantidade de peças', value: pecas },
        { label: 'Idade mínima recomendada', value: idade }
      ],
      specsExtras: [
        { label: 'Ano de lançamento', value: ano },
        { label: 'Fornecedor', value: p.fornecedor?.nomeFantasia || p.fornecedor?.razaoSocial || 'ColdWheels Oficial' },
        { label: 'Compatibilidade', value: 'Miniaturas 1:64' },
        { label: 'Condição', value: 'Novo — Na caixa' }
      ],
      subtituloCarrinho: `${colecao} • ${pecas}`
    };
  }

  private carregarRelacionadosCarros(idAtual: number): void {
    this.carrinhoService
      .findAllSemPaginacao()
      .pipe(catchError(() => of([] as Carrinho[])))
      .subscribe((lista) => {
        const outros = lista
          .filter((c) => c.id !== idAtual)
          .slice(0, 4)
          .map((c) => {
            const preco = Number(c.preco || 0);
            const desc = this.calcularDesconto(c.id, 18);
            return {
              id: c.id,
              tipoSlug: 'carro' as const,
              nome: c.nome,
              preco,
              precoOriginal: Number((preco / (1 - desc / 100)).toFixed(2)),
              descontoPercentual: desc,
              imagemUrl: this.carrinhoFotoService.getFotoPrincipal(c) || '/assets/showcase/carro-porsche.png',
              categoriaNome: c.categoria?.nome || 'Die-Cast'
            };
          });
        this.relacionados.set(outros);
      });
  }

  private carregarRelacionadosPistas(idAtual: number): void {
    this.pistaService
      .findAll()
      .pipe(catchError(() => of([] as Pista[])))
      .subscribe((lista) => {
        const outros = lista
          .filter((p) => p.id !== idAtual)
          .slice(0, 4)
          .map((p) => {
            const preco = Number(p.preco || 0);
            const desc = this.calcularDesconto(p.id, 15);
            return {
              id: p.id,
              tipoSlug: 'pista' as const,
              nome: p.nome,
              preco,
              precoOriginal: Number((preco / (1 - desc / 100)).toFixed(2)),
              descontoPercentual: desc,
              imagemUrl: this.pistaFotoService.getFotoPrincipal(p) || '/assets/showcase/pista-loop.png',
              categoriaNome: p.colecao || 'Pistas'
            };
          });
        this.relacionados.set(outros);
      });
  }

  private montarGaleria(principal: string | null, secundaria: string | null): string[] {
    const lista: string[] = [];
    if (principal) lista.push(principal);
    if (secundaria && secundaria !== principal) lista.push(secundaria);
    if (lista.length === 0) lista.push('/assets/showcase/carro-porsche.png');
    return lista;
  }

  private resolverCorHex(cor: string): string | null {
    const norm = cor
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    for (const [chave, hex] of Object.entries(COR_MAP)) {
      if (norm.includes(chave)) return hex;
    }
    return '#0284c7';
  }

  private calcularDesconto(id: number, base: number): number {
    return base + ((id * 7) % 10);
  }

  selecionarImagem(idx: number): void {
    this.imagemAtivaIndex.set(idx);
  }

  alterarQuantidadeSelecionada(valor: string): void {
    const n = Number(valor);
    if (Number.isFinite(n) && n >= 1) {
      this.quantidade.set(n);
    }
  }

  alternarFavorito(): void {
    const p = this.produto();
    if (!p) return;
    const salvo = this.consumer.toggleFavorito(p.tipoSlug, p.id);
    this.ui.mostrarToast(
      salvo ? 'Produto salvo nos seus favoritos!' : 'Removido dos favoritos.',
      'info'
    );
  }

  simularFreteCep(): void {
    const p = this.produto();
    const digits = this.cepSimulacao.replace(/\D/g, '');
    if (!p || digits.length < 8) {
      this.ui.mostrarToast('Informe um CEP válido com 8 dígitos.', 'aviso');
      return;
    }
    this.opcoesFrete.set(this.consumer.simularFrete(digits, p.preco * this.quantidade()));
    this.viaCep.consultar(digits).pipe(catchError(() => of(null))).subscribe((res) => {
      if (res && !res.erro && res.localidade) {
        this.cidadeCep.set(`${res.localidade} - ${res.uf}`);
      } else {
        this.cidadeCep.set(`CEP ${digits.slice(0, 5)}-${digits.slice(5)}`);
      }
    });
  }

  enviarAviseMe(): void {
    if (!this.emailAviseMe.trim()) return;
    this.aviseMeEnviado.set(true);
    this.ui.mostrarToast('Aviso cadastrado! Você será notificado quando voltar ao estoque.', 'sucesso');
  }

  enviarAvaliacao(): void {
    const p = this.produto();
    if (!p || !this.comentarioNovaAvaliacao.trim()) return;
    this.consumer.adicionarAvaliacao({
      produtoKey: `${p.tipoSlug}-${p.id}`,
      autor: this.auth.usuarioAtual()?.nome || 'Colecionador ColdWheels',
      nota: this.notaNovaAvaliacao,
      titulo: this.tituloNovaAvaliacao.trim() || 'Excelente produto',
      comentario: this.comentarioNovaAvaliacao.trim(),
      compraVerificada: this.auth.autenticado()
    });
    this.tituloNovaAvaliacao = '';
    this.comentarioNovaAvaliacao = '';
    this.notaNovaAvaliacao = 5;
    this.ui.mostrarToast('Avaliação publicada com sucesso!', 'sucesso');
  }

  compartilhar(): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href).then(
        () => this.mostrarToast('Link do produto copiado!'),
        () => this.mostrarToast('Não foi possível copiar o link.')
      );
    }
  }

  adicionarAoCarrinho(abrirDrawer = false): void {
    const p = this.produto();
    if (!p || p.estoque <= 0) return;

    this.auth.exigirLogin(this.i18n.t().toasts.exigirLogin, () => {
      this.cart.adicionar(
        {
          id: p.id,
          tipo: p.tipo,
          nome: p.nome,
          preco: p.preco,
          precoOriginal: p.precoOriginal,
          imagemUrl: p.imagens[0] || '',
          subtitulo: p.subtituloCarrinho
        },
        this.quantidade()
      );
      if (abrirDrawer) {
        void this.router.navigate(['/loja/checkout']);
      } else {
        this.modalAdicionadoAberto.set(true);
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    });
  }

  comprarAgora(): void {
    this.adicionarAoCarrinho(true);
  }

  abrirRelacionado(item: ProdutoRelacionado): void {
    void this.router.navigate(['/loja/produto', item.tipoSlug, item.id]);
  }

  onBuscaChange(termo: string): void {
    this.termoBusca.set(termo);
  }

  onNavegarSecao(secao: string): void {
    if (secao === 'carros') {
      void this.router.navigate(['/loja/carros']);
      return;
    }
    if (secao === 'pistas') {
      void this.router.navigate(['/loja/pistas']);
      return;
    }
    void this.router.navigate(['/'], { fragment: secao });
  }

  abrirCarrinho(): void {
    this.carrinhoAberto.set(true);
  }

  fecharCarrinho(): void {
    this.carrinhoAberto.set(false);
  }

  finalizarCompraDemo(): void {
    this.auth.exigirLogin(this.i18n.t().toasts.exigirLogin, () => {
      this.mostrarToast(this.i18n.t().toasts.pedidoEncaminhado);
      this.carrinhoAberto.set(false);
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
