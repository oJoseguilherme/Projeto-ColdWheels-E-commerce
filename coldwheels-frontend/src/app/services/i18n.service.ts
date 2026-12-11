import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type CodigoIdioma = 'pt-BR' | 'en-US' | 'es-ES' | 'fr-FR';

export interface IdiomaOpcao {
  code: CodigoIdioma;
  label: string;
  short: string;
}

export const IDIOMAS_DISPONIVEIS: readonly IdiomaOpcao[] = [
  { code: 'pt-BR', label: 'Português (BR)', short: 'PT' },
  { code: 'en-US', label: 'English', short: 'EN' },
  { code: 'es-ES', label: 'Español', short: 'ES' },
  { code: 'fr-FR', label: 'Français', short: 'FR' }
];

const LANGUAGE_STORAGE_KEY = 'coldwheels_language';

export interface TraducoesLoja {
  pageTitle: string;
  header: {
    buscarLabel: string;
    destaques: string;
    ofertas1212: string;
    hoje: string;
    carros: string;
    pistas: string;
    minhaColecao: string;
    entrarCadastrar: string;
    sair: string;
    selecionarIdioma: string;
    idiomasGrupo: string;
  };
  hero: {
    terminaEm: string;
    slides: {
      id: string;
      badgeDia: string;
      badgeNome: string;
      destaqueGrande: string;
      pillAcao: string;
      rodapeLegal: string;
      temaClasse: string;
      secaoAlvo: string;
    }[];
  };
  cards: {
    c1212Title: string;
    cupomEspecial: string;
    freteGratis: string;
    freteMaisRapido: string;
    semJuros10x: string;
    bestsellersKicker: string;
    bestsellersTitle: string;
    tracksKicker: string;
    tracksTitle: string;
    classicsKicker: string;
    classicsTitle: string;
    pixKicker: string;
    pixTitle: string;
  };
  ofertas: {
    precos: string;
    congelados: string;
    porTempo: string;
    limitado: string;
  };
  produtos: {
    em6xDe: string;
    semJuros: string;
    freteGratis: string;
    adicionarCarrinho: string;
    todas: string;
    miniaturasBadge: string;
    miniaturasTitulo: string;
    nenhumaMiniatura: string;
    limparFiltros: string;
    pistasBadge: string;
    pistasTitulo: string;
    conjuntoOficial: string;
    badgePista: string;
    pecas: string;
    pistaRadical: string;
  };
  pista: {
    chegada: string;
  };
  toasts: {
    adicionado: string;
    exigirLogin: string;
    pedidoEncaminhado: string;
  };
  rodape: {
    descricao: string;
    ofertas1212: string;
    miniaturas: string;
    pistas: string;
    areaAdmin: string;
  };
  carrinho: {
    titulo: string;
    vazioTitulo: string;
    vazioSub: string;
    subtotal: string;
    finalizar: string;
    limpar: string;
  };
  login: {
    badge: string;
    tituloEntrar: string;
    tituloCriar: string;
    abaEntrar: string;
    abaCriar: string;
    email: string;
    emailPlaceholder: string;
    senha: string;
    senhaPlaceholder: string;
    btnEntrar: string;
    btnAutenticando: string;
    nomeCompleto: string;
    nomePlaceholder: string;
    senhaMin: string;
    senhaCriarPlaceholder: string;
    confirmarSenha: string;
    confirmarPlaceholder: string;
    btnCriar: string;
    btnCriando: string;
  };
  admin: {
    visaoGeral: string;
    verLoja: string;
    produtos: string;
    estoque: string;
    fornecedores: string;
    marcas: string;
    pedidos: string;
    clientes: string;
    administradores: string;
    sair: string;
  };
}

