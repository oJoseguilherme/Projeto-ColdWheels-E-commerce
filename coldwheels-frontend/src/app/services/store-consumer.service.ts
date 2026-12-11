import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, tap } from 'rxjs';

import { Carrinho } from '../models/carrinho.model';
import { Categoria } from '../models/categoria.model';
import { Pista } from '../models/pista.model';
import { CarrinhoFotoService } from './carrinho-foto.service';
import { CarrinhoService } from './carrinho.service';
import { CategoriaService } from './categoria.service';
import { PistaFotoService } from './pista-foto.service';
import { PistaService } from './pista.service';

export interface ProdutoLoja {
  id: number;
  tipo: 'CARRINHO' | 'PISTA';
  tipoSlug: 'carro' | 'pista';
  nome: string;
  descricao: string;
  preco: number;
  precoOriginal: number;
  descontoPercentual: number;
  imagemUrl: string;
  imagemSecundariaUrl: string | null;
  categoriaSlug: string;
  categoriaNome: string;
  subcategoriaSlug: string;
  subcategoriaNome: string;
  colecao: string;
  marca: string;
  cor: string;
  escalaOuPecas: string;
  ano: number;
  estoque: number;
  avaliacao: number;
  totalAvaliacoes: number;
  vendidos: number;
  lancamento: boolean;
  maisVendido: boolean;
  emOferta: boolean;
  subtitulo: string;
}

export interface EnderecoCliente {
  id: string;
  apelido: string;
  destinatario: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string;
  bairro: string;
  cidade: string;
  uf: string;
  padrao: boolean;
}

export interface CartaoSalvoSimulado {
  id: string;
  bandeira: 'Visa' | 'Mastercard' | 'Elo' | 'Amex';
  ultimosDigitos: string;
  titular: string;
  validade: string;
  padrao: boolean;
}

export interface OpcaoFrete {
  id: 'economico' | 'expresso' | 'full';
  nome: string;
  prazo: string;
  valor: number;
  descricao: string;
}

export interface CupomDesconto {
  codigo: string;
  descricao: string;
  percentual?: number;
  freteGratis?: boolean;
}

export type StatusPedido =
  | 'AGUARDANDO_PAGAMENTO'
  | 'PAGAMENTO_APROVADO'
  | 'EM_PREPARACAO'
  | 'ENVIADO'
  | 'EM_TRANSPORTE'
  | 'SAIU_PARA_ENTREGA'
  | 'ENTREGUE'
  | 'CANCELADO'
  | 'PROBLEMA_ENTREGA';

export interface ItemPedidoCliente {
  id: number;
  tipo: 'CARRINHO' | 'PISTA';
  tipoSlug: 'carro' | 'pista';
  nome: string;
  imagemUrl: string;
  quantidade: number;
  precoUnitario: number;
}

export interface EventoRastreio {
  data: string;
  local: string;
  titulo: string;
  descricao: string;
}

export interface PedidoCliente {
  id: string;
  numero: string;
  data: string;
  status: StatusPedido;
  formaPagamento: 'PIX' | 'CARTAO' | 'BOLETO';
  parcelas?: number;
  subtotal: number;
  desconto: number;
  frete: number;
  total: number;
  endereco: EnderecoCliente;
  modalidadeEntrega: string;
  codigoRastreio: string;
  previsaoEntrega: string;
  notaFiscalNumero: string;
  chaveNfe: string;
  itens: ItemPedidoCliente[];
  rastreio: EventoRastreio[];
}

export type TipoSolicitacaoPosVenda = 'CANCELAMENTO' | 'TROCA' | 'DEVOLUCAO' | 'REEMBOLSO';

export interface SolicitacaoPosVenda {
  id: string;
  protocolo: string;
  pedidoId: string;
  pedidoNumero: string;
  tipo: TipoSolicitacaoPosVenda;
  motivo: string;
  descricao: string;
  status: 'ABERTA' | 'EM_ANALISE' | 'APROVADA' | 'CONCLUIDA';
  dataAbertura: string;
  evidencias: string[];
  valorReembolso?: number;
}

export interface AvaliacaoProduto {
  id: string;
  produtoKey: string;
  autor: string;
  nota: number;
  titulo: string;
  comentario: string;
  data: string;
  compraVerificada: boolean;
}

export interface NotificacaoCliente {
  id: string;
  titulo: string;
  mensagem: string;
  data: string;
  lida: boolean;
  tipo: 'pedido' | 'oferta' | 'conta';
  rota?: string;
}

