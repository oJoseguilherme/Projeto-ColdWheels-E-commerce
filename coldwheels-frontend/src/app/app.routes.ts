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
import { StoreProductDetailComponent } from './components/loja/store-product-detail/store-product-detail';
import { Produtos } from './components/produtos/produtos';
import { Estoque } from './components/estoque/estoque';
import { FornecedoresComponent } from './components/fornecedores/fornecedores';
import { Marcas } from './components/marcas/marcas';
import { Pedidos } from './components/pedidos/pedidos';
import { AdminForm } from './components/administradores/admin-form/admin-form';

import { acesso } from './auth/auth.guard';
import { Conta } from './auth/conta';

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
  { path: '', component: StoreHomeComponent, title: 'ColdWheels — Miniaturas & Pistas | Ofertas 12/12' },
  { path: 'loja/carros', component: StoreCatalogPageComponent, data: { tipo: 'carros' }, title: 'ColdWheels — Carros Die-Cast' },
  { path: 'loja/pistas', component: StoreCatalogPageComponent, data: { tipo: 'pistas' }, title: 'ColdWheels — Pistas & Loops' },
  { path: 'loja/produto/:tipo/:id', component: StoreProductDetailComponent, title: 'ColdWheels — Detalhes do Produto' },
  { path: 'entrar', component: Conta, canActivate: [acesso], data: { acesso: 'entrada' } },
  { path: 'catalogo', component: Conta, canActivate: [acesso], data: { acesso: 'catalogo' } },
  { path: 'completar-cadastro', component: ClienteForm, canActivate: [acesso], data: { acesso: 'cadastro' } },
  { path: 'sem-acesso', component: Conta, canActivate: [acesso], data: { acesso: 'negado' } },
  ...admin.map(route => ({ ...route, canActivate: [acesso] })),
  { path: '**', redirectTo: '' }
];
