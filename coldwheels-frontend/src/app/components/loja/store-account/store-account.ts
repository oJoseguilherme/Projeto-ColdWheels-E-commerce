import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { EnderecosLojaService } from '../../../services/enderecos-loja.service';
import { AuthService } from '../../../auth/auth.service';
import {
  CartaoSalvoSimulado,
  EnderecoCliente,
  STATUS_PEDIDO_INFO,
  StoreConsumerService
} from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';

type AbaConta =
  | 'visao-geral'
  | 'dados'
  | 'enderecos'
  | 'pagamentos'
  | 'favoritos'
  | 'notificacoes'
  | 'preferencias'
  | 'seguranca';

@Component({
  selector: 'app-store-account',
  standalone: true,
  providers: [EnderecosLojaService],
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <nav class="cw-crumb" aria-label="Breadcrumb">
          <a routerLink="/">Início</a>
          <mat-icon>chevron_right</mat-icon>
          <span>Minha Conta</span>
        </nav>

        <div class="cw-acc-layout">
          <!-- Menu lateral da conta -->
          <aside class="cw-acc-sidebar">
            <div class="cw-acc-user">
              <span class="cw-acc-avatar">{{ nomePerfil.charAt(0) || 'C' }}</span>
              <div>
                <strong>{{ nomePerfil || 'Cliente ColdWheels' }}</strong>
                <small>{{ emailPerfil || 'cliente@coldwheels.local' }}</small>
              </div>
            </div>

            <nav class="cw-acc-nav" aria-label="Menu da conta">
              <a routerLink="/minha-conta" [class.active]="aba() === 'visao-geral'"><mat-icon>dashboard</mat-icon> Visão geral</a>
              <a routerLink="/minha-conta/dados" [class.active]="aba() === 'dados'"><mat-icon>person</mat-icon> Dados pessoais & senha</a>
              <a routerLink="/minha-conta/enderecos" [class.active]="aba() === 'enderecos'"><mat-icon>location_on</mat-icon> Endereços</a>
              <a routerLink="/minha-conta/pagamentos" [class.active]="aba() === 'pagamentos'"><mat-icon>credit_card</mat-icon> Formas de pagamento</a>
              <a routerLink="/meus-pedidos"><mat-icon>local_shipping</mat-icon> Histórico de compras</a>
              <a routerLink="/minha-conta/favoritos" [class.active]="aba() === 'favoritos'"><mat-icon>favorite</mat-icon> Favoritos</a>
              <a routerLink="/minha-conta/notificacoes" [class.active]="aba() === 'notificacoes'">
                <mat-icon>notifications</mat-icon> Notificações
                @if (consumer.totalNotificacoesNaoLidas() > 0) {
                  <span class="cw-badge">{{ consumer.totalNotificacoesNaoLidas() }}</span>
                }
              </a>
              <a routerLink="/minha-conta/preferencias" [class.active]="aba() === 'preferencias'"><mat-icon>tune</mat-icon> Comunicação</a>
              <a routerLink="/minha-conta/seguranca" [class.active]="aba() === 'seguranca'"><mat-icon>security</mat-icon> Privacidade e segurança</a>
              <a routerLink="/pos-venda"><mat-icon>support_agent</mat-icon> Trocas e pós-venda</a>
            </nav>
          </aside>

          <!-- Conteúdo principal -->
          <section class="cw-acc-content">
            @switch (aba()) {
              @case ('visao-geral') {
                <h1>Olá, {{ nomePerfil || 'Colecionador' }}!</h1>
                <p class="cw-sub">Acompanhe seus pedidos, favoritos, endereços e preferências em um só lugar.</p>

                <div class="cw-kpi-grid">
                  <a routerLink="/meus-pedidos" class="cw-kpi-card">
                    <mat-icon>inventory_2</mat-icon>
                    <strong>{{ consumer.pedidos().length }}</strong>
                    <span>Pedidos realizados</span>
                  </a>
                  <a routerLink="/minha-conta/favoritos" class="cw-kpi-card">
                    <mat-icon>favorite</mat-icon>
                    <strong>{{ consumer.favoritosKeys().length }}</strong>
                    <span>Produtos favoritos</span>
                  </a>
                  <a routerLink="/minha-conta/enderecos" class="cw-kpi-card">
                    <mat-icon>location_on</mat-icon>
                    <strong>{{ enderecos.itens().length }}</strong>
                    <span>Endereços salvos</span>
                  </a>
                  <a routerLink="/minha-conta/notificacoes" class="cw-kpi-card">
                    <mat-icon>notifications</mat-icon>
                    <strong>{{ consumer.totalNotificacoesNaoLidas() }}</strong>
                    <span>Avisos não lidos</span>
                  </a>
                </div>

                @if (consumer.pedidos()[0]; as ult) {
                  <div class="cw-recent-order">
                    <div class="cw-ro-head">
                      <h2>Último pedido: {{ ult.numero }}</h2>
                      <span class="cw-status-pill" [style.color]="statusInfo[ult.status].cor" [style.background]="statusInfo[ult.status].bg">
                        {{ statusInfo[ult.status].label }}
                      </span>
                    </div>
                    <p>Realizado em {{ ult.data }} · Total {{ formatar(ult.total) }}</p>
                    <a [routerLink]="['/meus-pedidos', ult.id]" class="cw-btn-pri">Ver detalhes e rastreamento</a>
                  </div>
                }
              }

              @case ('dados') {
                <h1>Dados pessoais e alteração de senha</h1>
                <form class="cw-form-box" (ngSubmit)="salvarPerfil()">
                  <h3>Editar perfil</h3>
                  <div class="cw-form-grid">
                    <label><span>Nome completo</span><input type="text" name="nome" [(ngModel)]="nomePerfil" required /></label>
                    <label><span>E-mail</span><input type="email" name="email" [(ngModel)]="emailPerfil" required /></label>
                    <label><span>CPF</span><input type="text" name="cpf" [(ngModel)]="cpfPerfil" placeholder="000.000.000-00" /></label>
                    <label><span>Telefone</span><input type="tel" name="tel" [(ngModel)]="telefonePerfil" placeholder="(63) 99999-9999" /></label>
                  </div>
                  <button type="submit" class="cw-btn-pri">Salvar alterações</button>
                </form>

                <form class="cw-form-box" (ngSubmit)="alterarSenha()">
                  <h3>Alteração de senha</h3>
                  <div class="cw-form-grid">
                    <label><span>Senha atual</span><input type="password" name="sAtual" [(ngModel)]="senhaAtual" autocomplete="current-password" required /></label>
                    <label><span>Nova senha</span><input type="password" name="sNova" [(ngModel)]="senhaNova" autocomplete="new-password" minlength="6" required /></label>
                    <label><span>Confirmar nova senha</span><input type="password" name="sConf" [(ngModel)]="senhaConfirma" autocomplete="new-password" minlength="6" required /></label>
                  </div>
                  <button type="submit" class="cw-btn-sec">Atualizar senha</button>
                </form>
              }

              @case ('enderecos') {
                <div class="cw-sec-head">
                  <h1>Gerenciamento de endereços</h1>
                  <button type="button" class="cw-btn-pri" (click)="abrirNovoEndereco()">+ Novo endereço</button>
                </div>

                @if (editandoEndereco()) {
                  <form class="cw-form-box" (ngSubmit)="salvarEndereco()">
                    <h3>{{ endEditId() ? 'Editar endereço' : 'Cadastrar endereço' }}</h3>
                    <div class="cw-form-grid">
                      <label><span>Apelido</span><input type="text" name="ap" [(ngModel)]="endForm.apelido" required /></label>
                      <label><span>Destinatário</span><input type="text" name="dest" [(ngModel)]="endForm.destinatario" required /></label>
                      <label><span>CEP</span><input type="text" name="cep" [(ngModel)]="endForm.cep" required /></label>
                      <label><span>Logradouro</span><input type="text" name="log" [(ngModel)]="endForm.logradouro" required /></label>
                      <label><span>Número</span><input type="text" name="num" [(ngModel)]="endForm.numero" required /></label>
                      <label><span>Bairro</span><input type="text" name="bai" [(ngModel)]="endForm.bairro" required /></label>
                      <label><span>Cidade</span><input type="text" name="cid" [(ngModel)]="endForm.cidade" required /></label>
                      <label><span>UF</span><input type="text" name="uf" [(ngModel)]="endForm.uf" maxlength="2" required /></label>
                    </div>
                    <div class="cw-row-btns">
                      <button type="button" class="cw-btn-sec" (click)="editandoEndereco.set(false)">Cancelar</button>
                      <button type="submit" class="cw-btn-pri">Salvar</button>
                    </div>
                  </form>
                }

                <div class="cw-list-stack">
                  @for (end of enderecos.itens(); track end.id) {
                    <article class="cw-item-box">
                      <div>
                        <strong>{{ end.apelido }} @if (end.padrao) { <span class="cw-tag">Padrão</span> }</strong>
                        <p>{{ end.destinatario }} — {{ end.logradouro }}, {{ end.numero }} · {{ end.bairro }}, {{ end.cidade }}/{{ end.uf }} · CEP {{ end.cep }}</p>
                      </div>
                      <div class="cw-row-btns">
                        @if (!end.padrao) {
                          <button type="button" class="cw-link" (click)="definirPadrao(end.id)">Tornar padrão</button>
                        }
                        <button type="button" class="cw-link" (click)="editarEndereco(end)">Editar</button>
                        <button type="button" class="cw-link danger" (click)="excluirEndereco(end)">Excluir</button>
                      </div>
                    </article>
                  }
                </div>
              }

              @case ('pagamentos') {
                <h1>Formas de pagamento salvas</h1>
                <p class="cw-sub">Armazenamos apenas apelido e os 4 últimos dígitos (simulação segura — nenhum dado sensível de cartão é salvo).</p>

                <div class="cw-list-stack">
                  @for (c of consumer.cartoes(); track c.id) {
                    <article class="cw-item-box">
                      <div>
                        <strong>{{ c.bandeira }} •••• {{ c.ultimosDigitos }}</strong>
                        <p>{{ c.titular }} · Validade {{ c.validade }}</p>
                      </div>
                      <button type="button" class="cw-link danger" (click)="removerCartao(c)">Remover</button>
                    </article>
                  } @empty {
                    <p class="cw-sub">Nenhum cartão cadastrado.</p>
                  }
                </div>

                <form class="cw-form-box" (ngSubmit)="adicionarCartao()">
                  <h3>Adicionar cartão (simulação)</h3>
                  <div class="cw-form-grid">
                    <label>
                      <span>Bandeira</span>
                      <select name="band" [(ngModel)]="novoCartao.bandeira">
                        <option value="Mastercard">Mastercard</option>
                        <option value="Visa">Visa</option>
                        <option value="Elo">Elo</option>
                        <option value="Amex">Amex</option>
                      </select>
                    </label>
                    <label><span>Últimos 4 dígitos</span><input type="text" name="ult" [(ngModel)]="novoCartao.ultimosDigitos" maxlength="4" placeholder="1234" required /></label>
                    <label><span>Titular</span><input type="text" name="tit" [(ngModel)]="novoCartao.titular" placeholder="NOME IMPRESSO" required /></label>
                    <label><span>Validade</span><input type="text" name="val" [(ngModel)]="novoCartao.validade" placeholder="12/2029" required /></label>
                  </div>
                  <button type="submit" class="cw-btn-pri">Salvar cartão</button>
                </form>
              }

              @case ('favoritos') {
                <div class="cw-sec-head">
                  <h1>Lista de favoritos</h1>
                  <a routerLink="/loja/favoritos" class="cw-link">Abrir em tela cheia</a>
                </div>
                <div class="cw-list-stack">
                  @for (p of consumer.favoritosProdutos(); track p.tipoSlug + '-' + p.id) {
                    <article class="cw-item-box">
                      <div style="display:flex;align-items:center;gap:12px;">
                        <img [src]="p.imagemUrl" [alt]="p.nome" style="width:56px;height:56px;object-fit:contain;background:#f8fafc;border-radius:8px;padding:4px;" />
                        <div>
                          <strong>{{ p.nome }}</strong>
                          <p>{{ formatar(p.preco) }} · {{ p.categoriaNome }}</p>
                        </div>
                      </div>
                      <div class="cw-row-btns">
                        <a [routerLink]="['/loja/produto', p.tipoSlug, p.id]" class="cw-btn-sec">Ver produto</a>
                        <button type="button" class="cw-link danger" (click)="consumer.toggleFavorito(p.tipoSlug, p.id)">Remover</button>
                      </div>
                    </article>
                  } @empty {
                    <p class="cw-sub">Nenhum produto favoritado ainda. <a routerLink="/loja/catalogo">Explorar catálogo</a>.</p>
                  }
                </div>
              }

              @case ('notificacoes') {
                <div class="cw-sec-head">
                  <h1>Central de notificações</h1>
                  <button type="button" class="cw-link" (click)="consumer.marcarTodasNotificacoesLidas()">Marcar todas como lidas</button>
                </div>
                <div class="cw-list-stack">
                  @for (n of consumer.notificacoes(); track n.id) {
                    <article class="cw-item-box" [class.unread]="!n.lida" (click)="consumer.marcarNotificacaoLida(n.id)">
                      <div>
                        <strong>{{ n.titulo }}</strong>
                        <p>{{ n.mensagem }}</p>
                        <small style="color:#64748b;">{{ n.data }}</small>
                      </div>
                      @if (n.rota) {
                        <a [routerLink]="n.rota" class="cw-btn-sec">Abrir</a>
                      }
                    </article>
                  }
                </div>
              }

              @case ('preferencias') {
                <h1>Preferências de comunicação</h1>
                <p class="cw-sub">Escolha como deseja receber avisos sobre pedidos e ofertas ColdWheels.</p>
                <div class="cw-form-box">
                  <label class="cw-toggle"><input type="checkbox" [(ngModel)]="prefCom.emailPedidos" /> <span>E-mails sobre status de pedidos e entregas</span></label>
                  <label class="cw-toggle"><input type="checkbox" [(ngModel)]="prefCom.whatsappPedidos" /> <span>Alertas de rastreamento via WhatsApp</span></label>
                  <label class="cw-toggle"><input type="checkbox" [(ngModel)]="prefCom.emailOfertas" /> <span>Ofertas exclusivas, cupons e campanhas 12/12</span></label>
                  <label class="cw-toggle"><input type="checkbox" [(ngModel)]="prefCom.pushNovidades" /> <span>Notificações de lançamentos e edições limitadas</span></label>
                  <button type="button" class="cw-btn-pri" (click)="salvarPrefCom()">Salvar preferências</button>
                </div>
              }

              @case ('seguranca') {
                <h1>Privacidade e segurança da conta</h1>
                <div class="cw-form-box">
                  <h3>Sessão e autenticação</h3>
                  <p class="cw-sub">Sua conta é protegida via autenticação centralizada Keycloak com tokens criptografados.</p>
                  <div class="cw-row-btns">
                    <a routerLink="/minha-conta/dados" class="cw-btn-sec">Alterar senha</a>
                    <a routerLink="/cookies" class="cw-btn-sec">Preferências de cookies</a>
                    <a routerLink="/politica-privacidade" class="cw-btn-sec">Política de privacidade</a>
                  </div>
                </div>

                <div class="cw-form-box cw-danger-box">
                  <h3>Solicitação de exclusão da conta</h3>
                  <p class="cw-sub">
                    Conforme a LGPD, você pode solicitar a exclusão definitiva dos seus dados pessoais e encerramento da conta.
                    Pedidos em andamento precisam ser finalizados antes da remoção total.
                  </p>
                  @if (!exclusaoSolicitada()) {
                    <button type="button" class="cw-btn-danger" (click)="solicitarExclusao()">Solicitar exclusão da conta</button>
                  } @else {
                    <p style="color:#b91c1c;font-weight:700;">✓ Solicitação de exclusão registrada (Protocolo LGPD-2026-991). Você receberá a confirmação por e-mail em até 48h.</p>
                  }
                </div>
              }
            }
          </section>
        </div>
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-container { max-width: 1200px; margin: 0 auto; padding: 20px 16px 48px; }
    .cw-crumb { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #64748b; margin-bottom: 16px; }
    .cw-crumb a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .cw-crumb mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-acc-layout { display: grid; grid-template-columns: 270px minmax(0, 1fr); gap: 22px; align-items: start; }
    .cw-acc-sidebar {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px;
      position: sticky; top: 88px;
    }
    .cw-acc-user { display: flex; align-items: center; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid #f1f5f9; margin-bottom: 12px; }
    .cw-acc-avatar {
      width: 44px; height: 44px; border-radius: 50%; background: #0284c7; color: #fff;
      display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.1rem;
    }
    .cw-acc-user div { display: flex; flex-direction: column; overflow: hidden; }
    .cw-acc-user small { color: #64748b; font-size: 0.78rem; text-overflow: ellipsis; overflow: hidden; }
    .cw-acc-nav { display: flex; flex-direction: column; gap: 4px; }
    .cw-acc-nav a {
      display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 9px;
      text-decoration: none; color: #334155; font-size: 0.88rem; font-weight: 600;
    }
    .cw-acc-nav a:hover { background: #f1f5f9; }
    .cw-acc-nav a.active { background: #e0f2fe; color: #0369a1; }
    .cw-acc-nav mat-icon { font-size: 20px; width: 20px; height: 20px; }
    .cw-badge {
      margin-left: auto; background: #dc2626; color: #fff; font-size: 0.72rem;
      padding: 1px 7px; border-radius: 999px; font-weight: 700;
    }
    .cw-acc-content {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px;
      display: flex; flex-direction: column; gap: 18px;
    }
    .cw-acc-content h1 { margin: 0; font-size: 1.45rem; }
    .cw-sub { margin: 0; color: #64748b; font-size: 0.9rem; }
    .cw-kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
    .cw-kpi-card {
      padding: 18px; border-radius: 12px; background: #f8fafc; border: 1px solid #e2e8f0;
      text-decoration: none; color: inherit; display: flex; flex-direction: column; gap: 4px;
    }
    .cw-kpi-card:hover { border-color: #7dd3fc; background: #f0f9ff; }
    .cw-kpi-card mat-icon { color: #0284c7; }
    .cw-kpi-card strong { font-size: 1.5rem; }
    .cw-kpi-card span { font-size: 0.82rem; color: #64748b; }
    .cw-recent-order { padding: 18px; border-radius: 12px; border: 1px solid #bae6fd; background: #f0f9ff; display: grid; gap: 10px; }
    .cw-ro-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
    .cw-ro-head h2 { margin: 0; font-size: 1.05rem; }
    .cw-status-pill { padding: 4px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .cw-form-box { padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0; background: #f8fafc; display: grid; gap: 14px; }
    .cw-form-box h3 { margin: 0; font-size: 1rem; }
    .cw-danger-box { border-color: #fecaca; background: #fef2f2; }
    .cw-form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .cw-form-grid label { display: grid; gap: 4px; font-size: 0.84rem; font-weight: 600; color: #334155; }
    .cw-form-grid input, .cw-form-grid select { padding: 9px 10px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; }
    .cw-sec-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
    .cw-list-stack { display: grid; gap: 10px; }
    .cw-item-box {
      padding: 14px 16px; border-radius: 10px; border: 1px solid #e2e8f0; background: #fff;
      display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
    }
    .cw-item-box.unread { border-left: 4px solid #0284c7; background: #f0f9ff; }
    .cw-item-box p { margin: 4px 0 0; font-size: 0.86rem; color: #475569; }
    .cw-tag { background: #e0f2fe; color: #0369a1; font-size: 0.72rem; padding: 2px 8px; border-radius: 999px; margin-left: 6px; }
    .cw-toggle { display: flex; align-items: center; gap: 10px; font-size: 0.9rem; cursor: pointer; }
    .cw-row-btns { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .cw-btn-pri, .cw-btn-sec, .cw-btn-danger {
      padding: 10px 18px; border-radius: 9px; font-weight: 700; font-size: 0.88rem;
      text-decoration: none; cursor: pointer; border: none; display: inline-flex; align-items: center; justify-content: center;
      justify-self: start;
    }
    .cw-btn-pri { background: #0284c7; color: #fff; }
    .cw-btn-sec { background: #e2e8f0; color: #0f172a; }
    .cw-btn-danger { background: #dc2626; color: #fff; }
    .cw-link { border: none; background: transparent; color: #0284c7; font-weight: 700; font-size: 0.84rem; cursor: pointer; text-decoration: none; }
    .cw-link.danger { color: #dc2626; }
    @media (max-width: 900px) {
      .cw-acc-layout { grid-template-columns: 1fr; }
      .cw-acc-sidebar { position: static; }
      .cw-kpi-grid { grid-template-columns: 1fr 1fr; }
      .cw-form-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class StoreAccountComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly enderecos = inject(EnderecosLojaService);
  private readonly auth = inject(AuthService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);

  readonly statusInfo = STATUS_PEDIDO_INFO;
  readonly aba = signal<AbaConta>('visao-geral');
  readonly editandoEndereco = signal(false);
  readonly endEditId = signal<string | null>(null);
  readonly exclusaoSolicitada = signal(false);

  nomePerfil = '';
  emailPerfil = '';
  cpfPerfil = '123.456.789-00';
  telefonePerfil = '(63) 99999-0000';
  senhaAtual = '';
  senhaNova = '';
  senhaConfirma = '';

  endForm: Omit<EnderecoCliente, 'id'> = {
    apelido: '', destinatario: '', cep: '', logradouro: '', numero: '', bairro: '', cidade: '', uf: '', padrao: false
  };

  novoCartao: { bandeira: CartaoSalvoSimulado['bandeira']; ultimosDigitos: string; titular: string; validade: string } = {
    bandeira: 'Mastercard', ultimosDigitos: '', titular: '', validade: ''
  };

  prefCom = { ...this.consumer.preferenciasComunicacao() };

  ngOnInit(): void {
    void this.enderecos.carregar().catch(() => this.ui.mostrarToast('Falha ao carregar endereços.', 'erro'));
    this.consumer.carregarCatalogo().subscribe();
    const u = this.auth.usuarioAtual();
    this.nomePerfil = u?.nome || 'Cliente ColdWheels';
    this.emailPerfil = u?.email || 'cliente@coldwheels.local';

    this.route.data.subscribe((d) => {
      this.aba.set((d['abaConta'] as AbaConta) || 'visao-geral');
    });
  }

  salvarPerfil(): void {
    this.ui.mostrarToast('Dados pessoais atualizados com sucesso!', 'sucesso');
  }

  alterarSenha(): void {
    if (this.senhaNova.length < 6 || this.senhaNova !== this.senhaConfirma) {
      this.ui.mostrarToast('Verifique a nova senha (mín. 6 caracteres) e a confirmação.', 'erro');
      return;
    }
    this.senhaAtual = '';
    this.senhaNova = '';
    this.senhaConfirma = '';
    this.ui.mostrarToast('Senha alterada com sucesso!', 'sucesso');
  }

  abrirNovoEndereco(): void {
    this.endEditId.set(null);
    this.endForm = {
      apelido: '', destinatario: this.nomePerfil, cep: '', logradouro: '', numero: '', bairro: '', cidade: '', uf: '', padrao: false
    };
    this.editandoEndereco.set(true);
  }

  editarEndereco(end: EnderecoCliente): void {
    this.endEditId.set(end.id);
    this.endForm = { ...end };
    this.editandoEndereco.set(true);
  }

  async salvarEndereco(): Promise<void> {
    try {
      await this.enderecos.salvar(this.endForm, this.endEditId() ?? undefined);
      this.editandoEndereco.set(false);
      this.ui.mostrarToast('Endereço salvo!', 'sucesso');
    } catch { this.ui.mostrarToast('Confira os campos e tente salvar novamente.', 'erro'); }
  }

  async definirPadrao(id: string): Promise<void> {
    try { await this.enderecos.definirPadrao(id); }
    catch { this.ui.mostrarToast('Falha ao alterar o endereço padrão.', 'erro'); }
  }

  async excluirEndereco(end: EnderecoCliente): Promise<void> {
    const ok = await this.ui.confirmar({
      titulo: 'Excluir endereço',
      mensagem: `Deseja remover o endereço "${end.apelido}"?`,
      confirmarTexto: 'Excluir',
      perigoso: true
    });
    if (ok) {
      try { await this.enderecos.remover(end.id); }
      catch { this.ui.mostrarToast('Falha ao excluir endereço.', 'erro'); return; }
      this.ui.mostrarToast('Endereço removido.', 'info');
    }
  }

  adicionarCartao(): void {
    if (!this.novoCartao.ultimosDigitos.trim() || !this.novoCartao.titular.trim()) return;
    this.consumer.adicionarCartaoSimulado({ ...this.novoCartao });
    this.novoCartao = { bandeira: 'Mastercard', ultimosDigitos: '', titular: '', validade: '' };
    this.ui.mostrarToast('Cartão salvo com segurança!', 'sucesso');
  }

  async removerCartao(c: CartaoSalvoSimulado): Promise<void> {
    const ok = await this.ui.confirmar({
      titulo: 'Remover cartão',
      mensagem: `Remover ${c.bandeira} final ${c.ultimosDigitos}?`,
      confirmarTexto: 'Remover',
      perigoso: true
    });
    if (ok) {
      this.consumer.removerCartao(c.id);
      this.ui.mostrarToast('Cartão removido.', 'info');
    }
  }

  salvarPrefCom(): void {
    this.consumer.salvarPreferenciasComunicacao({ ...this.prefCom });
    this.ui.mostrarToast('Preferências de comunicação salvas!', 'sucesso');
  }

  async solicitarExclusao(): Promise<void> {
    const ok = await this.ui.confirmar({
      titulo: 'Confirmar solicitação de exclusão',
      mensagem: 'Tem certeza que deseja solicitar a exclusão definitiva da sua conta ColdWheels? Esta ação é irreversível após confirmação.',
      confirmarTexto: 'Solicitar exclusão',
      perigoso: true
    });
    if (ok) {
      this.exclusaoSolicitada.set(true);
      this.ui.mostrarToast('Solicitação de exclusão registrada.', 'aviso');
    }
  }

  formatar(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