const CATEGORIAS_MAP: Record<string, Record<CodigoIdioma, string>> = {
  superesportivos: {
    'pt-BR': 'Superesportivos',
    'en-US': 'Supercars',
    'es-ES': 'Superdeportivos',
    'fr-FR': 'Supercars'
  },
  esportivos: {
    'pt-BR': 'Esportivos',
    'en-US': 'Sports Cars',
    'es-ES': 'Deportivos',
    'fr-FR': 'Sportives'
  },
  classicos: {
    'pt-BR': 'Clássicos',
    'en-US': 'Classics',
    'es-ES': 'Clásicos',
    'fr-FR': 'Classiques'
  },
  'muscle cars': {
    'pt-BR': 'Muscle Cars',
    'en-US': 'Muscle Cars',
    'es-ES': 'Muscle Cars',
    'fr-FR': 'Muscle Cars'
  },
  jdm: {
    'pt-BR': 'JDM',
    'en-US': 'JDM',
    'es-ES': 'JDM',
    'fr-FR': 'JDM'
  },
  corrida: {
    'pt-BR': 'Corrida',
    'en-US': 'Racing',
    'es-ES': 'Carreras',
    'fr-FR': 'Course'
  },
  pistas: {
    'pt-BR': 'Pistas',
    'en-US': 'Tracks',
    'es-ES': 'Pistas',
    'fr-FR': 'Circuits'
  },
  miniaturas: {
    'pt-BR': 'Miniaturas',
    'en-US': 'Die-Cast Cars',
    'es-ES': 'Miniaturas',
    'fr-FR': 'Miniatures'
  },
  'off-road': {
    'pt-BR': 'Off-Road',
    'en-US': 'Off-Road',
    'es-ES': 'Todoterreno',
    'fr-FR': 'Tout-Terrain'
  },
  colecionaveis: {
    'pt-BR': 'Colecionáveis',
    'en-US': 'Collectibles',
    'es-ES': 'Coleccionables',
    'fr-FR': 'Collection'
  },
  luxo: {
    'pt-BR': 'Luxo',
    'en-US': 'Luxury',
    'es-ES': 'Lujo',
    'fr-FR': 'Luxe'
  },
  premium: {
    'pt-BR': 'Premium',
    'en-US': 'Premium',
    'es-ES': 'Premium',
    'fr-FR': 'Premium'
  },
  rally: {
    'pt-BR': 'Rally',
    'en-US': 'Rally',
    'es-ES': 'Rally',
    'fr-FR': 'Rallye'
  },
  drift: {
    'pt-BR': 'Drift',
    'en-US': 'Drift',
    'es-ES': 'Drift',
    'fr-FR': 'Drift'
  },
  exoticos: {
    'pt-BR': 'Exóticos',
    'en-US': 'Exotics',
    'es-ES': 'Exóticos',
    'fr-FR': 'Exotiques'
  },
  tunados: {
    'pt-BR': 'Tunados',
    'en-US': 'Tuned',
    'es-ES': 'Tuneados',
    'fr-FR': 'Tuning'
  },
  conversiveis: {
    'pt-BR': 'Conversíveis',
    'en-US': 'Convertibles',
    'es-ES': 'Descapotables',
    'fr-FR': 'Cabriolets'
  }
};

