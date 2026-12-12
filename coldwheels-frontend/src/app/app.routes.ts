import { Routes } from '@angular/router';

import { CarrinhoList } from './components/carrinhos/carrinho-list/carrinho-list';
import { CarrinhoForm } from './components/carrinhos/carrinho-form/carrinho-form';
import { carrinhoResolver } from './resolvers/carrinho-resolver';

import { PistaList } from './components/pistas/pista-list/pista-list';
import { PistaForm } from './components/pistas/pista-form/pista-form';
import { pistaResolver } from './resolvers/pista-resolver';

import { ClienteList } from './components/clientes/cliente-list/cliente-list';
import { ClienteForm } from './components/clientes/cliente-form/cliente-form';
import { clienteResolver } from './resolvers/cliente-resolver';

import { Home } from './components/home/home';
import { StoreHomeComponent } from './components/loja/store-home/store-home';
import { StoreCatalogPageComponent } from './components/loja/store-catalog-page/store-catalog-page';
import { StoreMyCollectionComponent } from './components/loja/store-my-collection/store-my-collection';
import { StoreProductDetailComponent } from './components/loja/store-product-detail/store-product-detail';
import { StoreCategoriesComponent } from './components/loja/store-categories/store-categories';
import { StoreDiscoveryComponent } from './components/loja/store-discovery/store-discovery';
import { StoreCartComponent } from './components/loja/store-cart/store-cart';
import { StoreCheckoutComponent } from './components/loja/store-checkout/store-checkout';
import { StoreAccountComponent } from './components/loja/store-account/store-account';
import { StoreOrdersComponent } from './components/loja/store-orders/store-orders';
import { StorePostsaleComponent } from './components/loja/store-postsale/store-postsale';
import { StoreInstitutionalComponent } from './components/loja/store-institutional/store-institutional';
import { StoreStatusPageComponent } from './components/loja/store-status-page/store-status-page';
import { EntregaEntregadorComponent } from './components/loja/entrega-entregador/entrega-entregador';
import { StoreLiveTrackingPageComponent } from './components/loja/store-live-tracking/store-live-tracking';
import { Produtos } from './components/produtos/produtos';
import { Estoque } from './components/estoque/estoque';
import { FornecedoresComponent } from './components/fornecedores/fornecedores';
import { Marcas } from './components/marcas/marcas';
import { Pedidos } from './components/pedidos/pedidos';
import { AdminForm } from './components/administradores/admin-form/admin-form';

import { acesso } from './auth/auth.guard';
import { Conta } from './auth/conta';
import { AuthFlowComponent } from './auth/auth-flow/auth-flow';
import { AuthCallbackComponent } from './auth/auth-callback/auth-callback';

const admin: Routes = [
  { path: 'admin', component: Home, title: 'ColdWheels Admin' },
  { path: 'produtos', component: Produtos, title: 'Gerenciar Produtos - ColdWheels' },
  { path: 'estoque', component: Estoque, title: 'Controle de Estoque - ColdWheels' },
  { path: 'fornecedores', component: FornecedoresComponent, title: 'Fornecedores Homologados - ColdWheels' },
  { path: 'marcas', component: Marcas, title: 'Marcas Parceiras - ColdWheels' },
  { path: 'pedidos', component: Pedidos, title: 'Gerenciar Pedidos - ColdWheels' },
  { path: 'administradores/new', component: AdminForm, title: 'Novo Administrador - ColdWheels' },

  { path: 'carrinhos', component: CarrinhoList, title: 'ColdWheels - Catálogo' },
  { path: 'carrinhos/new', component: CarrinhoForm, title: 'Novo Carrinho - ColdWheels' },
  {
    path: 'carrinhos/edit/:id',
    component: CarrinhoForm,
    title: 'Editar Carrinho - ColdWheels',
    resolve: { carrinho: carrinhoResolver }
  },

  { path: 'pistas', component: PistaList, title: 'Pistas - ColdWheels' },
  { path: 'pistas/new', component: PistaForm, title: 'Nova Pista - ColdWheels' },
  {
    path: 'pistas/edit/:id',
    component: PistaForm,
    title: 'Editar Pista - ColdWheels',
    resolve: { pista: pistaResolver }
  },

  { path: 'clientes', component: ClienteList, title: 'Clientes - ColdWheels' },
  { path: 'clientes/new', component: ClienteForm, title: 'Novo Cliente - ColdWheels' },
  {
    path: 'clientes/edit/:id',
    component: ClienteForm,
    title: 'Editar Cliente - ColdWheels',
    resolve: { cliente: clienteResolver }
  }
];

