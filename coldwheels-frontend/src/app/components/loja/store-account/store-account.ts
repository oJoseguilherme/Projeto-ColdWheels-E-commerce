import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { EnderecosLojaService } from '../../../services/enderecos-loja.service';
import { AuthService } from '../../../auth/auth.service';
import { PerfilService, PerfilUsuarioDto } from '../../../services/perfil.service';
import {
  CartaoSalvoSimulado,
  EnderecoCliente,
  STATUS_PEDIDO_INFO,
  StoreConsumerService
} from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';
import { StoreAddressMapConfirmComponent } from '../shared/store-address-map-confirm/store-address-map-confirm';
import { TiltCardComponent } from '../shared/tilt-card/tilt-card';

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
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent, StoreAddressMapConfirmComponent, TiltCardComponent],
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
              <span class="cw-acc-avatar">
                @if (auth.usuarioAtual()?.fotoPerfilUrl; as foto) {
                  <img [src]="foto" alt="" referrerpolicy="no-referrer" />
                } @else { {{ nomePerfil.charAt(0) || 'C' }} }
              </span>
              <div>
                <strong>{{ nomePerfil || 'Cliente ColdWheels' }}</strong>
                <small>{{ emailPerfil || 'cliente@coldwheels.local' }}</small>
              </div>
            </div>

            <nav class="cw-acc-nav" aria-label="Menu da conta">
              <a routerLink="/minha-conta" [class.active]="aba() === 'visao-geral'"><mat-icon>dashboard</mat-icon> Visão geral</a>
              <a routerLink="/minha-conta/dados" [class.active]="aba() === 'dados'"><mat-icon>person</mat-icon> Dados pessoais</a>
              <a routerLink="/minha-conta/enderecos" [class.active]="aba() === 'enderecos'"><mat-icon>location_on</mat-icon> Endereços</a>
              <a routerLink="/minha-conta/pagamentos" [class.active]="aba() === 'pagamentos'"><mat-icon>credit_card</mat-icon> Cartões</a>
              <a routerLink="/meus-pedidos"><mat-icon>local_shipping</mat-icon> Histórico de compras</a>
              <a routerLink="/minha-conta/seguranca" [class.active]="aba() === 'seguranca'"><mat-icon>security</mat-icon> Privacidade e segurança</a>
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
                <div class="cw-ml-profile-head">
                  <h1>Informações do seu perfil</h1>
                  <p class="cw-sub">Você pode adicionar, alterar ou corrigir suas informações pessoais e os dados da conta.</p>
                </div>

                <!-- Card 1: Informações pessoais -->
                <section class="cw-ml-card">
                  <header class="cw-ml-card-head">
                    <h2>Informações pessoais</h2>
                  </header>

                  <div class="cw-ml-rows">
                    <button type="button" class="cw-ml-row" (click)="abrirVerificacaoProtegida('nomeCompleto', 'Nome e sobrenome')">
                      <mat-icon class="cw-ml-row-icon">badge</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().nomeCompleto || 'Adicionar nome completo' }}</strong>
                        <span>Nome e sobrenome.</span>
                      </div>
                      @if (perfil().nomeVerificado) {
                        <mat-icon class="cw-ml-verified" title="Verificado">check_circle</mat-icon>
                      }
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>

                    <button type="button" class="cw-ml-row" (click)="abrirVerificacaoProtegida('cpf', 'Número do CPF')">
                      <mat-icon class="cw-ml-row-icon">credit_card</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().cpf || 'Adicionar CPF' }}</strong>
                        <span>Número do CPF.</span>
                      </div>
                      @if (perfil().cpfVerificado) {
                        <mat-icon class="cw-ml-verified" title="Verificado">check_circle</mat-icon>
                      }
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>

                    <button type="button" class="cw-ml-row" (click)="abrirEdicaoSimples('nomePreferencia', 'Nome de preferência')">
                      <mat-icon class="cw-ml-row-icon">workspace_premium</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().nomePreferencia || 'Adicionar nome de preferência' }}</strong>
                        <span>Nome de preferência.</span>
                      </div>
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>

                    <button type="button" class="cw-ml-row" (click)="abrirEdicaoSimples('enderecoFiscal', 'Endereço fiscal')">
                      <mat-icon class="cw-ml-row-icon">location_on</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().enderecoFiscal || 'Adicionar endereço fiscal' }}</strong>
                        <span>Endereço fiscal.</span>
                      </div>
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>
                  </div>
                </section>

                <!-- Card 2: Ocupação e atividade -->
                <section class="cw-ml-card">
                  <header class="cw-ml-card-head">
                    <h2>Ocupação e atividade</h2>
                  </header>

                  <div class="cw-ml-rows">
                    <button type="button" class="cw-ml-row" (click)="abrirEdicaoSimples('ocupacao', 'Ocupação principal')">
                      <mat-icon class="cw-ml-row-icon">work_outline</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().ocupacao || 'Informar ocupação principal' }}</strong>
                        <span>Ocupação principal.</span>
                      </div>
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>
                  </div>
                </section>

                <!-- Card 3: Dados da conta -->
                <section class="cw-ml-card">
                  <header class="cw-ml-card-head">
                    <h2>Dados da conta</h2>
                  </header>

                  <div class="cw-ml-rows">
                    <button type="button" class="cw-ml-row" (click)="abrirVerificacaoProtegida('emailComunicacao', 'E-mail de comunicação')">
                      <mat-icon class="cw-ml-row-icon">mail_outline</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().emailComunicacao || 'Adicionar e-mail' }}</strong>
                        <span>E-mail pelo qual você recebe as comunicações.</span>
                      </div>
                      @if (perfil().emailVerificado) {
                        <mat-icon class="cw-ml-verified" title="Verificado">check_circle</mat-icon>
                      }
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>

                    <button type="button" class="cw-ml-row" (click)="abrirVerificacaoProtegida('telefone', 'Telefone de verificação')">
                      <mat-icon class="cw-ml-row-icon">phone</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().telefone || 'Adicionar telefone' }}</strong>
                        <span>Número pelo qual você recebe os códigos de verificação e as comunicações.</span>
                      </div>
                      @if (perfil().telefoneVerificado) {
                        <mat-icon class="cw-ml-verified" title="Verificado">check_circle</mat-icon>
                      }
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>

                    <button type="button" class="cw-ml-row" (click)="abrirEdicaoSimples('nomeUsuario', 'Nome de usuário')">
                      <mat-icon class="cw-ml-row-icon">person_outline</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>{{ perfil().nomeUsuario || 'Definir nome de usuário' }}</strong>
                        <span>Nome de usuário.</span>
                      </div>
                      <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                    </button>

                    <div class="cw-ml-row cw-ml-row-static">
                      <mat-icon class="cw-ml-row-icon">verified_user</mat-icon>
                      <div class="cw-ml-row-text">
                        <strong>Verificação em dois fatores (2FA)</strong>
                        <span>Exige código de 6 dígitos enviado por e-mail via RabbitMQ ao entrar com e-mail e senha.</span>
                      </div>
                      <input
                        type="checkbox"
                        class="cw-ml-switch"
                        [checked]="perfil().twoFactorAtivo"
                        (change)="alternar2FA($any($event.target).checked)"
                        aria-label="Ativar ou desativar verificação em dois fatores"
                      />
                    </div>
                  </div>
                </section>

                <!-- MODAL DE VALIDAÇÃO ESTILO MERCADO LIVRE (RabbitMQ OTP) -->
                @if (modalVerifAberto()) {
                  <div class="cw-verif-backdrop" (click)="fecharModalVerif()">
                    <div class="cw-verif-shell" (click)="$event.stopPropagation()">
                      <div class="cw-verif-topbar">
                        <span class="cw-verif-brand">COLDWHEELS SEGURANÇA</span>
                        <button type="button" class="cw-verif-close" (click)="fecharModalVerif()" aria-label="Fechar">×</button>
                      </div>

                      <div class="cw-verif-card">
                        @if (etapaVerif() === 'escolher-canal') {
                          <h2>Valide que esta é a sua conta</h2>
                          <p class="cw-verif-sub">Informe o novo valor para <strong>{{ campoProtegidoLabel() }}</strong>.</p>

                          <div class="cw-verif-channels">
                            <label class="cw-verif-form">
                              <span>Novo valor para {{ campoProtegidoLabel() }}</span>
                              <input type="text" [(ngModel)]="valorProtegidoEdit"
                                [placeholder]="campoProtegidoLabel()" />
                            </label>
                            <button type="button" class="cw-verif-channel" [disabled]="enviandoOtp()"
                              (click)="solicitarOtp()">
                              <span class="cw-ch-circle"><mat-icon>mail_outline</mat-icon></span>
                              <div>
                                <strong>{{ enviandoOtp() ? 'Enviando código...' : 'Enviar código por e-mail' }}</strong>
                                <span>Receba o código de 6 dígitos na sua caixa de entrada</span>
                              </div>
                              <mat-icon class="cw-ml-chevron">chevron_right</mat-icon>
                            </button>
                          </div>

                          <p class="cw-verif-note">
                            Para confirmar um novo e-mail, o código é enviado ao endereço informado. Nas outras alterações, o código vai para o e-mail da conta.
                          </p>
                        } @else {
                          <h2>Confirme o código e atualize</h2>
                          <p class="cw-verif-sub">
                            O código de 6 dígitos foi solicitado para <strong>{{ destinoMascaradoOtp() }}</strong>.
                          </p>

                          <form class="cw-verif-form" (ngSubmit)="confirmarCampoProtegido()">
                            <label>
                              <span>Código de verificação (6 dígitos)</span>
                              <input
                                type="text"
                                name="otpCode"
                                inputmode="numeric"
                                maxlength="6"
                                [(ngModel)]="codigoOtpDigitado"
                                placeholder="000000"
                                class="cw-otp-input"
                                required
                              />
                            </label>

                            @if (erroModal()) {
                              <p class="cw-modal-err">{{ erroModal() }}</p>
                            }

                            <div class="cw-verif-actions">
                              <button type="button" class="cw-btn-sec" (click)="etapaVerif.set('escolher-canal')">Alterar valor</button>
                              <button type="submit" class="cw-btn-pri" [disabled]="enviandoOtp()">
                                {{ enviandoOtp() ? 'Validando...' : 'Validar e salvar' }}
                              </button>
                            </div>
                          </form>
                        }
                      </div>
                    </div>
                  </div>
                }

                <!-- MODAL DE EDIÇÃO DIRETA (Campos não-sensíveis) -->
                @if (modalSimplesAberto()) {
                  <div class="cw-verif-backdrop" (click)="modalSimplesAberto.set(false)">
                    <div class="cw-simple-modal" (click)="$event.stopPropagation()">
                      <header class="cw-simple-head">
                        <h3>Editar {{ campoSimplesLabel() }}</h3>
                        <button type="button" class="cw-verif-close-dark" (click)="modalSimplesAberto.set(false)">×</button>
                      </header>
                      <form class="cw-verif-form" (ngSubmit)="salvarCampoSimples()">
                        <label>
                          <span>{{ campoSimplesLabel() }}</span>
                          <input type="text" name="valSimples" [(ngModel)]="valorSimplesEdit" [placeholder]="campoSimplesLabel()" required />
                        </label>
                        <div class="cw-verif-actions">
                          <button type="button" class="cw-btn-sec" (click)="modalSimplesAberto.set(false)">Cancelar</button>
                          <button type="submit" class="cw-btn-pri">Salvar</button>
                        </div>
                      </form>
                    </div>
                  </div>
                }
              }

              @case ('enderecos') {
                <div class="cw-sec-head">
                  <h1>Gerenciamento de endereços</h1>
                  <button type="button" class="cw-btn-pri" (click)="abrirNovoEndereco()">+ Novo endereço</button>
                </div>

                @if (editandoEndereco()) {
                  <form class="cw-form-box" (ngSubmit)="salvarEndereco()">
                    <h3>{{ endEditId() ? 'Editar endereço' : 'Cadastrar endereço' }}</h3>
                    <div class="cw-maps-import">
                      <label for="acc-maps-url">
                        <mat-icon>share_location</mat-icon>
                        <span>Preencher automaticamente com link do Google Maps</span>
                      </label>
                      <div class="cw-maps-row">
                        <input
                          id="acc-maps-url"
                          type="text"
                          name="mapsUrl"
                          [ngModel]="linkMaps()"
                          (ngModelChange)="linkMaps.set($event)"
                          (paste)="aoColarLinkMaps($event)"
                          placeholder="Cole o link de Compartilhar do Google Maps (ex: https://maps.app.goo.gl/...)"
                        />
                        <button
                          type="button"
                          class="cw-btn-sec"
                          [disabled]="resolvendoMaps() || !linkMaps().trim()"
                          (click)="importarLinkMaps()"
                        >
                          {{ resolvendoMaps() ? 'Buscando...' : 'Preencher' }}
                        </button>
                      </div>
                      @if (erroMaps()) {
                        <span class="cw-maps-err">{{ erroMaps() }}</span>
                      }
                    </div>
                    <div class="cw-form-grid">
                      <label><span>Apelido</span><input type="text" name="ap" [(ngModel)]="endForm.apelido" required /></label>
                      <label><span>Destinatário</span><input type="text" name="dest" [(ngModel)]="endForm.destinatario" required /></label>
                      <label><span>CEP</span><input type="text" name="cep" [(ngModel)]="endForm.cep" required /></label>
                      <label><span>Logradouro</span><input type="text" name="log" [(ngModel)]="endForm.logradouro" required /></label>
                      <div class="cw-num-field">
                        <div class="cw-num-head">
                          <span>Número</span>
                          <label class="cw-sn-toggle">
                            <input type="checkbox" [checked]="ehSemNumero()" (change)="alternarSemNumero($any($event.target).checked)" />
                            Sem número
                          </label>
                        </div>
                        <input
                          type="text"
                          name="num"
                          [(ngModel)]="endForm.numero"
                          [readonly]="ehSemNumero()"
                          [class.cw-input-readonly]="ehSemNumero()"
                          placeholder="Ex: 123"
                          required
                        />
                      </div>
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
                <div class="cw-ml-profile-head">
                  <h1>Cartões</h1>
                  <p class="cw-sub">Passe o mouse sobre seus cartões para visualizar o efeito 3D. Armazenamos apenas os 4 últimos dígitos (simulação segura).</p>
                </div>

                @if (consumer.cartoes().length > 0) {
                  <div class="cw-cards-showcase-grid">
                    @for (c of consumer.cartoes(); track c.id) {
                      <div class="cw-card-tile">
                        <app-tilt-card [tiltLimit]="15" [scale]="1.05" [perspective]="1200" effect="evade" [spotlight]="true">
                          <article class="cw-cc-visual" [class]="'cw-cc-' + c.bandeira.toLowerCase()">
                            <div class="cw-cc-top">
                              <div class="cw-cc-chip" aria-hidden="true">
                                <span></span><span></span><span></span><span></span>
                              </div>
                              <div class="cw-cc-brand-wrap">
                                <span class="cw-cc-contactless" aria-hidden="true">
                                  <mat-icon>contactless</mat-icon>
                                </span>
                                <span class="cw-cc-brand">{{ c.bandeira }}</span>
                              </div>
                            </div>

                            <div class="cw-cc-number">
                              •••• &nbsp;•••• &nbsp;•••• &nbsp;<strong>{{ c.ultimosDigitos }}</strong>
                            </div>

                            <div class="cw-cc-bottom">
                              <div class="cw-cc-meta">
                                <small>TITULAR</small>
                                <strong>{{ c.titular }}</strong>
                              </div>
                              <div class="cw-cc-meta cw-cc-meta-right">
                                <small>VALIDADE</small>
                                <strong>{{ c.validade }}</strong>
                              </div>
                            </div>
                          </article>
                        </app-tilt-card>

                        <div class="cw-card-tile-foot">
                          <span>{{ c.bandeira }} terminado em {{ c.ultimosDigitos }}</span>
                          <button type="button" class="cw-link danger" (click)="removerCartao(c)">Excluir cartão</button>
                        </div>
                      </div>
                    }
                  </div>
                } @else {
                  <div class="cw-ml-card" style="padding:28px;text-align:center;">
                    <p class="cw-sub" style="margin:0;">Nenhum cartão cadastrado ainda. Adicione um cartão abaixo.</p>
                  </div>
                }

                <form class="cw-form-box" (ngSubmit)="adicionarCartao()">
                  <h3>Adicionar novo cartão</h3>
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
                    <label><span>Últimos 4 dígitos</span><input type="text" name="ult" inputmode="numeric" [ngModel]="novoCartao.ultimosDigitos" (ngModelChange)="formatarDigitosCartao($event)" maxlength="4" placeholder="1234" required /></label>
                    <label><span>Titular</span><input type="text" name="tit" [ngModel]="novoCartao.titular" (ngModelChange)="novoCartao.titular = ($event || '').toUpperCase()" style="text-transform:uppercase;" placeholder="NOME IMPRESSO" required /></label>
                    <label><span>Validade</span><input type="text" name="val" inputmode="numeric" [ngModel]="novoCartao.validade" (ngModelChange)="formatarValidadeCartao($event)" maxlength="7" placeholder="MM/AAAA" required /></label>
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
                @if (!auth.admin()) {
                  <section class="cw-google-account">
                    <h2>Conta Google</h2>
                    <p>Vincule uma conta Google para usá-la no próximo login. Você escolhe se quer usar o nome e a foto na loja.</p>
                    <button type="button" class="cw-btn-sec" [disabled]="abrindoGoogle()" (click)="vincularGoogle()">
                      Vincular ou revisar conta Google
                    </button>
                  </section>
                }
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

      @if (confirmandoMapaEndereco()) {
        <app-store-address-map-confirm
          [endereco]="endForm"
          (cancelar)="confirmandoMapaEndereco.set(false)"
          (confirmar)="confirmarESalvarEndereco($event)"
        />
      }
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
    .cw-google-account { padding: 16px; border: 1px solid #d4e2ee; border-radius: 12px; margin-block: 14px; }
    .cw-acc-avatar img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }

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
    .cw-num-field { display: flex; flex-direction: column; gap: 5px; }
    .cw-num-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .cw-num-head > span { font-size: 0.82rem; font-weight: 600; color: #334155; }
    .cw-sn-toggle {
      display: inline-flex !important; flex-direction: row !important; align-items: center; gap: 5px;
      font-size: 0.78rem; font-weight: 600; color: #0284c7; cursor: pointer; user-select: none; margin: 0;
    }
    .cw-sn-toggle input[type="checkbox"] { width: 15px; height: 15px; accent-color: #0284c7; cursor: pointer; margin: 0; }
    .cw-num-field > input {
      padding: 10px 12px; border-radius: 9px; border: 1.5px solid #cbd5e1;
      font-size: 0.92rem; color: #0f172a; background: #fff;
    }
    .cw-num-field > input:focus { outline: none; border-color: #0284c7; }
    .cw-input-readonly { background: #f1f5f9 !important; color: #64748b !important; cursor: not-allowed; }
    .cw-maps-import {
      background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 10px;
      padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
    }
    .cw-maps-import label {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 0.84rem; font-weight: 700; color: #0c4a6e;
    }
    .cw-maps-import label mat-icon { font-size: 18px; width: 18px; height: 18px; color: #0284c7; }
    .cw-maps-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .cw-maps-row input {
      flex: 1; min-width: 220px; padding: 9px 12px; border-radius: 8px;
      border: 1.5px solid #cbd5e1; background: #fff; font-size: 0.88rem; color: #0f172a;
    }
    .cw-maps-row input:focus { outline: none; border-color: #0284c7; }
    .cw-maps-err { color: #dc2626; font-size: 0.8rem; font-weight: 600; }
    .cw-danger-box { border-color: #fecaca; background: #fef2f2; }
    .cw-form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
    .cw-form-grid label { display: grid; gap: 4px; font-size: 0.84rem; font-weight: 600; color: #334155; }
    .cw-form-grid input, .cw-form-grid select { padding: 9px 10px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #0f172a; }
    .cw-form-grid select option { background: #fff; color: #0f172a; }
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

    /* Cards de perfil estilo Mercado Livre */
    .cw-ml-profile-head { margin-bottom: 18px; }
    .cw-ml-profile-head h1 { margin: 0 0 6px; font-size: 1.65rem; font-weight: 700; color: #0f172a; }
    .cw-ml-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      overflow: hidden;
      margin-bottom: 18px;
      box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
    }
    .cw-ml-card-head {
      padding: 18px 24px 14px;
      border-bottom: 1px solid #f1f5f9;
    }
    .cw-ml-card-head h2 {
      margin: 0;
      font-size: 1.12rem;
      font-weight: 700;
      color: #0f172a;
    }
    .cw-ml-rows {
      display: flex;
      flex-direction: column;
    }
    .cw-ml-row {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 24px;
      border: none;
      border-bottom: 1px solid #f1f5f9;
      background: #ffffff;
      text-align: left;
      cursor: pointer;
      transition: background-color 0.14s ease;
    }
    .cw-ml-row:last-child { border-bottom: none; }
    .cw-ml-row:hover { background: #f8fafc; }
    .cw-ml-row-static { cursor: default; }
    .cw-ml-row-static:hover { background: #ffffff; }
    .cw-ml-row-icon {
      color: #475569;
      font-size: 22px;
      width: 22px;
      height: 22px;
      flex-shrink: 0;
    }
    .cw-ml-row-text {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .cw-ml-row-text strong {
      font-size: 0.96rem;
      font-weight: 600;
      color: #0f172a;
      word-break: break-word;
    }
    .cw-ml-row-text span {
      font-size: 0.84rem;
      color: #64748b;
    }
    .cw-ml-verified {
      color: #00a650;
      font-size: 21px;
      width: 21px;
      height: 21px;
      flex-shrink: 0;
    }
    .cw-ml-chevron {
      color: #94a3b8;
      font-size: 20px;
      width: 20px;
      height: 20px;
      flex-shrink: 0;
    }
    .cw-ml-switch {
      appearance: none;
      -webkit-appearance: none;
      width: 42px;
      height: 24px;
      border-radius: 999px;
      background: #cbd5e1;
      position: relative;
      cursor: pointer;
      flex-shrink: 0;
      transition: background 0.18s ease;
    }
    .cw-ml-switch::after {
      content: '';
      position: absolute;
      top: 3px;
      left: 3px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
      transition: transform 0.18s ease;
    }
    .cw-ml-switch:checked { background: #0284c7; }
    .cw-ml-switch:checked::after { transform: translateX(18px); }

    /* Modal de Verificação estilo Mercado Livre */
    .cw-verif-backdrop {
      position: fixed;
      inset: 0;
      z-index: 1300;
      background: rgba(15, 23, 42, 0.58);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .cw-verif-shell {
      width: 100%;
      max-width: 500px;
      border-radius: 14px;
      overflow: hidden;
      background: #f1f5f9;
      box-shadow: 0 24px 64px rgba(15, 23, 42, 0.35);
    }
    .cw-verif-topbar {
      background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
      padding: 16px 22px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      color: #ffffff;
    }
    .cw-verif-brand {
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.1em;
    }
    .cw-verif-close, .cw-verif-close-dark {
      border: none;
      background: transparent;
      font-size: 1.5rem;
      line-height: 1;
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .cw-verif-close { color: #ffffff; }
    .cw-verif-close-dark { color: #64748b; }
    .cw-verif-card {
      background: #ffffff;
      padding: 28px 28px 26px;
    }
    .cw-verif-card h2 {
      margin: 0 0 8px;
      font-size: 1.32rem;
      font-weight: 700;
      color: #0f172a;
    }
    .cw-verif-sub {
      margin: 0 0 22px;
      font-size: 0.9rem;
      color: #475569;
      line-height: 1.45;
    }
    .cw-verif-channels {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .cw-verif-channel {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 14px 16px;
      border: 1.5px solid #cbd5e1;
      border-radius: 12px;
      background: #f8fafc;
      color: #0f172a;
      font-size: 0.95rem;
      font-weight: 700;
      text-align: left;
      cursor: pointer;
      transition: background-color 0.14s ease, border-color 0.14s ease;
    }
    .cw-verif-channel:hover { background: #f0f9ff; border-color: #0284c7; }
    .cw-verif-channel:disabled { opacity: 0.6; cursor: wait; }
    .cw-ch-circle {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #e0f2fe;
      color: #0284c7;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .cw-verif-channel div {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .cw-verif-channel strong { font-size: 0.95rem; color: #0f172a; }
    .cw-verif-channel span { font-size: 0.84rem; color: #64748b; }
    .cw-verif-note {
      margin: 18px 0 0;
      font-size: 0.78rem;
      color: #64748b;
      text-align: center;
    }
    .cw-verif-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .cw-verif-form label {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 0.85rem;
      font-weight: 700;
      color: #1e293b;
    }
    .cw-verif-form input {
      padding: 11px 13px;
      border: 1.5px solid #cbd5e1;
      border-radius: 10px;
      font-size: 0.95rem;
      background: #f8fafc;
      color: #0f172a;
    }
    .cw-verif-form input:focus {
      outline: none;
      background: #ffffff;
      border-color: #0284c7;
    }
    .cw-otp-input {
      text-align: center;
      font-size: 1.45rem !important;
      letter-spacing: 0.42em;
      font-weight: 800;
    }
    .cw-modal-err {
      margin: 0;
      font-size: 0.84rem;
      font-weight: 600;
      color: #dc2626;
    }
    .cw-verif-actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 6px;
    }
    .cw-simple-modal {
      width: 100%;
      max-width: 440px;
      background: #ffffff;
      border-radius: 14px;
      padding: 24px;
      box-shadow: 0 24px 64px rgba(15, 23, 42, 0.35);
    }
    .cw-simple-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
    }
    .cw-simple-head h3 { margin: 0; font-size: 1.15rem; }

    /* Cartões 3D com TiltCard */
    .cw-cards-showcase-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
      gap: 24px;
      margin-bottom: 26px;
    }
    .cw-card-tile {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .cw-cc-visual {
      width: 100%;
      aspect-ratio: 1.586 / 1;
      border-radius: 18px;
      padding: 22px 24px;
      box-sizing: border-box;
      color: #ffffff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      overflow: hidden;
      box-shadow: 0 18px 36px -14px rgba(15, 23, 42, 0.45);
      user-select: none;
    }
    .cw-cc-visual::before {
      content: '';
      position: absolute;
      inset: -40% -20% auto auto;
      width: 220px;
      height: 220px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.18), transparent 70%);
      pointer-events: none;
    }
    .cw-cc-mastercard {
      background: linear-gradient(135deg, #0f172a 0%, #1e293b 52%, #334155 100%);
    }
    .cw-cc-visa {
      background: linear-gradient(135deg, #0369a1 0%, #0284c7 50%, #0c4a6e 100%);
    }
    .cw-cc-elo {
      background: linear-gradient(135deg, #18181b 0%, #27272a 60%, #713f12 100%);
    }
    .cw-cc-amex {
      background: linear-gradient(135deg, #334155 0%, #64748b 50%, #1e293b 100%);
    }
    .cw-cc-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .cw-cc-chip {
      width: 44px;
      height: 32px;
      border-radius: 7px;
      background: linear-gradient(135deg, #fef08a 0%, #eab308 55%, #ca8a04 100%);
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2px;
      padding: 5px;
      box-sizing: border-box;
      box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
    }
    .cw-cc-chip span {
      border: 1px solid rgba(113, 63, 18, 0.35);
      border-radius: 2px;
    }
    .cw-cc-brand-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .cw-cc-contactless mat-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
      opacity: 0.78;
    }
    .cw-cc-brand {
      font-size: 1.05rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .cw-cc-number {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 1.18rem;
      letter-spacing: 0.1em;
      color: rgba(255, 255, 255, 0.92);
    }
    .cw-cc-bottom {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 12px;
    }
    .cw-cc-meta {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .cw-cc-meta-right {
      text-align: right;
      flex-shrink: 0;
    }
    .cw-cc-meta small {
      font-size: 0.64rem;
      letter-spacing: 0.12em;
      opacity: 0.72;
    }
    .cw-cc-meta strong {
      font-size: 0.86rem;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cw-card-tile-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 4px;
      font-size: 0.82rem;
      color: #64748b;
    }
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
  readonly auth = inject(AuthService);
  private readonly perfilService = inject(PerfilService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);

  readonly statusInfo = STATUS_PEDIDO_INFO;
  readonly aba = signal<AbaConta>('visao-geral');
  readonly editandoEndereco = signal(false);
  readonly endEditId = signal<string | null>(null);
  readonly linkMaps = signal('');
  readonly resolvendoMaps = signal(false);
  readonly erroMaps = signal('');
  readonly confirmandoMapaEndereco = signal(false);
  readonly exclusaoSolicitada = signal(false);

  readonly perfil = signal<PerfilUsuarioDto>({
    nomeCompleto: '',
    cpf: '',
    nomePreferencia: '',
    enderecoFiscal: '',
    ocupacao: '',
    emailComunicacao: '',
    telefone: '',
    nomeUsuario: '',
    nomeVerificado: false,
    cpfVerificado: false,
    emailVerificado: true,
    telefoneVerificado: false,
    twoFactorAtivo: true
  });

  // Estado dos modais de edição/verificação OTP
  readonly modalVerifAberto = signal(false);
  readonly etapaVerif = signal<'escolher-canal' | 'inserir-codigo'>('escolher-canal');
  readonly campoProtegidoAtual = signal<'nomeCompleto' | 'cpf' | 'emailComunicacao' | 'telefone'>('nomeCompleto');
  readonly campoProtegidoLabel = signal('');
  readonly destinoMascaradoOtp = signal('');
  readonly enviandoOtp = signal(false);
  readonly erroModal = signal('');
  codigoOtpDigitado = '';
  valorProtegidoEdit = '';

  readonly modalSimplesAberto = signal(false);
  readonly campoSimplesAtual = signal<'nomePreferencia' | 'enderecoFiscal' | 'ocupacao' | 'nomeUsuario'>('nomePreferencia');
  readonly campoSimplesLabel = signal('');
  valorSimplesEdit = '';

  nomePerfil = '';
  emailPerfil = '';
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

  readonly abrindoGoogle = signal(false);

  async vincularGoogle(): Promise<void> {
    this.abrindoGoogle.set(true);
    try {
      await this.auth.iniciarLoginGoogle(true);
    } catch (e) {
      const erro = e as HttpErrorResponse;
      this.ui.mostrarToast(erro.error?.message || 'Não foi possível abrir o vínculo com Google.', 'erro');
      this.abrindoGoogle.set(false);
    }
  }

  ngOnInit(): void {
    void this.enderecos.carregar().catch(() => this.ui.mostrarToast('Falha ao carregar endereços.', 'erro'));
    this.consumer.carregarCatalogo().subscribe();
    const u = this.auth.usuarioAtual();
    this.nomePerfil = u?.nome || 'Cliente ColdWheels';
    this.emailPerfil = u?.email || 'cliente@coldwheels.local';

    if (this.auth.autenticado()) {
      this.perfilService.carregarMeuPerfil().subscribe({
        next: (p) => {
          this.perfil.set(p);
          if (p.nomeCompleto) this.nomePerfil = p.nomeCompleto;
          if (p.emailComunicacao) this.emailPerfil = p.emailComunicacao;
        },
        error: () => {
          this.perfil.update((cur) => ({
            ...cur,
            nomeCompleto: this.nomePerfil,
            emailComunicacao: this.emailPerfil
          }));
        }
      });
    }

    this.route.data.subscribe((d) => {
      this.aba.set((d['abaConta'] as AbaConta) || 'visao-geral');
    });
  }

  emailMascarado(): string {
    const email = this.perfil().emailComunicacao || this.emailPerfil || '';
    if (!email.includes('@')) return '***';
    const [local, dom] = email.split('@');
    return `${local.slice(0, 2)}***@${dom}`;
  }

  abrirVerificacaoProtegida(
    campo: 'nomeCompleto' | 'cpf' | 'emailComunicacao' | 'telefone',
    label: string
  ): void {
    this.campoProtegidoAtual.set(campo);
    this.campoProtegidoLabel.set(label);
    this.valorProtegidoEdit = this.perfil()[campo] || '';
    this.codigoOtpDigitado = '';
    this.erroModal.set('');
    this.etapaVerif.set('escolher-canal');
    this.modalVerifAberto.set(true);
  }

  fecharModalVerif(): void {
    this.modalVerifAberto.set(false);
    this.erroModal.set('');
  }

  solicitarOtp(): void {
    this.enviandoOtp.set(true);
    this.erroModal.set('');
    this.perfilService.solicitarVerificacao(this.campoProtegidoAtual(), 'EMAIL', this.valorProtegidoEdit.trim()).subscribe({
      next: (res) => {
        this.enviandoOtp.set(false);
        this.destinoMascaradoOtp.set(res.destinoMascarado);
        this.etapaVerif.set('inserir-codigo');
        this.ui.mostrarToast(res.mensagem, 'sucesso');
      },
      error: (err: HttpErrorResponse) => {
        this.enviandoOtp.set(false);
        this.ui.mostrarToast(err.error?.erro || 'Não foi possível enviar o código de verificação.', 'erro');
      }
    });
  }

  confirmarCampoProtegido(): void {
    const codigo = this.codigoOtpDigitado.replace(/\D/g, '');
    if (codigo.length !== 6) {
      this.erroModal.set('Informe o código de 6 dígitos enviado para o seu e-mail.');
      return;
    }
    if (!this.valorProtegidoEdit.trim()) {
      this.erroModal.set('Informe o novo valor antes de salvar.');
      return;
    }

    this.enviandoOtp.set(true);
    this.erroModal.set('');
    this.perfilService
      .atualizarCampoProtegido(this.campoProtegidoAtual(), this.valorProtegidoEdit.trim(), codigo)
      .subscribe({
        next: (p) => {
          this.enviandoOtp.set(false);
          this.perfil.set(p);
          if (p.nomeCompleto) this.nomePerfil = p.nomeCompleto;
          if (p.emailComunicacao) this.emailPerfil = p.emailComunicacao;
          this.modalVerifAberto.set(false);
          this.ui.mostrarToast(`${this.campoProtegidoLabel()} verificado e atualizado com sucesso!`, 'sucesso');
        },
        error: (err: HttpErrorResponse) => {
          this.enviandoOtp.set(false);
          this.erroModal.set(err.error?.erro || 'Código inválido ou expirado.');
        }
      });
  }

  abrirEdicaoSimples(
    campo: 'nomePreferencia' | 'enderecoFiscal' | 'ocupacao' | 'nomeUsuario',
    label: string
  ): void {
    this.campoSimplesAtual.set(campo);
    this.campoSimplesLabel.set(label);
    this.valorSimplesEdit = this.perfil()[campo] || '';
    this.modalSimplesAberto.set(true);
  }

  salvarCampoSimples(): void {
    this.perfilService
      .atualizarCampoSimples(this.campoSimplesAtual(), this.valorSimplesEdit.trim())
      .subscribe({
        next: (p) => {
          this.perfil.set(p);
          this.modalSimplesAberto.set(false);
          this.ui.mostrarToast(`${this.campoSimplesLabel()} atualizado!`, 'sucesso');
        },
        error: () => this.ui.mostrarToast('Não foi possível salvar a alteração.', 'erro')
      });
  }

  alternar2FA(ativo: boolean): void {
    this.perfilService.atualizarCampoSimples('twoFactorAtivo', undefined, ativo).subscribe({
      next: (p) => {
        this.perfil.set(p);
        this.ui.mostrarToast(
          ativo
            ? 'Verificação em dois fatores (2FA) ativada para login!'
            : 'Verificação em dois fatores (2FA) desativada no login.',
          'info'
        );
      },
      error: () => this.ui.mostrarToast('Não foi possível alterar a configuração de 2FA.', 'erro')
    });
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
    this.linkMaps.set('');
    this.erroMaps.set('');
    this.endForm = {
      apelido: '', destinatario: this.nomePerfil, cep: '', logradouro: '', numero: '', bairro: '', cidade: '', uf: '', padrao: false
    };
    this.editandoEndereco.set(true);
  }

  aoColarLinkMaps(evento: ClipboardEvent): void {
    const texto = evento.clipboardData?.getData('text')?.trim() || '';
    if (texto && /(maps\.app\.goo\.gl|goo\.gl\/maps|google\.com(\.br)?\/maps|^-?\d{1,2}\.\d+\s*,\s*-?\d{1,3}\.\d+$)/i.test(texto)) {
      setTimeout(() => void this.importarLinkMaps(texto), 0);
    }
  }

  async importarLinkMaps(urlOverride?: string): Promise<void> {
    const url = (urlOverride ?? this.linkMaps()).trim();
    if (!url || this.resolvendoMaps()) return;
    this.linkMaps.set(url);
    this.resolvendoMaps.set(true);
    this.erroMaps.set('');
    try {
      const dados = await this.enderecos.resolverLinkMaps(url);
      if (dados.nomeLocal && !this.endForm.apelido.trim()) this.endForm.apelido = dados.nomeLocal;
      if (dados.cep) this.endForm.cep = dados.cep;
      if (dados.logradouro) this.endForm.logradouro = dados.logradouro;
      if (dados.numero) this.endForm.numero = dados.numero;
      if (dados.bairro) this.endForm.bairro = dados.bairro;
      if (dados.cidade) this.endForm.cidade = dados.cidade;
      if (dados.uf) this.endForm.uf = dados.uf;
      this.endForm.latitude = dados.latitude ?? null;
      this.endForm.longitude = dados.longitude ?? null;
      this.ui.mostrarToast('Endereço preenchido pelo Google Maps! Confira os dados e salve.', 'sucesso');
    } catch (err: any) {
      this.erroMaps.set(err?.error?.erro || 'Não foi possível ler esse link do Google Maps.');
    } finally {
      this.resolvendoMaps.set(false);
    }
  }

  ehSemNumero(): boolean {
    return (this.endForm.numero || '').trim().toUpperCase() === 'S/N';
  }

  alternarSemNumero(marcado: boolean): void {
    if (marcado) {
      this.endForm.numero = 'S/N';
    } else if (this.ehSemNumero()) {
      this.endForm.numero = '';
    }
  }

  editarEndereco(end: EnderecoCliente): void {
    this.endEditId.set(end.id);
    this.endForm = { ...end };
    this.editandoEndereco.set(true);
  }

  salvarEndereco(): void {
    this.confirmandoMapaEndereco.set(true);
  }

  async confirmarESalvarEndereco(enderecoConfirmado: Omit<EnderecoCliente, 'id'>): Promise<void> {
    this.confirmandoMapaEndereco.set(false);
    this.endForm = { ...enderecoConfirmado };
    try {
      await this.enderecos.salvar(this.endForm, this.endEditId() ?? undefined);
      this.editandoEndereco.set(false);
      this.ui.mostrarToast('Endereço e localização no mapa salvos!', 'sucesso');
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

  formatarDigitosCartao(valor: string): void {
    this.novoCartao.ultimosDigitos = (valor || '').replace(/\D/g, '').slice(0, 4);
  }

  formatarValidadeCartao(valor: string): void {
    const d = (valor || '').replace(/\D/g, '').slice(0, 6);
    this.novoCartao.validade = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  }

  adicionarCartao(): void {
    const digitos = this.novoCartao.ultimosDigitos.replace(/\D/g, '');
    const titular = this.novoCartao.titular.trim().toUpperCase();
    const validade = this.novoCartao.validade.trim();

    if (digitos.length !== 4 || !titular) {
      this.ui.mostrarToast('Preencha os 4 últimos dígitos e o nome do titular.', 'erro');
      return;
    }
    const erroVal = this.validarValidadeCartao(validade);
    if (erroVal) {
      this.ui.mostrarToast(erroVal, 'erro');
      return;
    }

    this.consumer.adicionarCartaoSimulado({
      bandeira: this.novoCartao.bandeira,
      ultimosDigitos: digitos,
      titular,
      validade
    });
    this.novoCartao = { bandeira: 'Mastercard', ultimosDigitos: '', titular: '', validade: '' };
    this.ui.mostrarToast('Cartão salvo com segurança!', 'sucesso');
  }

  private validarValidadeCartao(validade: string): string | null {
    const m = /^(\d{2})\/(\d{4})$/.exec(validade);
    if (!m) return 'Informe uma validade válida no formato MM/AAAA.';
    const mes = Number(m[1]);
    const ano = Number(m[2]);
    if (mes < 1 || mes > 12) return 'Mês de validade inválido (use de 01 a 12).';
    const hoje = new Date();
    const anoAtual = hoje.getFullYear();
    const mesAtual = hoje.getMonth() + 1;
    if (ano < anoAtual || (ano === anoAtual && mes < mesAtual)) {
      return 'Este cartão está vencido. Informe uma validade futura (MM/AAAA).';
    }
    return null;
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