const DICIONARIO: Record<CodigoIdioma, TraducoesLoja> = {
  'pt-BR': {
    pageTitle: 'ColdWheels — Miniaturas & Pistas | Ofertas 12/12',
    header: {
      buscarLabel: 'Buscar miniaturas, pistas, marcas e muito mais...',
      destaques: 'Destaques',
      ofertas1212: 'Ofertas 12/12',
      hoje: 'HOJE',
      carros: 'Carros',
      pistas: 'Pistas',
      minhaColecao: 'Minha Coleção',
      entrarCadastrar: 'Entre ou cadastre-se',
      sair: 'Sair',
      selecionarIdioma: 'Selecionar idioma',
      idiomasGrupo: 'Idiomas disponíveis'
    },
    hero: {
      terminaEm: 'Termina em',
      slides: [
        {
          id: 'frost-1212',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: 'ATÉ 40% OFF',
          pillAcao: 'PAGANDO COM PIX',
          rodapeLegal: 'Válido para itens selecionados do catálogo ColdWheels até 12/12/2026.',
          temaClasse: 'slide-ice',
          secaoAlvo: 'ofertas-1212'
        },
        {
          id: 'pistas-turbo',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '30% OFF',
          pillAcao: 'FRETE GRÁTIS ACIMA DE R$ 199',
          rodapeLegal: 'Estoque promocional para colecionadores e pistas oficiais.',
          temaClasse: 'slide-ocean',
          secaoAlvo: 'pistas'
        },
        {
          id: 'colecao-premium',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '10x SEM JUROS',
          pillAcao: 'ENVIO PROTEGIDO',
          rodapeLegal: 'Embalagem reforçada para manter seu blister 100% intacto.',
          temaClasse: 'slide-crystal',
          secaoAlvo: 'miniaturas'
        }
      ]
    },
    cards: {
      c1212Title: 'Ofertas congelantes até 40% OFF',
      cupomEspecial: 'Cupom Especial',
      freteGratis: 'Frete Grátis',
      freteMaisRapido: 'Frete mais rápido do Brasil',
      semJuros10x: '10x sem juros',
      bestsellersKicker: 'Destaque da semana',
      bestsellersTitle: 'Mais vendidos em Miniaturas',
      tracksKicker: 'Cupom para você!',
      tracksTitle: 'Até 30% OFF em Pistas e Loops',
      classicsKicker: 'Ofertas 12.12 Colecionador',
      classicsTitle: 'Clássicos Europeus & JDM',
      pixKicker: 'Vantagens ColdWheels',
      pixTitle: 'Economize mais no 12.12 PIX'
    },
    ofertas: {
      precos: 'Preços',
      congelados: 'congelados',
      porTempo: 'por tempo',
      limitado: 'limitado'
    },
    produtos: {
      em6xDe: 'em 6x de',
      semJuros: 'sem juros',
      freteGratis: 'Frete grátis',
      adicionarCarrinho: 'Adicionar ao carrinho',
      todas: 'Todas',
      miniaturasBadge: 'DIE-CAST 1:64',
      miniaturasTitulo: 'Miniaturas Colecionáveis',
      nenhumaMiniatura: 'Nenhuma miniatura encontrada para o filtro atual.',
      limparFiltros: 'Limpar filtros',
      pistasBadge: 'ALTA VELOCIDADE',
      pistasTitulo: 'Pistas & Conjuntos Radicais',
      conjuntoOficial: 'Conjunto Oficial',
      badgePista: 'PISTA',
      pecas: 'peças',
      pistaRadical: 'Pista Radical'
    },
    pista: {
      chegada: 'CHEGADA'
    },
    toasts: {
      adicionado: 'adicionado ao carrinho!',
      exigirLogin: 'Faça login para concluir seu pedido na ColdWheels.',
      pedidoEncaminhado: 'Pedido encaminhado! Em breve conectaremos a tela de Checkout.'
    },
    rodape: {
      descricao: 'E-commerce de miniaturas colecionáveis Die-Cast e pistas de alta velocidade.',
      ofertas1212: 'Ofertas 12/12',
      miniaturas: 'Carros',
      pistas: 'Pistas',
      areaAdmin: 'Área Administrativa'
    },
    carrinho: {
      titulo: 'Seu Carrinho',
      vazioTitulo: 'Seu carrinho está vazio.',
      vazioSub: 'Explore as ofertas 12.12 e adicione suas miniaturas favoritas!',
      subtotal: 'Subtotal',
      finalizar: 'Finalizar compra',
      limpar: 'Limpar'
    },
    login: {
      badge: 'COLDWHEELS CONTA',
      tituloEntrar: 'Entre na sua conta',
      tituloCriar: 'Crie sua conta grátis',
      abaEntrar: 'Entrar',
      abaCriar: 'Criar conta',
      email: 'E-mail',
      emailPlaceholder: 'voce@exemplo.com',
      senha: 'Senha',
      senhaPlaceholder: 'Sua senha',
      btnEntrar: 'Entrar na minha conta',
      btnAutenticando: 'Autenticando...',
      nomeCompleto: 'Nome completo',
      nomePlaceholder: 'Seu nome',
      senhaMin: 'Senha (mínimo 6 caracteres)',
      senhaCriarPlaceholder: 'Crie uma senha',
      confirmarSenha: 'Confirmar senha',
      confirmarPlaceholder: 'Repita a senha',
      btnCriar: 'Criar minha conta',
      btnCriando: 'Criando conta...'
    },
    admin: {
      visaoGeral: 'VISÃO GERAL',
      verLoja: 'VER LOJA',
      produtos: 'PRODUTOS',
      estoque: 'ESTOQUE',
      fornecedores: 'FORNECEDORES',
      marcas: 'MARCAS',
      pedidos: 'PEDIDOS',
      clientes: 'CLIENTES',
      administradores: 'ADMINISTRADORES',
      sair: 'Sair'
    }
  },
  'en-US': {
    pageTitle: 'ColdWheels — Die-Cast Cars & Tracks | 12/12 Deals',
    header: {
      buscarLabel: 'Search die-cast cars, tracks, brands and more...',
      destaques: 'Highlights',
      ofertas1212: '12/12 Deals',
      hoje: 'TODAY',
      carros: 'Cars',
      pistas: 'Tracks',
      minhaColecao: 'My Collection',
      entrarCadastrar: 'Sign in / Register',
      sair: 'Sign out',
      selecionarIdioma: 'Select language',
      idiomasGrupo: 'Available languages'
    },
    hero: {
      terminaEm: 'Ends in',
      slides: [
        {
          id: 'frost-1212',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: 'UP TO 40% OFF',
          pillAcao: 'PAYING WITH PIX',
          rodapeLegal: 'Valid on selected ColdWheels catalog items until 12/12/2026.',
          temaClasse: 'slide-ice',
          secaoAlvo: 'ofertas-1212'
        },
        {
          id: 'pistas-turbo',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '30% OFF',
          pillAcao: 'FREE SHIPPING OVER R$ 199',
          rodapeLegal: 'Promotional stock for collectors and official tracks.',
          temaClasse: 'slide-ocean',
          secaoAlvo: 'pistas'
        },
        {
          id: 'colecao-premium',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '10x INTEREST-FREE',
          pillAcao: 'PROTECTED SHIPPING',
          rodapeLegal: 'Reinforced packaging to keep your blister 100% mint.',
          temaClasse: 'slide-crystal',
          secaoAlvo: 'miniaturas'
        }
      ]
    },
    cards: {
      c1212Title: 'Freezing deals up to 40% OFF',
      cupomEspecial: 'Special Coupon',
      freteGratis: 'Free Shipping',
      freteMaisRapido: 'Fastest delivery',
      semJuros10x: '10x interest-free',
      bestsellersKicker: 'Weekly highlight',
      bestsellersTitle: 'Best-selling Die-Cast Cars',
      tracksKicker: 'Coupon for you!',
      tracksTitle: 'Up to 30% OFF Tracks & Loops',
      classicsKicker: '12.12 Collector Deals',
      classicsTitle: 'European & JDM Classics',
      pixKicker: 'ColdWheels Perks',
      pixTitle: 'Save more on 12.12 PIX'
    },
    ofertas: {
      precos: 'Prices',
      congelados: 'frozen',
      porTempo: 'for a',
      limitado: 'limited time'
    },
    produtos: {
      em6xDe: '6x of',
      semJuros: 'interest-free',
      freteGratis: 'Free shipping',
      adicionarCarrinho: 'Add to cart',
      todas: 'All',
      miniaturasBadge: 'DIE-CAST 1:64',
      miniaturasTitulo: 'Collectible Die-Cast Cars',
      nenhumaMiniatura: 'No cars found for the current filter.',
      limparFiltros: 'Clear filters',
      pistasBadge: 'HIGH SPEED',
      pistasTitulo: 'Tracks & Stunt Sets',
      conjuntoOficial: 'Official Set',
      badgePista: 'TRACK',
      pecas: 'pieces',
      pistaRadical: 'Stunt Track'
    },
    pista: {
      chegada: 'FINISH'
    },
    toasts: {
      adicionado: 'added to cart!',
      exigirLogin: 'Sign in to complete your ColdWheels order.',
      pedidoEncaminhado: 'Order placed! Checkout screen coming soon.'
    },
    rodape: {
      descricao: 'Collectible 1:64 Die-Cast cars and high-speed race tracks e-commerce.',
      ofertas1212: '12/12 Deals',
      miniaturas: 'Cars',
      pistas: 'Tracks',
      areaAdmin: 'Admin Panel'
    },
    carrinho: {
      titulo: 'Your Cart',
      vazioTitulo: 'Your cart is empty.',
      vazioSub: 'Explore 12.12 deals and add your favorite collectibles!',
      subtotal: 'Subtotal',
      finalizar: 'Checkout',
      limpar: 'Clear'
    },
    login: {
      badge: 'COLDWHEELS ACCOUNT',
      tituloEntrar: 'Sign in to your account',
      tituloCriar: 'Create your free account',
      abaEntrar: 'Sign in',
      abaCriar: 'Register',
      email: 'Email',
      emailPlaceholder: 'you@example.com',
      senha: 'Password',
      senhaPlaceholder: 'Your password',
      btnEntrar: 'Sign in to my account',
      btnAutenticando: 'Signing in...',
      nomeCompleto: 'Full name',
      nomePlaceholder: 'Your name',
      senhaMin: 'Password (min. 6 characters)',
      senhaCriarPlaceholder: 'Create a password',
      confirmarSenha: 'Confirm password',
      confirmarPlaceholder: 'Repeat password',
      btnCriar: 'Create my account',
      btnCriando: 'Creating account...'
    },
    admin: {
      visaoGeral: 'OVERVIEW',
      verLoja: 'VIEW STORE',
      produtos: 'PRODUCTS',
      estoque: 'INVENTORY',
      fornecedores: 'SUPPLIERS',
      marcas: 'BRANDS',
      pedidos: 'ORDERS',
      clientes: 'CUSTOMERS',
      administradores: 'ADMINS',
      sair: 'Sign out'
    }
  },
  'es-ES': {
    pageTitle: 'ColdWheels — Miniaturas y Pistas | Ofertas 12/12',
    header: {
      buscarLabel: 'Buscar miniaturas, pistas, marcas y mucho más...',
      destaques: 'Destacados',
      ofertas1212: 'Ofertas 12/12',
      hoje: 'HOY',
      carros: 'Autos',
      pistas: 'Pistas',
      minhaColecao: 'Mi Colección',
      entrarCadastrar: 'Entrar / Registro',
      sair: 'Salir',
      selecionarIdioma: 'Seleccionar idioma',
      idiomasGrupo: 'Idiomas disponibles'
    },
    hero: {
      terminaEm: 'Termina en',
      slides: [
        {
          id: 'frost-1212',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: 'HASTA 40% OFF',
          pillAcao: 'PAGANDO CON PIX',
          rodapeLegal: 'Válido para artículos seleccionados de ColdWheels hasta el 12/12/2026.',
          temaClasse: 'slide-ice',
          secaoAlvo: 'ofertas-1212'
        },
        {
          id: 'pistas-turbo',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '30% OFF',
          pillAcao: 'ENVÍO GRATIS DESDE R$ 199',
          rodapeLegal: 'Stock promocional para coleccionistas y pistas oficiales.',
          temaClasse: 'slide-ocean',
          secaoAlvo: 'pistas'
        },
        {
          id: 'colecao-premium',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '10x SIN INTERÉS',
          pillAcao: 'ENVÍO PROTEGIDO',
          rodapeLegal: 'Empaque reforzado para mantener tu blíster 100% intacto.',
          temaClasse: 'slide-crystal',
          secaoAlvo: 'miniaturas'
        }
      ]
    },
    cards: {
      c1212Title: 'Ofertas heladas hasta 40% OFF',
      cupomEspecial: 'Cupón Especial',
      freteGratis: 'Envío Gratis',
      freteMaisRapido: 'Envío más rápido',
      semJuros10x: '10x sin interés',
      bestsellersKicker: 'Destacado de la semana',
      bestsellersTitle: 'Más vendidos en Miniaturas',
      tracksKicker: '¡Cupón para ti!',
      tracksTitle: 'Hasta 30% OFF en Pistas y Loops',
      classicsKicker: 'Ofertas 12.12 Coleccionista',
      classicsTitle: 'Clásicos Europeos & JDM',
      pixKicker: 'Ventajas ColdWheels',
      pixTitle: 'Ahorra más en el 12.12 PIX'
    },
    ofertas: {
      precos: 'Precios',
      congelados: 'congelados',
      porTempo: 'por tiempo',
      limitado: 'limitado'
    },
    produtos: {
      em6xDe: 'en 6x de',
      semJuros: 'sin interés',
      freteGratis: 'Envío gratis',
      adicionarCarrinho: 'Añadir al carrito',
      todas: 'Todas',
      miniaturasBadge: 'DIE-CAST 1:64',
      miniaturasTitulo: 'Miniaturas Coleccionables',
      nenhumaMiniatura: 'No se encontraron autos para el filtro actual.',
      limparFiltros: 'Limpiar filtros',
      pistasBadge: 'ALTA VELOCIDAD',
      pistasTitulo: 'Pistas y Conjuntos Radicales',
      conjuntoOficial: 'Conjunto Oficial',
      badgePista: 'PISTA',
      pecas: 'piezas',
      pistaRadical: 'Pista Radical'
    },
    pista: {
      chegada: 'META'
    },
    toasts: {
      adicionado: '¡añadido al carrito!',
      exigirLogin: 'Inicia sesión para finalizar tu pedido en ColdWheels.',
      pedidoEncaminhado: '¡Pedido enviado! Pronto conectaremos el Checkout.'
    },
    rodape: {
      descricao: 'Tienda de miniaturas coleccionables Die-Cast y pistas de alta velocidad.',
      ofertas1212: 'Ofertas 12/12',
      miniaturas: 'Autos',
      pistas: 'Pistas',
      areaAdmin: 'Área Administrativa'
    },
    carrinho: {
      titulo: 'Tu Carrito',
      vazioTitulo: 'Tu carrito está vacío.',
      vazioSub: '¡Explora las ofertas 12.12 y añade tus miniaturas favoritas!',
      subtotal: 'Subtotal',
      finalizar: 'Finalizar compra',
      limpar: 'Vaciar'
    },
    login: {
      badge: 'CUENTA COLDWHEELS',
      tituloEntrar: 'Inicia sesión en tu cuenta',
      tituloCriar: 'Crea tu cuenta gratis',
      abaEntrar: 'Iniciar sesión',
      abaCriar: 'Crear cuenta',
      email: 'Correo electrónico',
      emailPlaceholder: 'tu@ejemplo.com',
      senha: 'Contraseña',
      senhaPlaceholder: 'Tu contraseña',
      btnEntrar: 'Entrar en mi cuenta',
      btnAutenticando: 'Autenticando...',
      nomeCompleto: 'Nombre completo',
      nomePlaceholder: 'Tu nombre',
      senhaMin: 'Contraseña (mín. 6 caracteres)',
      senhaCriarPlaceholder: 'Crea una contraseña',
      confirmarSenha: 'Confirmar contraseña',
      confirmarPlaceholder: 'Repite la contraseña',
      btnCriar: 'Crear mi cuenta',
      btnCriando: 'Creando cuenta...'
    },
    admin: {
      visaoGeral: 'RESUMEN',
      verLoja: 'VER TIENDA',
      produtos: 'PRODUCTOS',
      estoque: 'INVENTARIO',
      fornecedores: 'PROVEEDORES',
      marcas: 'MARCAS',
      pedidos: 'PEDIDOS',
      clientes: 'CLIENTES',
      administradores: 'ADMINISTRADORES',
      sair: 'Salir'
    }
  },
  'fr-FR': {
    pageTitle: 'ColdWheels — Miniatures & Circuits | Offres 12/12',
    header: {
      buscarLabel: 'Rechercher voitures, circuits, marques et plus...',
      destaques: 'À la une',
      ofertas1212: 'Offres 12/12',
      hoje: 'HOT',
      carros: 'Voitures',
      pistas: 'Circuits',
      minhaColecao: 'Ma Collection',
      entrarCadastrar: 'Connexion',
      sair: 'Déconnexion',
      selecionarIdioma: 'Choisir la langue',
      idiomasGrupo: 'Langues disponibles'
    },
    hero: {
      terminaEm: 'Se termine dans',
      slides: [
        {
          id: 'frost-1212',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: 'JUSQU’À -40%',
          pillAcao: 'PAIEMENT PAR PIX',
          rodapeLegal: 'Valable sur une sélection ColdWheels jusqu’au 12/12/2026.',
          temaClasse: 'slide-ice',
          secaoAlvo: 'ofertas-1212'
        },
        {
          id: 'pistas-turbo',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '-30% OFF',
          pillAcao: 'LIVRAISON GRATUITE DÈS R$ 199',
          rodapeLegal: 'Stock promotionnel pour collectionneurs et circuits officiels.',
          temaClasse: 'slide-ocean',
          secaoAlvo: 'pistas'
        },
        {
          id: 'colecao-premium',
          badgeDia: '12.12',
          badgeNome: 'FROST DAY',
          destaqueGrande: '10x SANS FRAIS',
          pillAcao: 'ENVOI PROTÉGÉ',
          rodapeLegal: 'Emballage renforcé pour garder votre blister 100% intact.',
          temaClasse: 'slide-crystal',
          secaoAlvo: 'miniaturas'
        }
      ]
    },
    cards: {
      c1212Title: 'Offres glacées jusqu’à -40%',
      cupomEspecial: 'Code Spécial',
      freteGratis: 'Livraison Gratuite',
      freteMaisRapido: 'Livraison ultra-rapide',
      semJuros10x: '10x sans frais',
      bestsellersKicker: 'Sélection de la semaine',
      bestsellersTitle: 'Meilleures ventes Miniatures',
      tracksKicker: 'Coupon pour vous !',
      tracksTitle: 'Jusqu’à -30% sur Circuits & Loops',
      classicsKicker: 'Offres 12.12 Collectionneur',
      classicsTitle: 'Classiques Européens & JDM',
      pixKicker: 'Avantages ColdWheels',
      pixTitle: 'Économisez plus avec 12.12 PIX'
    },
    ofertas: {
      precos: 'Prix',
      congelados: 'gelés',
      porTempo: 'pour une durée',
      limitado: 'limitée'
    },
    produtos: {
      em6xDe: 'en 6x de',
      semJuros: 'sans frais',
      freteGratis: 'Livraison gratuite',
      adicionarCarrinho: 'Ajouter au panier',
      todas: 'Toutes',
      miniaturasBadge: 'DIE-CAST 1:64',
      miniaturasTitulo: 'Voitures de Collection',
      nenhumaMiniatura: 'Aucune voiture trouvée pour ce filtre.',
      limparFiltros: 'Effacer les filtres',
      pistasBadge: 'HAUTE VITESSE',
      pistasTitulo: 'Circuits & Ensembles Extrêmes',
      conjuntoOficial: 'Coffret Officiel',
      badgePista: 'CIRCUIT',
      pecas: 'pièces',
      pistaRadical: 'Circuit Extrême'
    },
    pista: {
      chegada: 'ARRIVÉE'
    },
    toasts: {
      adicionado: 'ajouté au panier !',
      exigirLogin: 'Connectez-vous pour finaliser votre commande ColdWheels.',
      pedidoEncaminhado: 'Commande envoyée ! Écran de paiement bientôt disponible.'
    },
    rodape: {
      descricao: 'Boutique de voitures miniatures Die-Cast et circuits haute vitesse.',
      ofertas1212: 'Offres 12/12',
      miniaturas: 'Voitures',
      pistas: 'Circuits',
      areaAdmin: 'Espace Admin'
    },
    carrinho: {
      titulo: 'Votre Panier',
      vazioTitulo: 'Votre panier est vide.',
      vazioSub: 'Découvrez les offres 12.12 et ajoutez vos modèles préférés !',
      subtotal: 'Sous-total',
      finalizar: 'Passer commande',
      limpar: 'Vider'
    },
    login: {
      badge: 'COMPTE COLDWHEELS',
      tituloEntrar: 'Connectez-vous à votre compte',
      tituloCriar: 'Créez votre compte gratuit',
      abaEntrar: 'Connexion',
      abaCriar: 'Créer un compte',
      email: 'E-mail',
      emailPlaceholder: 'vous@exemple.com',
      senha: 'Mot de passe',
      senhaPlaceholder: 'Votre mot de passe',
      btnEntrar: 'Me connecter',
      btnAutenticando: 'Connexion...',
      nomeCompleto: 'Nom complet',
      nomePlaceholder: 'Votre nom',
      senhaMin: 'Mot de passe (min. 6 caractères)',
      senhaCriarPlaceholder: 'Créez un mot de passe',
      confirmarSenha: 'Confirmer le mot de passe',
      confirmarPlaceholder: 'Répétez le mot de passe',
      btnCriar: 'Créer mon compte',
      btnCriando: 'Création du compte...'
    },
    admin: {
      visaoGeral: 'VUE D’ENSEMBLE',
      verLoja: 'VOIR LA BOUTIQUE',
      produtos: 'PRODUITS',
      estoque: 'STOCK',
      fornecedores: 'FOURNISSEURS',
      marcas: 'MARQUES',
      pedidos: 'COMMANDES',
      clientes: 'CLIENTS',
      administradores: 'ADMINISTRATEURS',
      sair: 'Déconnexion'
    }
  }
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly document = inject(DOCUMENT);

  readonly idiomas = IDIOMAS_DISPONIVEIS;
  readonly idiomaAtual = signal<IdiomaOpcao>(this.carregarIdiomaInicial());
  readonly t = computed<TraducoesLoja>(() => DICIONARIO[this.idiomaAtual().code]);

  constructor() {
    this.document.documentElement.lang = this.idiomaAtual().code;
    this.document.title = this.t().pageTitle;
  }

  private carregarIdiomaInicial(): IdiomaOpcao {
    if (typeof localStorage !== 'undefined') {
      const salvo = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      const encontrado = IDIOMAS_DISPONIVEIS.find((i) => i.code === salvo);
      if (encontrado) {
        return encontrado;
      }
    }
    return IDIOMAS_DISPONIVEIS[0];
  }

  definirIdioma(idioma: IdiomaOpcao): void {
    this.idiomaAtual.set(idioma);
    this.document.documentElement.lang = idioma.code;
    this.document.title = this.t().pageTitle;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, idioma.code);
    }
  }

  /**
   * Busca qualquer chave aninhada (ex: 'header.carros', 'admin.produtos') no idioma ativo.
   * Ideal para reuso em todas as páginas atuais e futuras via TranslatePipe (`| t`).
   */
  traduzir(chave: string, fallback?: string): string {
    const partes = chave.split('.');
    let atual: unknown = this.t();
    for (const parte of partes) {
      if (atual && typeof atual === 'object' && parte in (atual as Record<string, unknown>)) {
        atual = (atual as Record<string, unknown>)[parte];
      } else {
        return fallback ?? chave;
      }
    }
    return typeof atual === 'string' ? atual : (fallback ?? chave);
  }

  /**
   * Traduz nomes dinâmicos de categorias vindas do backend para o idioma ativo.
   */
  traduzirCategoria(nome: string | null | undefined): string {
    if (!nome) return '';
    const chave = nome
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
    const mapa = CATEGORIAS_MAP[chave];
    return mapa ? mapa[this.idiomaAtual().code] : nome;
  }
}