export interface PreferenciasComunicacao {
  emailOfertas: boolean;
  emailPedidos: boolean;
  whatsappPedidos: boolean;
  pushNovidades: boolean;
}

export interface PreferenciasCookies {
  essenciais: boolean;
  desempenho: boolean;
  personalizacao: boolean;
  marketing: boolean;
}

export const STATUS_PEDIDO_INFO: Record<
  StatusPedido,
  { label: string; cor: string; bg: string; icone: string; etapa: number }
> = {
  AGUARDANDO_PAGAMENTO: { label: 'Aguardando pagamento', cor: '#b45309', bg: '#fef3c7', icone: 'schedule', etapa: 1 },
  PAGAMENTO_APROVADO: { label: 'Pagamento aprovado', cor: '#047857', bg: '#d1fae5', icone: 'check_circle', etapa: 2 },
  EM_PREPARACAO: { label: 'Pedido em preparação', cor: '#0369a1', bg: '#e0f2fe', icone: 'inventory_2', etapa: 3 },
  ENVIADO: { label: 'Pedido enviado', cor: '#0284c7', bg: '#e0f2fe', icone: 'outbound', etapa: 4 },
  EM_TRANSPORTE: { label: 'Pedido em transporte', cor: '#1d4ed8', bg: '#dbeafe', icone: 'local_shipping', etapa: 5 },
  SAIU_PARA_ENTREGA: { label: 'Saiu para entrega', cor: '#0f766e', bg: '#ccfbf1', icone: 'delivery_dining', etapa: 6 },
  ENTREGUE: { label: 'Pedido entregue', cor: '#15803d', bg: '#dcfce7', icone: 'verified', etapa: 7 },
  CANCELADO: { label: 'Pedido cancelado', cor: '#b91c1c', bg: '#fee2e2', icone: 'cancel', etapa: 0 },
  PROBLEMA_ENTREGA: { label: 'Problema na entrega', cor: '#c2410c', bg: '#ffedd5', icone: 'report_problem', etapa: 5 }
};

const CUPONS_DISPONIVEIS: CupomDesconto[] = [
  { codigo: 'JANIOPHP', descricao: '60% de desconto exclusivo ColdWheels', percentual: 60 },
  { codigo: 'COLD10', descricao: '10% de desconto em toda a loja', percentual: 10 },
  { codigo: 'GELO15', descricao: '15% OFF na campanha 12/12', percentual: 15 },
  { codigo: 'FRETEGRATIS', descricao: 'Frete grátis em qualquer modalidade', freteGratis: true }
];

const KEY_FAVS = 'cw_consumer_favoritos';
const KEY_RECENTES = 'cw_consumer_recentes';
const KEY_ENDERECOS = 'cw_consumer_enderecos';
const KEY_CARTOES = 'cw_consumer_cartoes';
const KEY_PEDIDOS = 'cw_consumer_pedidos';
const KEY_POSVENDA = 'cw_consumer_posvenda';
const KEY_AVALIACOES = 'cw_consumer_avaliacoes';
const KEY_NOTIFS = 'cw_consumer_notificacoes';
const KEY_PREF_COM = 'cw_consumer_pref_com';
const KEY_PREF_COOKIES = 'cw_consumer_pref_cookies';