export const routes: Routes = [
  // 1. Navegação e descoberta de produtos
  { path: '', component: StoreHomeComponent, title: 'ColdWheels — Miniaturas & Pistas | Ofertas 12/12' },
  { path: 'loja/carros', component: StoreCatalogPageComponent, data: { tipo: 'carros' }, title: 'ColdWheels — Carros Die-Cast' },
  { path: 'loja/pistas', component: StoreCatalogPageComponent, data: { tipo: 'pistas' }, title: 'ColdWheels — Pistas & Loops' },
  { path: 'minha-colecao', component: StoreMyCollectionComponent, title: 'Minha Coleção 3D — ColdWheels' },
  { path: 'loja/categorias', component: StoreCategoriesComponent, title: 'Todas as Categorias — ColdWheels' },
  { path: 'loja/categoria/:slug', component: StoreDiscoveryComponent, data: { modo: 'categoria' }, title: 'Categoria — ColdWheels' },
  { path: 'loja/categoria/:slug/:sub', component: StoreDiscoveryComponent, data: { modo: 'subcategoria' }, title: 'Subcategoria — ColdWheels' },
  { path: 'loja/catalogo', component: StoreDiscoveryComponent, data: { modo: 'catalogo' }, title: 'Catálogo Completo — ColdWheels' },
  { path: 'loja/busca', component: StoreDiscoveryComponent, data: { modo: 'busca' }, title: 'Resultados da Pesquisa — ColdWheels' },
  { path: 'loja/ofertas', component: StoreDiscoveryComponent, data: { modo: 'ofertas' }, title: 'Ofertas e Promoções — ColdWheels' },
  { path: 'loja/lancamentos', component: StoreDiscoveryComponent, data: { modo: 'lancamentos' }, title: 'Lançamentos — ColdWheels' },
  { path: 'loja/mais-vendidos', component: StoreDiscoveryComponent, data: { modo: 'mais-vendidos' }, title: 'Mais Vendidos — ColdWheels' },
  { path: 'loja/colecoes', component: StoreDiscoveryComponent, data: { modo: 'colecoes' }, title: 'Coleções — ColdWheels' },
  { path: 'loja/favoritos', component: StoreDiscoveryComponent, data: { modo: 'favoritos' }, title: 'Meus Favoritos — ColdWheels' },
  { path: 'loja/recentes', component: StoreDiscoveryComponent, data: { modo: 'recentes' }, title: 'Visualizados Recentemente — ColdWheels' },

  // 2. Produto
  { path: 'loja/produto/:tipo/:id', component: StoreProductDetailComponent, title: 'ColdWheels — Detalhes do Produto' },

  // 3. Autenticação
  { path: 'entrar', component: Conta, canActivate: [acesso], data: { acesso: 'entrada' }, title: 'Entrar — ColdWheels' },
  { path: 'cadastro', component: Conta, data: { acesso: 'registro' }, title: 'Criar Conta — ColdWheels' },
  { path: 'auth/callback', component: AuthCallbackComponent, title: 'Autenticando com Google — ColdWheels' },
  { path: 'recuperar-senha', component: AuthFlowComponent, data: { authModo: 'recuperar' }, title: 'Recuperar Senha — ColdWheels' },
  { path: 'redefinir-senha', component: AuthFlowComponent, data: { authModo: 'redefinir' }, title: 'Redefinir Senha — ColdWheels' },
  { path: 'verificar-email', component: AuthFlowComponent, data: { authModo: 'verificar' }, title: 'Verificar E-mail — ColdWheels' },
  { path: 'cadastro-confirmado', component: AuthFlowComponent, data: { authModo: 'confirmado' }, title: 'Cadastro Confirmado — ColdWheels' },
  { path: 'catalogo', component: Conta, canActivate: [acesso], data: { acesso: 'catalogo' } },
  { path: 'completar-cadastro', component: ClienteForm, canActivate: [acesso], data: { acesso: 'cadastro' } },
  { path: 'sem-acesso', component: Conta, canActivate: [acesso], data: { acesso: 'negado' } },

  // 4. Carrinho de compras & 5. Checkout
  { path: 'loja/carrinho', component: StoreCartComponent, title: 'Carrinho de Compras — ColdWheels' },
  { path: 'loja/checkout', component: StoreCheckoutComponent, canActivate: [acesso], data: { acesso: 'conta' }, title: 'Finalizar Compra — ColdWheels' },

  // 6. Área do cliente
  { path: 'minha-conta', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'visao-geral' }, title: 'Minha Conta — ColdWheels' },
  { path: 'minha-conta/dados', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'dados' }, title: 'Dados Pessoais — ColdWheels' },
  { path: 'minha-conta/enderecos', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'enderecos' }, title: 'Meus Endereços — ColdWheels' },
  { path: 'minha-conta/pagamentos', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'pagamentos' }, title: 'Formas de Pagamento — ColdWheels' },
  { path: 'minha-conta/favoritos', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'favoritos' }, title: 'Meus Favoritos — ColdWheels' },
  { path: 'minha-conta/notificacoes', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'notificacoes' }, title: 'Notificações — ColdWheels' },
  { path: 'minha-conta/preferencias', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'preferencias' }, title: 'Preferências de Comunicação — ColdWheels' },
  { path: 'minha-conta/seguranca', component: StoreAccountComponent, canActivate: [acesso], data: { acesso: 'conta', abaConta: 'seguranca' }, title: 'Privacidade e Segurança — ColdWheels' },

  // 7. Pedidos e acompanhamento
  { path: 'meus-pedidos', component: StoreOrdersComponent, canActivate: [acesso], data: { acesso: 'conta' }, title: 'Meus Pedidos — ColdWheels' },
  { path: 'meus-pedidos/:id', component: StoreOrdersComponent, canActivate: [acesso], data: { acesso: 'conta' }, title: 'Detalhes do Pedido — ColdWheels' },
  { path: 'rastrear/:pedidoId', component: StoreLiveTrackingPageComponent, canActivate: [acesso], data: { acesso: 'autenticado' }, title: 'Rastreamento em Tempo Real — ColdWheels' },
  { path: 'entrega/:token', component: EntregaEntregadorComponent, title: 'Entrega em Andamento — ColdWheels' },

  // 8. Pós-venda
  { path: 'pos-venda', component: StorePostsaleComponent, canActivate: [acesso], data: { acesso: 'conta' }, title: 'Central de Pós-venda — ColdWheels' },
  { path: 'pos-venda/:pedidoId', component: StorePostsaleComponent, canActivate: [acesso], data: { acesso: 'conta' }, title: 'Solicitação de Pós-venda — ColdWheels' },

  // 9. Atendimento e páginas institucionais
  { path: 'ajuda', component: StoreInstitutionalComponent, data: { instPagina: 'ajuda' }, title: 'Central de Ajuda — ColdWheels' },
  { path: 'faq', component: StoreInstitutionalComponent, data: { instPagina: 'faq' }, title: 'Perguntas Frequentes — ColdWheels' },
  { path: 'fale-conosco', component: StoreInstitutionalComponent, data: { instPagina: 'contato' }, title: 'Fale Conosco — ColdWheels' },
  { path: 'sobre', component: StoreInstitutionalComponent, data: { instPagina: 'sobre' }, title: 'Sobre a ColdWheels' },
  { path: 'politica-privacidade', component: StoreInstitutionalComponent, data: { instPagina: 'privacidade' }, title: 'Política de Privacidade — ColdWheels' },
  { path: 'termos-de-uso', component: StoreInstitutionalComponent, data: { instPagina: 'termos' }, title: 'Termos de Uso — ColdWheels' },
  { path: 'politica-trocas', component: StoreInstitutionalComponent, data: { instPagina: 'trocas' }, title: 'Política de Trocas e Devoluções — ColdWheels' },
  { path: 'politica-frete', component: StoreInstitutionalComponent, data: { instPagina: 'frete' }, title: 'Política de Entrega e Frete — ColdWheels' },
  { path: 'politica-pagamento', component: StoreInstitutionalComponent, data: { instPagina: 'pagamento' }, title: 'Política de Pagamento — ColdWheels' },
  { path: 'cookies', component: StoreInstitutionalComponent, data: { instPagina: 'cookies' }, title: 'Preferências de Cookies — ColdWheels' },

  // 10. Estados gerais da aplicação
  { path: '404', component: StoreStatusPageComponent, data: { statusTipo: '404' }, title: 'Página não encontrada — ColdWheels' },
  { path: 'erro-interno', component: StoreStatusPageComponent, data: { statusTipo: 'erro' }, title: 'Erro Interno — ColdWheels' },
  { path: 'manutencao', component: StoreStatusPageComponent, data: { statusTipo: 'manutencao' }, title: 'Em Manutenção — ColdWheels' },
  { path: 'sessao-expirada', component: StoreStatusPageComponent, data: { statusTipo: 'sessao-expirada' }, title: 'Sessão Expirada — ColdWheels' },
  { path: 'acesso-negado', component: StoreStatusPageComponent, data: { statusTipo: 'acesso-negado' }, title: 'Acesso Não Autorizado — ColdWheels' },
  { path: 'sem-conexao', component: StoreStatusPageComponent, data: { statusTipo: 'sem-conexao' }, title: 'Sem Conexão — ColdWheels' },

  // Rotas administrativas existentes (preservadas)
  ...admin.map(route => ({ ...route, canActivate: [acesso] })),

  // Wildcard -> Página 404
  { path: '**', component: StoreStatusPageComponent, data: { statusTipo: '404' }, title: 'Página não encontrada — ColdWheels' }
];