function slugify(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

@Injectable({ providedIn: 'root' })
export class StoreConsumerService {
  private readonly carrinhoService = inject(CarrinhoService);
  private readonly pistaService = inject(PistaService);
  private readonly categoriaService = inject(CategoriaService);
  private readonly carrinhoFotoService = inject(CarrinhoFotoService);
  private readonly pistaFotoService = inject(PistaFotoService);

  readonly produtos = signal<ProdutoLoja[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly catalogoCarregado = signal(false);
  readonly carregandoCatalogo = signal(false);

  readonly favoritosKeys = signal<string[]>(this.ler(KEY_FAVS, ['carro-1', 'pista-1']));
  readonly recentesKeys = signal<string[]>(this.ler(KEY_RECENTES, []));
  readonly cupomAtivo = signal<CupomDesconto | null>(null);
  readonly cepFrete = signal<string>('');
  readonly freteSelecionado = signal<OpcaoFrete | null>(null);

  readonly enderecos = signal<EnderecoCliente[]>(this.ler(KEY_ENDERECOS, this.enderecosIniciais()));
  readonly cartoes = signal<CartaoSalvoSimulado[]>(this.ler(KEY_CARTOES, this.cartoesIniciais()));
  readonly pedidos = signal<PedidoCliente[]>(this.ler(KEY_PEDIDOS, this.pedidosIniciais()));
  readonly solicitacoes = signal<SolicitacaoPosVenda[]>(this.ler(KEY_POSVENDA, this.solicitacoesIniciais()));
  readonly avaliacoes = signal<AvaliacaoProduto[]>(this.ler(KEY_AVALIACOES, this.avaliacoesIniciais()));
  readonly notificacoes = signal<NotificacaoCliente[]>(this.ler(KEY_NOTIFS, this.notificacoesIniciais()));
  readonly preferenciasComunicacao = signal<PreferenciasComunicacao>(
    this.ler(KEY_PREF_COM, {
      emailOfertas: true,
      emailPedidos: true,
      whatsappPedidos: true,
      pushNovidades: false
    })
  );
  readonly preferenciasCookies = signal<PreferenciasCookies>(
    this.ler(KEY_PREF_COOKIES, {
      essenciais: true,
      desempenho: true,
      personalizacao: true,
      marketing: false
    })
  );

  readonly totalNotificacoesNaoLidas = computed(
    () => this.notificacoes().filter((n) => !n.lida).length
  );

  readonly favoritosProdutos = computed(() => {
    const keys = new Set(this.favoritosKeys());
    return this.produtos().filter((p) => keys.has(`${p.tipoSlug}-${p.id}`));
  });

  readonly recentesProdutos = computed(() => {
    const mapa = new Map(this.produtos().map((p) => [`${p.tipoSlug}-${p.id}`, p]));
    return this.recentesKeys()
      .map((k) => mapa.get(k))
      .filter((p): p is ProdutoLoja => Boolean(p));
  });

  carregarCatalogo(forcar = false): Observable<ProdutoLoja[]> {
    if (this.catalogoCarregado() && !forcar) {
      return of(this.produtos());
    }
    this.carregandoCatalogo.set(true);

    return forkJoin({
      carrinhos: this.carrinhoService.findAllSemPaginacao().pipe(catchError(() => of([] as Carrinho[]))),
      pistas: this.pistaService.findAll().pipe(catchError(() => of([] as Pista[]))),
      categorias: this.categoriaService.findAll().pipe(catchError(() => of([] as Categoria[])))
    }).pipe(
      map(({ carrinhos, pistas, categorias }) => {
        this.categorias.set(categorias);
        const carrosMapped: ProdutoLoja[] = carrinhos.map((c, idx) => {
          const preco = Number(c.preco || 0);
          const desc = 12 + ((c.id * 7) % 15);
          const catNome = c.categoria?.nome || 'Esportivos Die-Cast';
          const marcaNome = c.marca?.nome || 'ColdWheels';
          return {
            id: c.id,
            tipo: 'CARRINHO',
            tipoSlug: 'carro',
            nome: c.nome,
            descricao:
              c.descricao?.trim() ||
              `Miniatura die-cast ${c.nome} em escala ${c.escala || '1:64'}, acabamento ${c.cor || 'especial'}.`,
            preco,
            precoOriginal: Number((preco / (1 - desc / 100)).toFixed(2)),
            descontoPercentual: desc,
            imagemUrl: this.carrinhoFotoService.getFotoPrincipal(c) || '/assets/showcase/carro-porsche.png',
            imagemSecundariaUrl: this.carrinhoFotoService.getFotoSecundaria(c),
            categoriaSlug: slugify(catNome),
            categoriaNome: catNome,
            subcategoriaSlug: slugify(c.escala || '1-64'),
            subcategoriaNome: `Escala ${c.escala || '1:64'}`,
            colecao: idx % 2 === 0 ? 'Série Glacial 12/12' : 'Garagem Premium',
            marca: marcaNome,
            cor: c.cor || 'Azul Gelo',
            escalaOuPecas: c.escala || '1:64',
            ano: c.anoLancamento || 2025,
            estoque: c.estoque ?? 5,
            avaliacao: Number((4.6 + ((c.id % 4) * 0.1)).toFixed(1)),
            totalAvaliacoes: 18 + (c.id * 9) % 80,
            vendidos: 45 + (c.id * 17) % 210,
            lancamento: (c.anoLancamento || 2025) >= 2024 || idx < 4,
            maisVendido: idx % 2 === 0,
            emOferta: desc >= 16,
            subtitulo: `${c.escala || '1:64'} • ${c.cor || 'Especial'}`
          };
        });

        const pistasMapped: ProdutoLoja[] = pistas.map((p, idx) => {
          const preco = Number(p.preco || 0);
          const desc = 10 + ((p.id * 5) % 14);
          const colNome = p.colecao || 'Pistas & Loops';
          const marcaNome = p.marca?.nome || 'ColdWheels Tracks';
          return {
            id: p.id,
            tipo: 'PISTA',
            tipoSlug: 'pista',
            nome: p.nome,
            descricao:
              p.descricao?.trim() ||
              `Pista oficial ${p.nome} da coleção ${colNome}, com ${p.quantidadePecas || 18} peças de encaixe rápido.`,
            preco,
            precoOriginal: Number((preco / (1 - desc / 100)).toFixed(2)),
            descontoPercentual: desc,
            imagemUrl: this.pistaFotoService.getFotoPrincipal(p) || '/assets/showcase/pista-loop.png',
            imagemSecundariaUrl: this.pistaFotoService.getFotoSecundaria(p),
            categoriaSlug: 'pistas-e-loops',
            categoriaNome: 'Pistas & Loops',
            subcategoriaSlug: slugify(colNome),
            subcategoriaNome: colNome,
            colecao: colNome,
            marca: marcaNome,
            cor: 'Azul Gelo',
            escalaOuPecas: `${p.quantidadePecas || 18} peças`,
            ano: p.anoLancamento || 2025,
            estoque: p.estoque ?? 4,
            avaliacao: Number((4.7 + ((p.id % 3) * 0.1)).toFixed(1)),
            totalAvaliacoes: 14 + (p.id * 11) % 60,
            vendidos: 32 + (p.id * 13) % 140,
            lancamento: idx < 3,
            maisVendido: idx % 2 === 0,
            emOferta: desc >= 14,
            subtitulo: `${colNome} • ${p.quantidadePecas || 18} peças`
          };
        });

        return [...carrosMapped, ...pistasMapped];
      }),
      tap((todos) => {
        this.produtos.set(todos);
        this.catalogoCarregado.set(true);
        this.carregandoCatalogo.set(false);
      })
    );
  }

  isFavorito(tipoSlug: 'carro' | 'pista', id: number): boolean {
    return this.favoritosKeys().includes(`${tipoSlug}-${id}`);
  }

  toggleFavorito(tipoSlug: 'carro' | 'pista', id: number): boolean {
    const key = `${tipoSlug}-${id}`;
    const existe = this.favoritosKeys().includes(key);
    const nova = existe
      ? this.favoritosKeys().filter((k) => k !== key)
      : [key, ...this.favoritosKeys()];
    this.favoritosKeys.set(nova);
    this.salvar(KEY_FAVS, nova);
    return !existe;
  }

  registrarVisualizacao(tipoSlug: 'carro' | 'pista', id: number): void {
    const key = `${tipoSlug}-${id}`;
    const nova = [key, ...this.recentesKeys().filter((k) => k !== key)].slice(0, 16);
    this.recentesKeys.set(nova);
    this.salvar(KEY_RECENTES, nova);
  }

  aplicarCupom(codigo: string): { ok: boolean; mensagem: string } {
    const limpo = codigo.trim().toUpperCase();
    const encontrado = CUPONS_DISPONIVEIS.find((c) => c.codigo === limpo);
    if (!encontrado) {
      return { ok: false, mensagem: 'Cupom inválido ou expirado. Verifique o código e tente novamente.' };
    }
    this.cupomAtivo.set(encontrado);
    return { ok: true, mensagem: `Cupom ${encontrado.codigo} aplicado: ${encontrado.descricao}` };
  }

  removerCupom(): void {
    this.cupomAtivo.set(null);
  }

  simularFrete(cep: string, subtotal: number): OpcaoFrete[] {
    const digits = cep.replace(/\D/g, '');
    this.cepFrete.set(digits);
    const regioes = Number(digits.charAt(0) || '7');
    const fator = regioes <= 3 ? 0 : regioes <= 6 ? 4 : 7;
    const cupomGratis = Boolean(this.cupomAtivo()?.freteGratis) || subtotal >= 249;

    return [
      {
        id: 'economico',
        nome: 'Entrega Econômica ColdWheels',
        prazo: `${5 + Math.floor(fator / 2)} a ${8 + Math.floor(fator / 2)} dias úteis`,
        valor: cupomGratis ? 0 : 14.9 + fator,
        descricao: cupomGratis ? 'Frete grátis aplicado para seu pedido' : 'Envio rastreado com embalagem reforçada'
      },
      {
        id: 'expresso',
        nome: 'Entrega Expressa',
        prazo: `${2 + Math.floor(fator / 3)} a ${4 + Math.floor(fator / 3)} dias úteis`,
        valor: cupomGratis ? 9.9 : 26.9 + fator,
        descricao: 'Prioridade na expedição e entrega aérea'
      },
      {
        id: 'full',
        nome: 'ColdWheels Full ⚡',
        prazo: 'Chega em até 2 dias úteis',
        valor: cupomGratis ? 0 : 19.9 + fator,
        descricao: 'Sai direto do centro de distribuição ColdWheels'
      }
    ];
  }

  // Endereços
  salvarEndereco(endereco: Omit<EnderecoCliente, 'id'>, idEdicao?: string): EnderecoCliente {
    let lista = [...this.enderecos()];
    if (endereco.padrao) {
      lista = lista.map((e) => ({ ...e, padrao: false }));
    }
    let salvo: EnderecoCliente;
    if (idEdicao) {
      salvo = { ...endereco, id: idEdicao };
      lista = lista.map((e) => (e.id === idEdicao ? salvo : e));
    } else {
      salvo = { ...endereco, id: `end-${Date.now()}` };
      lista = [salvo, ...lista];
    }
    if (!lista.some((e) => e.padrao) && lista.length > 0) {
      lista[0] = { ...lista[0], padrao: true };
    }
    this.enderecos.set(lista);
    this.salvar(KEY_ENDERECOS, lista);
    return salvo;
  }

  definirEnderecoPadrao(id: string): void {
    const lista = this.enderecos().map((e) => ({ ...e, padrao: e.id === id }));
    this.enderecos.set(lista);
    this.salvar(KEY_ENDERECOS, lista);
  }

  removerEndereco(id: string): void {
    let lista = this.enderecos().filter((e) => e.id !== id);
    if (!lista.some((e) => e.padrao) && lista.length > 0) {
      lista[0] = { ...lista[0], padrao: true };
    }
    this.enderecos.set(lista);
    this.salvar(KEY_ENDERECOS, lista);
  }

  // Cartões mascarados (nunca persiste número completo nem CVV)
  adicionarCartaoSimulado(dados: {
    bandeira: CartaoSalvoSimulado['bandeira'];
    ultimosDigitos: string;
    titular: string;
    validade: string;
  }): void {
    const novo: CartaoSalvoSimulado = {
      id: `card-${Date.now()}`,
      ...dados,
      padrao: this.cartoes().length === 0
    };
    const lista = [novo, ...this.cartoes()];
    this.cartoes.set(lista);
    this.salvar(KEY_CARTOES, lista);
  }

  removerCartao(id: string): void {
    const lista = this.cartoes().filter((c) => c.id !== id);
    this.cartoes.set(lista);
    this.salvar(KEY_CARTOES, lista);
  }

  // Pedidos
  criarPedido(dados: {
    itens: ItemPedidoCliente[];
    endereco: EnderecoCliente;
    modalidadeEntrega: string;
    formaPagamento: 'PIX' | 'CARTAO' | 'BOLETO';
    parcelas?: number;
    subtotal: number;
    desconto: number;
    frete: number;
    statusInicial: StatusPedido;
  }): PedidoCliente {
    const num = `CW-${new Date().getFullYear()}-${String(Math.floor(10000 + Math.random() * 89999))}`;
    const agora = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    const novo: PedidoCliente = {
      id: num.toLowerCase(),
      numero: num,
      data: agora,
      status: dados.statusInicial,
      formaPagamento: dados.formaPagamento,
      parcelas: dados.parcelas,
      subtotal: dados.subtotal,
      desconto: dados.desconto,
      frete: dados.frete,
      total: Math.max(0, dados.subtotal - dados.desconto + dados.frete),
      endereco: dados.endereco,
      modalidadeEntrega: dados.modalidadeEntrega,
      codigoRastreio: `BR${Math.floor(100000000 + Math.random() * 899999999)}CW`,
      previsaoEntrega: 'Em até 4 dias úteis',
      notaFiscalNumero: String(Math.floor(100000 + Math.random() * 899999)),
      chaveNfe: `1726 1200 1234 5600 0199 5500 1000 ${Math.floor(1000 + Math.random() * 8999)} 1928 3746`,
      itens: dados.itens,
      rastreio: [
        {
          data: agora,
          local: 'Palmas - TO',
          titulo: 'Pedido registrado na ColdWheels',
          descricao:
            dados.statusInicial === 'PAGAMENTO_APROVADO'
              ? 'Pagamento confirmado e pedido encaminhado para separação.'
              : 'Aguardando confirmação do pagamento.'
        }
      ]
    };

    const lista = [novo, ...this.pedidos()];
    this.pedidos.set(lista);
    this.salvar(KEY_PEDIDOS, lista);
    this.adicionarNotificacao({
      titulo: `Pedido ${novo.numero} criado`,
      mensagem: `Status atual: ${STATUS_PEDIDO_INFO[novo.status].label}.`,
      tipo: 'pedido',
      rota: `/meus-pedidos/${novo.id}`
    });
    return novo;
  }

  buscarPedido(id: string): PedidoCliente | undefined {
    return this.pedidos().find((p) => p.id === id || p.numero === id);
  }

  atualizarStatusPedido(id: string, novoStatus: StatusPedido, nota?: string): void {
    const agora = new Date().toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
    const lista = this.pedidos().map((p) => {
      if (p.id !== id) return p;
      return {
        ...p,
        status: novoStatus,
        rastreio: [
          {
            data: agora,
            local: `${p.endereco.cidade} - ${p.endereco.uf}`,
            titulo: STATUS_PEDIDO_INFO[novoStatus].label,
            descricao: nota || 'Atualização registrada no acompanhamento do pedido.'
          },
          ...p.rastreio
        ]
      };
    });
    this.pedidos.set(lista);
    this.salvar(KEY_PEDIDOS, lista);
  }

  // Pós-venda
  criarSolicitacaoPosVenda(dados: {
    pedidoId: string;
    pedidoNumero: string;
    tipo: TipoSolicitacaoPosVenda;
    motivo: string;
    descricao: string;
    evidencias: string[];
    valorReembolso?: number;
  }): SolicitacaoPosVenda {
    const nova: SolicitacaoPosVenda = {
      id: `pv-${Date.now()}`,
      protocolo: `PV-${Math.floor(100000 + Math.random() * 899999)}`,
      ...dados,
      status: dados.tipo === 'CANCELAMENTO' ? 'CONCLUIDA' : 'EM_ANALISE',
      dataAbertura: new Date().toLocaleDateString('pt-BR')
    };
    const lista = [nova, ...this.solicitacoes()];
    this.solicitacoes.set(lista);
    this.salvar(KEY_POSVENDA, lista);
    if (dados.tipo === 'CANCELAMENTO') {
      this.atualizarStatusPedido(dados.pedidoId, 'CANCELADO', `Cancelamento solicitado (${nova.protocolo}).`);
    }
    return nova;
  }

  // Avaliações
  avaliacoesDoProduto(tipoSlug: 'carro' | 'pista', id: number): AvaliacaoProduto[] {
    const key = `${tipoSlug}-${id}`;
    const especificas = this.avaliacoes().filter((a) => a.produtoKey === key);
    if (especificas.length > 0) return especificas;
    return this.avaliacoes().filter((a) => a.produtoKey === 'default');
  }

  adicionarAvaliacao(dados: Omit<AvaliacaoProduto, 'id' | 'data'>): void {
    const nova: AvaliacaoProduto = {
      ...dados,
      id: `av-${Date.now()}`,
      data: new Date().toLocaleDateString('pt-BR')
    };
    const lista = [nova, ...this.avaliacoes()];
    this.avaliacoes.set(lista);
    this.salvar(KEY_AVALIACOES, lista);
  }

  // Notificações e Preferências
  adicionarNotificacao(dados: Omit<NotificacaoCliente, 'id' | 'data' | 'lida'>): void {
    const nova: NotificacaoCliente = {
      ...dados,
      id: `not-${Date.now()}`,
      data: 'Agora',
      lida: false
    };
    const lista = [nova, ...this.notificacoes()];
    this.notificacoes.set(lista);
    this.salvar(KEY_NOTIFS, lista);
  }

  marcarNotificacaoLida(id: string): void {
    const lista = this.notificacoes().map((n) => (n.id === id ? { ...n, lida: true } : n));
    this.notificacoes.set(lista);
    this.salvar(KEY_NOTIFS, lista);
  }

  marcarTodasNotificacoesLidas(): void {
    const lista = this.notificacoes().map((n) => ({ ...n, lida: true }));
    this.notificacoes.set(lista);
    this.salvar(KEY_NOTIFS, lista);
  }

  salvarPreferenciasComunicacao(prefs: PreferenciasComunicacao): void {
    this.preferenciasComunicacao.set(prefs);
    this.salvar(KEY_PREF_COM, prefs);
  }

  salvarPreferenciasCookies(prefs: PreferenciasCookies): void {
    this.preferenciasCookies.set({ ...prefs, essenciais: true });
    this.salvar(KEY_PREF_COOKIES, { ...prefs, essenciais: true });
  }

  private ler<T>(chave: string, fallback: T): T {
    if (typeof localStorage === 'undefined') return fallback;
    try {
      const raw = localStorage.getItem(chave);
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  }

  private salvar(chave: string, valor: unknown): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      // ignora quota
    }
  }

  private enderecosIniciais(): EnderecoCliente[] {
    return [
      {
        id: 'end-1',
        apelido: 'Casa',
        destinatario: 'Cliente ColdWheels',
        cep: '77001-090',
        logradouro: 'Quadra 108 Norte, Alameda 10',
        numero: '24',
        complemento: 'Casa 02',
        bairro: 'Plano Diretor Norte',
        cidade: 'Palmas',
        uf: 'TO',
        padrao: true
      },
      {
        id: 'end-2',
        apelido: 'Trabalho',
        destinatario: 'Cliente ColdWheels',
        cep: '77020-020',
        logradouro: 'Av. JK, Bloco B',
        numero: '410',
        complemento: 'Sala 305',
        bairro: 'Centro',
        cidade: 'Palmas',
        uf: 'TO',
        padrao: false
      }
    ];
  }

  private cartoesIniciais(): CartaoSalvoSimulado[] {
    return [
      {
        id: 'card-1',
        bandeira: 'Mastercard',
        ultimosDigitos: '4821',
        titular: 'CLIENTE COLDWHEELS',
        validade: '09/2029',
        padrao: true
      }
    ];
  }

  private pedidosIniciais(): PedidoCliente[] {
    const end = this.enderecosIniciais()[0];
    const baseItemCarro: ItemPedidoCliente = {
      id: 1,
      tipo: 'CARRINHO',
      tipoSlug: 'carro',
      nome: 'Porsche 930 RWB Ice Edition',
      imagemUrl: '/assets/showcase/carro-porsche.png',
      quantidade: 1,
      precoUnitario: 149.9
    };
    const baseItemPista: ItemPedidoCliente = {
      id: 1,
      tipo: 'PISTA',
      tipoSlug: 'pista',
      nome: 'Pista Loop Campeonato Glacial',
      imagemUrl: '/assets/showcase/pista-loop.png',
      quantidade: 1,
      precoUnitario: 289.9
    };

    const modelos: { num: string; data: string; status: StatusPedido; pg: 'PIX' | 'CARTAO' | 'BOLETO'; itens: ItemPedidoCliente[] }[] = [
      { num: 'CW-2026-90124', data: '11/12/2026 09:40', status: 'SAIU_PARA_ENTREGA', pg: 'PIX', itens: [baseItemCarro, baseItemPista] },
      { num: 'CW-2026-89811', data: '09/12/2026 18:15', status: 'ENTREGUE', pg: 'CARTAO', itens: [baseItemCarro] },
      { num: 'CW-2026-89702', data: '08/12/2026 14:22', status: 'AGUARDANDO_PAGAMENTO', pg: 'BOLETO', itens: [baseItemPista] },
      { num: 'CW-2026-89650', data: '07/12/2026 11:05', status: 'EM_TRANSPORTE', pg: 'CARTAO', itens: [baseItemCarro] },
      { num: 'CW-2026-89510', data: '06/12/2026 16:40', status: 'EM_PREPARACAO', pg: 'PIX', itens: [baseItemPista] },
      { num: 'CW-2026-89401', data: '05/12/2026 10:12', status: 'PAGAMENTO_APROVADO', pg: 'PIX', itens: [baseItemCarro] },
      { num: 'CW-2026-89320', data: '03/12/2026 13:55', status: 'ENVIADO', pg: 'CARTAO', itens: [baseItemPista] },
      { num: 'CW-2026-89112', data: '01/12/2026 17:30', status: 'PROBLEMA_ENTREGA', pg: 'CARTAO', itens: [baseItemCarro] },
      { num: 'CW-2026-88900', data: '28/11/2026 08:20', status: 'CANCELADO', pg: 'BOLETO', itens: [baseItemPista] }
    ];

    return modelos.map((m, i) => {
      const subtotal = m.itens.reduce((acc, it) => acc + it.precoUnitario * it.quantidade, 0);
      return {
        id: m.num.toLowerCase(),
        numero: m.num,
        data: m.data,
        status: m.status,
        formaPagamento: m.pg,
        parcelas: m.pg === 'CARTAO' ? 3 : 1,
        subtotal,
        desconto: 0,
        frete: 0,
        total: subtotal,
        endereco: end,
        modalidadeEntrega: 'ColdWheels Full ⚡',
        codigoRastreio: `BR8472910${10 + i}CW`,
        previsaoEntrega: '12/12/2026',
        notaFiscalNumero: `000412${80 + i}`,
        chaveNfe: `1726 1200 4455 6600 0199 5500 1000 0412 ${80 + i}19 2837`,
        itens: m.itens,
        rastreio: [
          {
            data: m.data,
            local: 'Palmas - TO',
            titulo: STATUS_PEDIDO_INFO[m.status].label,
            descricao: 'Movimentação atualizada pela transportadora parceira ColdWheels.'
          },
          {
            data: m.data,
            local: 'CD ColdWheels — Goiânia - GO',
            titulo: 'Pedido expedido com embalagem colecionador',
            descricao: 'Objeto conferido e despachado para a unidade de destino.'
          }
        ]
      };
    });
  }

  private solicitacoesIniciais(): SolicitacaoPosVenda[] {
    return [
      {
        id: 'pv-1',
        protocolo: 'PV-482910',
        pedidoId: 'cw-2026-89811',
        pedidoNumero: 'CW-2026-89811',
        tipo: 'TROCA',
        motivo: 'Embalagem externa amassada no transporte',
        descricao: 'Solicito troca por unidade com blister intacto para coleção.',
        status: 'EM_ANALISE',
        dataAbertura: '10/12/2026',
        evidencias: []
      }
    ];
  }

  private avaliacoesIniciais(): AvaliacaoProduto[] {
    return [
      {
        id: 'av-1',
        produtoKey: 'default',
        autor: 'Lucas Mendes',
        nota: 5,
        titulo: 'Acabamento impecável para colecionadores',
        comentario: 'Chegou super bem embalado em caixa reforçada, pintura e detalhes fiéis às fotos!',
        data: '08/12/2026',
        compraVerificada: true
      },
      {
        id: 'av-2',
        produtoKey: 'default',
        autor: 'Mariana Costa',
        nota: 5,
        titulo: 'Entrega muito rápida pela ColdWheels',
        comentario: 'Comprei para presentear e chegou antes do prazo. Recomendo demais.',
        data: '04/12/2026',
        compraVerificada: true
      },
      {
        id: 'av-3',
        produtoKey: 'default',
        autor: 'Rafael Oliveira',
        nota: 4,
        titulo: 'Excelente custo-benefício',
        comentario: 'Produto original lacrado e muito bonito na prateleira.',
        data: '01/12/2026',
        compraVerificada: true
      }
    ];
  }

  private notificacoesIniciais(): NotificacaoCliente[] {
    return [
      {
        id: 'not-1',
        titulo: 'Seu pedido CW-2026-90124 saiu para entrega!',
        mensagem: 'O entregador já está a caminho do seu endereço em Palmas - TO.',
        data: 'Hoje, 09:45',
        lida: false,
        tipo: 'pedido',
        rota: '/meus-pedidos/cw-2026-90124'
      },
      {
        id: 'not-2',
        titulo: 'Cupom GELO15 liberado!',
        mensagem: 'Use o cupom GELO15 no carrinho para ganhar 15% OFF nas ofertas 12/12.',
        data: 'Ontem',
        lida: false,
        tipo: 'oferta',
        rota: '/loja/ofertas'
      },
      {
        id: 'not-3',
        titulo: 'Bem-vindo à ColdWheels',
        mensagem: 'Complete seus dados e endereços para um checkout em 1 clique.',
        data: '05/12/2026',
        lida: true,
        tipo: 'conta',
        rota: '/minha-conta/dados'
      }
    ];
  }
}
