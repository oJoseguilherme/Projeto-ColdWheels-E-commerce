import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { EMPTY, Subscription, catchError, exhaustMap, finalize, of, timer } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CobrancaPix, PagamentoPixService } from '../../../services/pagamento-pix.service';
import { PerfilService } from '../../../services/perfil.service';

import { EnderecosLojaService } from '../../../services/enderecos-loja.service';
import { AuthService } from '../../../auth/auth.service';
import { CartService } from '../../../services/cart.service';
import { FormaPagamento, NOMES_PAGAMENTO, Pedido, PedidoService, ROTULOS_STATUS_PEDIDO } from '../../../services/pedido.service';
import {
  EnderecoCliente,
  OpcaoFrete,
  StoreConsumerService
} from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { ViaCepService } from '../../../services/via-cep.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';
import { StoreAddressMapConfirmComponent } from '../shared/store-address-map-confirm/store-address-map-confirm';
import { StoreCardSelectModalComponent } from '../shared/store-card-select-modal/store-card-select-modal';

type EtapaCheckout = 1 | 2 | 3 | 4;

@Component({
  selector: 'app-store-checkout',
  standalone: true,
  providers: [EnderecosLojaService],
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent, StoreAddressMapConfirmComponent, StoreCardSelectModalComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <!-- Stepper visual -->
        @if (!processando() && !pedidoCriado() && !retomadaPix()) {
          <ol class="cw-stepper" aria-label="Etapas do checkout">
            <li [class.active]="etapa() === 1" [class.done]="etapa() > 1" (click)="irEtapa(1)">
              <span>1</span> Identificação
            </li>
            <li [class.active]="etapa() === 2" [class.done]="etapa() > 2" (click)="irEtapa(2)">
              <span>2</span> Entrega
            </li>
            <li [class.active]="etapa() === 3" [class.done]="etapa() > 3" (click)="irEtapa(3)">
              <span>3</span> Pagamento
            </li>
            <li [class.active]="etapa() === 4" (click)="irEtapa(4)">
              <span>4</span> Revisão
            </li>
          </ol>
        }

        @if (processando()) {
          <section class="cw-result-card">
            <div class="cw-spinner"></div>
            <h1>Registrando seu pedido...</h1>
            <p>Conferindo preços e disponibilidade dos produtos.</p>
          </section>
        } @else if (pedidoCriado(); as ped) {
          <section
            class="cw-result-card"
            [class.res-confirmado]="ped.status === 'PAGO' || ped.status === 'ENVIADO' || ped.status === 'ENTREGUE'"
            [class.res-pendente]="ped.status === 'PENDENTE'"
            [class.res-recusado]="ped.status === 'CANCELADO'"
          >
            <div class="cw-res-icon">
              <mat-icon>{{ ped.status === 'PAGO' || ped.status === 'ENVIADO' || ped.status === 'ENTREGUE' ? 'check_circle' : ped.status === 'CANCELADO' ? 'cancel' : 'schedule' }}</mat-icon>
            </div>
            <h1>{{ ped.status === 'PAGO' ? 'Pagamento confirmado' : ped.status === 'PENDENTE' ? 'Pedido reservado' : 'Pedido registrado' }}</h1>
            @if (ped.status === 'PENDENTE') {
              <p>O estoque foi reservado até a confirmação do pagamento.</p>
            }
            <dl class="cw-recibo">
              <div><dt>Pedido</dt><dd>{{ ped.numeroPedido }}</dd></div>
              <div><dt>Forma de pagamento</dt><dd>{{ nomesPagamento[ped.pagamento ?? formaPagamento()] }}</dd></div>
              <div><dt>Total do pedido</dt><dd>{{ formatar(ped.quantiaTotal) }}</dd></div>
              <div><dt>Status</dt><dd [class.cw-pendente]="ped.status === 'PENDENTE'">{{ statusPedido[ped.status] }}</dd></div>
            </dl>
            @if (ped.pixReal && ped.status === 'CANCELADO') {
              <p role="status">A cobrança foi encerrada e o estoque foi liberado.</p>
            }
            @if (ped.pixReal && ped.status === 'PENDENTE') {
              <section class="cw-pix" aria-label="Pagar com Pix">
                <h2>Pagar com Pix</h2>
                @if (carregandoPix()) { <p role="status">Solicitando o QR Code…</p> }
                @if (pixFinalizado()) {
                  <p role="status">A cobrança foi encerrada. Consulte o estado do pedido em Meus pedidos.</p>
                }
                @if (cobrancaPix()?.qrCode; as codigo) {
                  <p>Escaneie o QR Code ou copie o código no aplicativo do seu banco.</p>
                  @if (cobrancaPix()?.qrCodeBase64; as imagem) {
                    <img class="cw-pix-qr" [src]="'data:image/png;base64,' + imagem" alt="QR Code Pix deste pedido" />
                  }
                  <label for="ck-pix">Pix copia e cola</label>
                  <input #codigoPix id="ck-pix" readonly [value]="codigo" (focus)="codigoPix.select()" />
                  <button type="button" class="cw-btn-sec" (click)="copiarPix(codigoPix)">Copiar código</button>
                  <p role="status">Aguardando confirmação do Mercado Pago…</p>
                }
                @if (erroPix(); as erro) { <p class="cw-pagamento-aviso" role="alert">{{ erro }}</p> }
                @if (!carregandoPix() && !pixFinalizado() && !cobrancaPix()?.qrCode) {
                  <button type="button" class="cw-btn-sec" (click)="emitirPix(ped)">Buscar cobrança Pix</button>
                }
              </section>
            } @else if (!ped.pixReal) {
              <p class="cw-pagamento-aviso">Pedido de demonstração. Nenhuma cobrança foi gerada.</p>
            }
            <div class="cw-res-actions">
              <a routerLink="/meus-pedidos" class="cw-btn-pri">Ver meus pedidos</a>
              <a routerLink="/" class="cw-btn-sec">Voltar para a loja</a>
            </div>
          </section>
        } @else if (retomadaPix()) {
          <section class="cw-result-card">
            <h1>Pagamento Pix</h1>
            <p role="status">{{ erroPix() || 'Carregando seu pedido…' }}</p>
            <a routerLink="/meus-pedidos" class="cw-btn-sec">Ver meus pedidos</a>
          </section>
        } @else if (cart.itens().length === 0) {
          <section class="cw-result-card">
            <mat-icon style="font-size:48px;width:48px;height:48px;color:#0284c7;">shopping_bag</mat-icon>
            <h1>Seu carrinho está vazio</h1>
            <p>Adicione produtos antes de iniciar o checkout.</p>
            <a routerLink="/loja/catalogo" class="cw-btn-pri">Ir para o catálogo</a>
          </section>
        } @else {
          <div class="cw-checkout-grid">
            <section class="cw-step-panel">
              <!-- ETAPA 1: IDENTIFICAÇÃO -->
              @if (etapa() === 1) {
                <div class="cw-step-banner">
                  <div class="cw-step-title-group">
                    <span class="cw-step-badge">1</span>
                    <div>
                      <h2>Identificação do comprador</h2>
                      <p class="cw-step-sub">Confira os dados da sua conta para continuar.</p>
                    </div>
                  </div>
                  <span class="cw-secure-pill">
                    <mat-icon>verified_user</mat-icon> Ambiente seguro
                  </span>
                </div>

                <div class="cw-form-grid cw-id-grid">
                  <div class="cw-field">
                    <label for="ck-nome">Nome completo <span class="cw-req">*</span></label>
                    <div
                      class="cw-input-wrap"
                      [class.is-error]="tentouAvancarEtapa1() && erroNome()"
                      [class.is-valid]="!erroNome() && nomeComprador.trim().length > 0"
                    >
                      <mat-icon class="cw-field-icon">person_outline</mat-icon>
                      <input
                        id="ck-nome"
                        type="text"
                        [value]="nomeComprador" readonly
                        placeholder="Seu nome completo"
                        autocomplete="name"
                        required
                      />
                      @if (!erroNome() && nomeComprador.trim().length > 0) {
                        <mat-icon class="cw-valid-icon">check_circle</mat-icon>
                      }
                    </div>
                    @if (tentouAvancarEtapa1() && erroNome()) {
                      <span class="cw-field-err">{{ erroNome() }}</span>
                    }
                  </div>

                  <div class="cw-field">
                    <label for="ck-email">E-mail <span class="cw-req">*</span></label>
                    <div
                      class="cw-input-wrap"
                      [class.is-error]="tentouAvancarEtapa1() && erroEmail()"
                      [class.is-valid]="!erroEmail() && emailComprador.trim().length > 0"
                    >
                      <mat-icon class="cw-field-icon">mail_outline</mat-icon>
                      <input
                        id="ck-email"
                        type="email"
                        [value]="emailComprador" readonly
                        placeholder="voce@exemplo.com"
                        autocomplete="email"
                        required
                      />
                      @if (!erroEmail() && emailComprador.trim().length > 0) {
                        <mat-icon class="cw-valid-icon">check_circle</mat-icon>
                      }
                    </div>
                    @if (tentouAvancarEtapa1() && erroEmail()) {
                      <span class="cw-field-err">{{ erroEmail() }}</span>
                    }
                  </div>

                </div>

                <div class="cw-step-footer cw-step-footer-border">
                  <a routerLink="/loja/carrinho" class="cw-btn-sec">
                    <mat-icon>arrow_back</mat-icon> Voltar ao carrinho
                  </a>
                  <button
                    type="button"
                    class="cw-btn-pri"
                    [class.cw-btn-incomplete]="!identificacaoCompleta()"
                    (click)="avancarParaEntrega()"
                  >
                    Continuar para entrega <mat-icon>arrow_forward</mat-icon>
                  </button>
                </div>
              }

              <!-- ETAPA 2: ENDEREÇO E MODALIDADE DE ENTREGA -->
              @if (etapa() === 2) {
                <div class="cw-step-head">
                  <h2>2. Endereço e modalidade de entrega</h2>
                  <button type="button" class="cw-btn-link" (click)="abrirNovoEndereco()">+ Novo endereço</button>
                </div>

                @if (formEnderecoAberto()) {
                  <form class="cw-addr-form" (ngSubmit)="salvarEnderecoForm()">
                    <h3>{{ enderecoEditandoId() ? 'Editar endereço' : 'Cadastrar novo endereço' }}</h3>
                    <div class="cw-maps-import">
                      <label for="ck-maps-url">
                        <mat-icon>share_location</mat-icon>
                        <span>Preencher automaticamente com link do Google Maps</span>
                      </label>
                      <div class="cw-maps-row">
                        <input
                          id="ck-maps-url"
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
                        <span class="cw-field-err">{{ erroMaps() }}</span>
                      }
                    </div>
                    <div class="cw-form-grid">
                      <label><span>Apelido</span><input type="text" name="ap" [(ngModel)]="endForm.apelido" placeholder="Casa, Trabalho..." required /></label>
                      <label><span>Destinatário</span><input type="text" name="dest" [(ngModel)]="endForm.destinatario" required /></label>
                      <label>
                        <span>CEP</span>
                        <div style="display:flex;gap:6px;">
                          <input type="text" name="cep" [(ngModel)]="endForm.cep" placeholder="00000-000" required />
                          <button type="button" class="cw-btn-sec" (click)="buscarCep()">Buscar</button>
                        </div>
                      </label>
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
                      <label><span>Complemento</span><input type="text" name="comp" [(ngModel)]="endForm.complemento" /></label>
                      <label><span>Bairro</span><input type="text" name="bai" [(ngModel)]="endForm.bairro" required /></label>
                      <label><span>Cidade</span><input type="text" name="cid" [(ngModel)]="endForm.cidade" required /></label>
                      <label><span>UF</span><input type="text" name="uf" [(ngModel)]="endForm.uf" maxlength="2" required /></label>
                    </div>
                    <div class="cw-step-footer">
                      <button type="button" class="cw-btn-sec" (click)="formEnderecoAberto.set(false)">Cancelar</button>
                      <button type="submit" class="cw-btn-pri">Salvar endereço</button>
                    </div>
                  </form>
                } @else {
                  <div class="cw-addr-list">
                    @for (end of enderecos.itens(); track end.id) {
                      <div class="cw-addr-card" [class.active]="enderecoSelecionadoId() === end.id" (click)="selecionarEndereco(end)">
                        <input type="radio" name="addr" [checked]="enderecoSelecionadoId() === end.id" />
                        <div class="cw-addr-body">
                          <strong>{{ end.apelido }} — {{ end.destinatario }}</strong>
                          <span>{{ end.logradouro }}, {{ end.numero }} {{ end.complemento ? '· ' + end.complemento : '' }}</span>
                          <span>{{ end.bairro }} · {{ end.cidade }}/{{ end.uf }} · CEP {{ end.cep }}</span>
                        </div>
                        <div class="cw-addr-actions">
                          <button type="button" class="cw-btn-link" (click)="$event.stopPropagation(); editarEndereco(end)">Editar</button>
                          <button type="button" class="cw-btn-link cw-btn-link-danger" (click)="$event.stopPropagation(); excluirEndereco(end)">Excluir</button>
                        </div>
                      </div>
                    }
                  </div>
                }

                <h3 style="margin:20px 0 10px;font-size:1rem;">Modalidade de entrega</h3>
                <div class="cw-ship-list">
                  @for (op of opcoesEntrega(); track op.id) {
                    <label class="cw-ship-card" [class.active]="entregaSelecionada()?.id === op.id">
                      <input type="radio" name="entrega" [checked]="entregaSelecionada()?.id === op.id" (change)="entregaSelecionada.set(op)" />
                      <div>
                        <strong>{{ op.nome }}</strong>
                        <small>{{ op.prazo }} — {{ op.descricao }}</small>
                      </div>
                      <span class="cw-ship-price">{{ op.valor === 0 ? 'Grátis' : formatar(op.valor) }}</span>
                    </label>
                  }
                </div>

                <div class="cw-step-footer cw-step-footer-border">
                  <button type="button" class="cw-btn-sec" (click)="etapa.set(1)">
                    <mat-icon>arrow_back</mat-icon> Voltar
                  </button>
                  <button type="button" class="cw-btn-pri" (click)="avancarParaPagamento()">
                    Continuar para pagamento <mat-icon>arrow_forward</mat-icon>
                  </button>
                </div>
              }

              <!-- ETAPA 3: FORMA DE PAGAMENTO -->
              @if (etapa() === 3) {
                <h2>Forma de pagamento</h2>
                <fieldset class="cw-pay-methods">
                  <legend>Como você prefere pagar?</legend>
                  @for (opcao of meiosPagamento; track opcao.id) {
                    <label class="cw-pay-option" [class.active]="formaPagamento() === opcao.id" (click)="selecionarFormaPagamento(opcao.id)">
                      <input type="radio" name="pagamento" [value]="opcao.id" [checked]="formaPagamento() === opcao.id" [disabled]="opcao.id === 'PIX' && !pixAtivo()" (change)="selecionarFormaPagamento(opcao.id)" />
                      <mat-icon aria-hidden="true">{{ opcao.icone }}</mat-icon>
                      <span><strong>{{ nomesPagamento[opcao.id] }}</strong><small>{{ opcao.id === 'PIX' && !pixAtivo() ? 'Indisponível no momento' : opcao.descricao }}</small></span>
                    </label>
                  }
                </fieldset>
                @if (formaPagamento() === 'PIX') {
                  <div class="cw-cpf-pix-box">
                    <label for="ck-cpf-pix">
                      <span>CPF do pagador <strong>(obrigatório para gerar o Pix)</strong></span>
                    </label>
                    <div class="cw-cpf-pix-row">
                      <input
                        id="ck-cpf-pix"
                        type="text"
                        inputmode="numeric"
                        maxlength="14"
                        [ngModel]="cpfPagador()"
                        (ngModelChange)="aoDigitarCpf($event)"
                        placeholder="000.000.000-00"
                        autocomplete="off"
                      />
                      <button
                        type="button"
                        class="cw-btn-sec"
                        [disabled]="salvandoCpf()"
                        (click)="salvarCpfRapido()"
                      >
                        {{ salvandoCpf() ? 'Salvando...' : 'Salvar CPF' }}
                      </button>
                    </div>
                    @if (erroCpf()) {
                      <span class="cw-field-err">{{ erroCpf() }}</span>
                    } @else if (cpfSalvoNoPerfil()) {
                      <small class="cw-cpf-ok">
                        <mat-icon>check_circle</mat-icon> CPF cadastrado e pronto para gerar o QR Code Pix.
                      </small>
                    } @else {
                      <small class="cw-cpf-hint">Salvo automaticamente na sua conta para os próximos pedidos.</small>
                    }
                  </div>
                } @else if (formaPagamento() === 'CARTAO') {
                  <div class="cw-card-selected-box">
                    @if (cartaoAtual(); as card) {
                      <div>
                        <strong>{{ card.bandeira }} •••• {{ card.ultimosDigitos }}</strong>
                        <small>{{ card.titular }} · Validade {{ card.validade }}</small>
                      </div>
                      <button type="button" class="cw-btn-sec" (click)="modalCartoesAberto.set(true)">Trocar cartão</button>
                    } @else {
                      <div>
                        <strong>Nenhum cartão selecionado</strong>
                        <small>Escolha um cartão salvo ou cadastre um novo agora.</small>
                      </div>
                      <button type="button" class="cw-btn-sec" (click)="modalCartoesAberto.set(true)">Escolher / Cadastrar cartão</button>
                    }
                  </div>
                  <p class="cw-pagamento-aviso">Cartão e boleto são demonstrativos. Nenhuma cobrança será gerada.</p>
                } @else {
                  <p class="cw-pagamento-aviso">Cartão e boleto são demonstrativos. Nenhuma cobrança será gerada.</p>
                }

                <div class="cw-step-footer">
                  <button type="button" class="cw-btn-sec" (click)="etapa.set(2)">Voltar</button>
                  <button type="button" class="cw-btn-pri" [disabled]="salvandoCpf()" (click)="avancarParaRevisao()">Revisar pedido</button>
                </div>
              }

              <!-- ETAPA 4: REVISÃO FINAL -->
              @if (etapa() === 4) {
                <h2>4. Revisão final do pedido</h2>
                <div class="cw-review-blocks">
                  <div class="cw-rev-box">
                    <h4>Comprador</h4>
                    <p>{{ nomeComprador }} · {{ emailComprador }}</p>
                  </div>
                  @if (enderecoAtual(); as end) {
                    <div class="cw-rev-box">
                      <h4>Entrega ({{ entregaSelecionada()?.nome }})</h4>
                      <p>{{ end.logradouro }}, {{ end.numero }} — {{ end.bairro }}, {{ end.cidade }}/{{ end.uf }} (CEP {{ end.cep }})</p>
                    </div>
                  }
                  <div class="cw-rev-box">
                    <h4>Pagamento</h4>
                    <p>
                      {{ nomesPagamento[formaPagamento()] }} · {{ formatar(total()) }}
                    </p>
                  </div>
                </div>

                <div class="cw-step-footer">
                  <button type="button" class="cw-btn-sec" [disabled]="!entregaSelecionada()" (click)="etapa.set(3)">Voltar</button>
                  <button type="button" class="cw-btn-pri" (click)="confirmarPedido()">{{ formaPagamento() === 'PIX' ? 'Gerar Pix' : 'Reservar pedido' }} · {{ formatar(total()) }}</button>
                </div>
              }
            </section>

            <!-- Resumo lateral -->
            <aside class="cw-order-summary">
              <h3>Resumo do pedido</h3>
              <div class="cw-mini-items">
                @for (it of cart.itens(); track it.tipo + '-' + it.id) {
                  <div class="cw-mini-item">
                    <img [src]="it.imagemUrl" [alt]="it.nome" />
                    <div>
                      <strong>{{ it.nome }}</strong>
                      <small>{{ it.quantidade }}x · {{ formatar(it.preco) }}</small>
                    </div>
                  </div>
                }
              </div>
              <hr />
              <div class="cw-srow"><span>Subtotal</span><span>{{ formatar(cart.subtotal()) }}</span></div>
              @if (desconto() > 0) {
                <div class="cw-srow green"><span>Desconto</span><span>− {{ formatar(desconto()) }}</span></div>
              }
              <div class="cw-srow">
                <span>Frete</span>
                <span class="green">{{ valorFrete() === 0 ? 'Grátis' : formatar(valorFrete()) }}</span>
              </div>
              <div class="cw-stotal"><span>Total</span><strong>{{ formatar(total()) }}</strong></div>
            </aside>
          </div>
        }
      </main>

      <app-store-footer />

      @if (confirmandoMapaEndereco()) {
        <app-store-address-map-confirm
          [endereco]="endForm"
          (cancelar)="confirmandoMapaEndereco.set(false)"
          (confirmar)="confirmarESalvarEndereco($event)"
        />
      }

      @if (modalCartoesAberto()) {
        <app-store-card-select-modal
          [cartaoSelecionadoId]="cartaoSelecionadoId()"
          (fechar)="modalCartoesAberto.set(false)"
          (selecionar)="aoSelecionarCartao($event)"
        />
      }
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-container { max-width: 1180px; margin: 0 auto; padding: 22px 16px 48px; }
    .cw-stepper {
      list-style: none; padding: 0; margin: 0 0 24px;
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px;
    }
    .cw-stepper li {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px;
      display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 0.88rem; color: #64748b; cursor: pointer;
    }
    .cw-stepper li span {
      width: 26px; height: 26px; border-radius: 50%; background: #e2e8f0; color: #334155;
      display: inline-flex; align-items: center; justify-content: center; font-size: 0.82rem;
    }
    .cw-stepper li.active { border-color: #0284c7; color: #0284c7; background: #f0f9ff; }
    .cw-stepper li.active span { background: #0284c7; color: #fff; }
    .cw-stepper li.done { border-color: #10b981; color: #047857; }
    .cw-stepper li.done span { background: #10b981; color: #fff; }
    .cw-checkout-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 22px; align-items: start; }
    .cw-step-panel, .cw-order-summary {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 18px;
      padding: 28px;
      box-shadow: 0 12px 32px -14px rgba(15, 23, 42, 0.1), 0 2px 6px rgba(15, 23, 42, 0.04);
    }
    .cw-step-panel h2 { margin: 0 0 18px; font-size: 1.25rem; color: #0f172a; }
    .cw-step-banner {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 14px;
      padding-bottom: 20px;
      margin-bottom: 22px;
      border-bottom: 1px solid #f1f5f9;
      flex-wrap: wrap;
    }
    .cw-step-title-group {
      display: flex;
      align-items: flex-start;
      gap: 14px;
    }
    .cw-step-badge {
      width: 36px;
      height: 36px;
      border-radius: 11px;
      background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
      color: #ffffff;
      font-weight: 800;
      font-size: 1rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 6px 14px -4px rgba(2, 132, 199, 0.45);
    }
    .cw-step-banner h2 {
      margin: 0;
      font-size: 1.22rem;
      font-weight: 800;
      letter-spacing: -0.01em;
      color: #0f172a;
    }
    .cw-step-sub {
      margin: 4px 0 0;
      font-size: 0.86rem;
      color: #64748b;
      line-height: 1.4;
    }
    .cw-secure-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: 999px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #15803d;
      font-size: 0.76rem;
      font-weight: 700;
      white-space: nowrap;
    }
    .cw-secure-pill mat-icon {
      font-size: 15px;
      width: 15px;
      height: 15px;
    }
    .cw-step-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .cw-step-head h2 { margin: 0; }
    .cw-form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
    .cw-form-grid label { display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; font-weight: 600; color: #334155; }
    .cw-form-grid input, .cw-form-grid select {
      padding: 11px 13px;
      border: 1.5px solid #e2e8f0;
      border-radius: 11px;
      font-size: 0.92rem;
      background: #f8fafc;
      color: #0f172a;
      transition: border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
    }
    .cw-form-grid input::placeholder { color: #94a3b8; }
    .cw-form-grid input:focus, .cw-form-grid select:focus {
      outline: none;
      background: #ffffff;
      border-color: #0284c7;
      box-shadow: 0 0 0 4px rgba(2, 132, 199, 0.12);
    }
    .cw-field {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .cw-field label {
      font-size: 0.84rem;
      font-weight: 700;
      color: #1e293b;
      display: inline-flex;
      flex-direction: row;
      align-items: center;
      gap: 3px;
    }
    .cw-req { color: #0284c7; }
    .cw-input-wrap {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 46px;
      padding: 0 13px;
      border-radius: 12px;
      border: 1.5px solid #e2e8f0;
      background: #f8fafc;
      transition: border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
    }
    .cw-input-wrap:hover {
      border-color: #cbd5e1;
    }
    .cw-input-wrap:focus-within {
      background: #ffffff;
      border-color: #0284c7;
      box-shadow: 0 0 0 4px rgba(2, 132, 199, 0.12);
    }
    .cw-input-wrap.is-error {
      border-color: #ef4444;
      background: #fef2f2;
    }
    .cw-input-wrap.is-error:focus-within {
      box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.14);
    }
    .cw-input-wrap input {
      flex: 1;
      border: none !important;
      background: transparent !important;
      box-shadow: none !important;
      padding: 0 !important;
      height: 100%;
      font-size: 0.94rem;
      color: #0f172a;
      min-width: 0;
    }
    .cw-field-icon {
      font-size: 19px;
      width: 19px;
      height: 19px;
      color: #64748b;
      flex-shrink: 0;
    }
    .cw-input-wrap:focus-within .cw-field-icon {
      color: #0284c7;
    }
    .cw-valid-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: #10b981;
      flex-shrink: 0;
    }
    .cw-field-err {
      font-size: 0.78rem;
      font-weight: 600;
      color: #dc2626;
    }
    .cw-addr-list, .cw-ship-list { display: grid; gap: 10px; }
    .cw-addr-card, .cw-ship-card {
      display: flex; align-items: center; gap: 12px; padding: 14px;
      border: 1.5px solid #e2e8f0; border-radius: 10px; cursor: pointer;
    }
    .cw-addr-card.active, .cw-ship-card.active { border-color: #0284c7; background: #f0f9ff; }
    .cw-addr-body { flex: 1; display: flex; flex-direction: column; gap: 2px; font-size: 0.86rem; color: #475569; }
    .cw-addr-body strong { color: #0f172a; }
    .cw-addr-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
    .cw-btn-link-danger { color: #dc2626 !important; }
    .cw-btn-link-danger:hover { text-decoration: underline; }
    .cw-ship-card div { flex: 1; display: flex; flex-direction: column; font-size: 0.88rem; }
    .cw-ship-card small { color: #64748b; }
    .cw-ship-price { font-weight: 700; color: #00a650; }
    .cw-addr-form { padding: 16px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 16px; }
    .cw-addr-form h3 { margin: 0 0 12px; font-size: 1rem; }
    .cw-pay-methods { display: grid; gap: 10px; margin: 12px 0; padding: 0; border: 0; }
    .cw-pay-methods legend { margin-bottom: 10px; font-size: .92rem; color: #475569; }
    .cw-pay-option { display: grid; grid-template-columns: auto auto 1fr; align-items: center; gap: 12px;
      min-height: 72px; padding: 10px 14px; border: 1px solid #cbd5e1; border-radius: 12px; cursor: pointer; color: #334155; background: #f1f5f9; }
    .cw-pay-option.active { border-color: #0369a1; background: #f0f9ff; color: #075985; }
    .cw-pay-option:has(input:focus-visible) { outline: 2px solid #0369a1; outline-offset: 2px; }
    .cw-pay-option:has(input:disabled) { cursor: not-allowed; }
    .cw-pix { display: grid; justify-items: center; gap: 10px; width: 100%; max-width: 28rem; margin: 1rem auto; }
    .cw-pix p, .cw-pix h2 { margin: 0; }
    .cw-pix input { width: 100%; min-width: 0; padding: .65rem; border: 1px solid #94a3b8; border-radius: 8px; }
    .cw-pix-qr { width: min(240px, 100%); aspect-ratio: 1; padding: 8px; background: white; image-rendering: pixelated; }
    .cw-pay-option input { width: 17px; height: 17px; accent-color: #0369a1; }
    .cw-pay-option mat-icon { color: #475569; }
    .cw-pay-option.active mat-icon { color: #0369a1; }
    .cw-pay-option small { display: block; color: #475569; margin-top: 4px; }
    .cw-pagamento-aviso { margin: 12px 0; padding: 12px 14px; border-radius: 10px;
      background: #f1f5f9; color: #334155; font-size: .9rem; line-height: 1.45; }
    .cw-recibo { box-sizing: border-box; width: 100%; margin: 6px 0; border: 1px solid #e2e8f0; border-radius: 12px; padding: 4px 14px; }
    .cw-recibo div { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding: 10px 0; text-align: left; }
    .cw-recibo div + div { border-top: 1px solid #e2e8f0; }
    .cw-recibo dd { margin: 0; font-weight: 650; overflow-wrap: anywhere; }
    .cw-pendente { color: #92400e; }
    .cw-review-blocks { display: grid; gap: 12px; }
    .cw-rev-box { padding: 14px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; }
    .cw-rev-box h4 { margin: 0 0 4px; font-size: 0.9rem; color: #0369a1; }
    .cw-rev-box p { margin: 0; font-size: 0.9rem; color: #334155; }
    .cw-step-footer { margin-top: 24px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .cw-step-footer-border { padding-top: 20px; border-top: 1px solid #f1f5f9; }
    .cw-btn-pri, .cw-btn-sec, .cw-btn-link {
      padding: 11px 22px; border-radius: 12px; font-weight: 700; font-size: 0.92rem;
      text-decoration: none; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      transition: transform 0.15s ease, filter 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
    }
    .cw-btn-pri mat-icon, .cw-btn-sec mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .cw-btn-pri {
      background: linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%);
      color: #fff;
      border: none;
      box-shadow: 0 8px 18px -6px rgba(2, 132, 199, 0.55);
    }
    .cw-btn-pri:hover { filter: brightness(1.05); transform: translateY(-1px); }
    .cw-btn-pri.cw-btn-incomplete { opacity: 0.82; }
    .cw-btn-sec { background: #ffffff; color: #334155; border: 1.5px solid #e2e8f0; }
    .cw-btn-sec:hover { background: #f8fafc; border-color: #cbd5e1; color: #0f172a; }
    .cw-btn-link { background: transparent; border: none; color: #0284c7; padding: 6px 10px; }
    .cw-order-summary { position: sticky; top: 88px; display: flex; flex-direction: column; gap: 10px; }
    .cw-order-summary h3 { margin: 0 0 6px; }
    .cw-mini-items { display: grid; gap: 10px; max-height: 260px; overflow-y: auto; }
    .cw-mini-item { display: flex; align-items: center; gap: 10px; font-size: 0.85rem; }
    .cw-mini-item img { width: 48px; height: 48px; object-fit: contain; background: #f8fafc; border-radius: 8px; padding: 4px; }
    .cw-mini-item div { display: flex; flex-direction: column; }
    .cw-mini-item small { color: #64748b; }
    .cw-order-summary hr { border: none; border-top: 1px solid #e2e8f0; margin: 4px 0; }
    .cw-srow { display: flex; justify-content: space-between; font-size: 0.9rem; }
    .cw-srow .green, .cw-srow.green { color: #00a650; font-weight: 700; }
    .cw-stotal { display: flex; justify-content: space-between; font-size: 1.15rem; padding-top: 8px; border-top: 1px solid #e2e8f0; }
    .cw-result-card {
      max-width: 620px; margin: 24px auto; background: #fff; border: 1px solid #e2e8f0;
      border-radius: 18px; padding: 42px 28px; text-align: center;
      display: flex; flex-direction: column; align-items: center; gap: 14px;
    }
    .cw-res-icon { width: 68px; height: 68px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #e0f2fe; color: #0284c7; }
    .cw-res-icon mat-icon { font-size: 38px; width: 38px; height: 38px; }
    .res-confirmado .cw-res-icon { background: #dcfce7; color: #15803d; }
    .res-pendente .cw-res-icon { background: #fef3c7; color: #b45309; }
    .res-recusado .cw-res-icon, .res-expirado .cw-res-icon { background: #fee2e2; color: #dc2626; }
    .cw-res-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 8px; }
    .cw-cpf-pix-box {
      margin: 14px 0 6px; padding: 14px 16px; border-radius: 12px;
      background: #f0f9ff; border: 1px solid #bae6fd;
      display: flex; flex-direction: column; gap: 8px;
    }
    .cw-cpf-pix-box label { font-size: 0.88rem; color: #0c4a6e; font-weight: 600; }
    .cw-cpf-pix-box label strong { font-weight: 500; color: #475569; }
    .cw-cpf-pix-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .cw-cpf-pix-row input {
      flex: 1; min-width: 190px; padding: 10px 12px; border-radius: 9px;
      border: 1.5px solid #cbd5e1; background: #fff; font-size: 0.95rem;
      letter-spacing: 0.04em; color: #0f172a;
    }
    .cw-cpf-pix-row input:focus { outline: none; border-color: #0284c7; }
    .cw-cpf-ok {
      display: inline-flex; align-items: center; gap: 5px;
      color: #15803d; font-size: 0.82rem; font-weight: 600;
    }
    .cw-cpf-ok mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-cpf-hint { color: #64748b; font-size: 0.8rem; }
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
      padding: 12px 14px; margin-bottom: 14px; display: flex; flex-direction: column; gap: 8px;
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
    .cw-card-selected-box {
      margin: 12px 0 4px; padding: 12px 16px; border-radius: 12px;
      background: #f0f9ff; border: 1px solid #bae6fd;
      display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
    }
    .cw-card-selected-box div { display: flex; flex-direction: column; gap: 2px; }
    .cw-card-selected-box strong { color: #0c4a6e; font-size: 0.92rem; }
    .cw-card-selected-box small { color: #475569; font-size: 0.8rem; }
    .cw-spinner {
      width: 48px; height: 48px; border-radius: 50%;
      border: 4px solid #e2e8f0; border-top-color: #0284c7; animation: cwSpin 0.8s linear infinite;
    }
    @keyframes cwSpin { to { transform: rotate(360deg); } }
    @media (max-width: 920px) {
      .cw-checkout-grid { grid-template-columns: 1fr; }
      .cw-stepper { grid-template-columns: 1fr 1fr; }
      .cw-form-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class StoreCheckoutComponent implements OnInit {
  readonly enderecos = inject(EnderecosLojaService);
  private readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly pedidoService = inject(PedidoService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);
  private readonly viaCep = inject(ViaCepService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly pix = inject(PagamentoPixService);
  private readonly perfilService = inject(PerfilService);
  private readonly destroyRef = inject(DestroyRef);
  private pollingPix?: Subscription;

  readonly cpfPagador = signal('');
  readonly cpfSalvo = signal('');
  readonly salvandoCpf = signal(false);
  readonly erroCpf = signal('');
  readonly cpfSalvoNoPerfil = computed(() => {
    const atual = this.cpfPagador().replace(/\D/g, '');
    const salvo = this.cpfSalvo().replace(/\D/g, '');
    return atual.length === 11 && atual === salvo;
  });

  readonly pixAtivo = signal(false);
  readonly retomadaPix = signal(false);
  readonly erroPix = signal('');
  readonly carregandoPix = signal(false);
  readonly cobrancaPix = signal<CobrancaPix | null>(null);
  readonly pixFinalizado = computed(() => ['cancelled', 'rejected', 'refunded', 'charged_back'].includes(this.cobrancaPix()?.status ?? ''));

  readonly etapa = signal<EtapaCheckout>(1);
  readonly processando = signal(false);
  readonly pedidoCriado = signal<Pedido | null>(null);

  readonly tentouAvancarEtapa1 = signal(false);

  nomeComprador = '';
  emailComprador = '';

  readonly enderecoSelecionadoId = signal('');
  readonly formEnderecoAberto = signal(false);
  readonly enderecoEditandoId = signal<string | null>(null);
  readonly linkMaps = signal('');
  readonly resolvendoMaps = signal(false);
  readonly erroMaps = signal('');
  readonly confirmandoMapaEndereco = signal(false);
  endForm: Omit<EnderecoCliente, 'id'> = this.novoEndVazio();

  readonly opcoesEntrega = signal<OpcaoFrete[]>([]);
  readonly entregaSelecionada = signal<OpcaoFrete | null>(null);

  readonly nomesPagamento = NOMES_PAGAMENTO;
  readonly statusPedido = ROTULOS_STATUS_PEDIDO;
  readonly meiosPagamento: { id: FormaPagamento; icone: string; descricao: string }[] = [
    { id: 'PIX', icone: 'pix', descricao: 'Pagamento à vista por transferência instantânea' },
    { id: 'CARTAO', icone: 'credit_card', descricao: 'Pagamento à vista no cartão de crédito' },
    { id: 'BOLETO', icone: 'receipt_long', descricao: 'Pagamento à vista por boleto bancário' }
  ];
  readonly formaPagamento = signal<FormaPagamento>('BOLETO');
  readonly modalCartoesAberto = signal(false);
  readonly cartaoSelecionadoId = signal<string | null>(null);
  readonly cartaoAtual = computed(() => {
    const id = this.cartaoSelecionadoId();
    const lista = this.consumer.cartoes();
    return (id ? lista.find((c) => c.id === id) : null) ?? lista.find((c) => c.padrao) ?? lista[0] ?? null;
  });


  readonly enderecoAtual = computed(() =>
    this.enderecos.itens().find((e) => e.id === this.enderecoSelecionadoId()) ?? this.enderecos.itens()[0]
  );

  readonly desconto = computed(() => {
    const c = this.consumer.cupomAtivo();
    return c?.percentual ? Math.round(Math.round(this.cart.subtotal() * 100) * c.percentual / 100) / 100 : 0;
  });

  readonly valorFrete = computed(() => this.consumer.cupomAtivo()?.freteGratis ? 0 : this.entregaSelecionada()?.valor ?? 0);

  readonly total = computed(() =>
    Math.max(0, this.cart.subtotal() - this.desconto() + this.valorFrete())
  );

  async ngOnInit(): Promise<void> {
    const parametroPix = this.rota.snapshot.queryParamMap.get('pix');
    if (parametroPix !== null) {
      this.retomadaPix.set(true);
      const id = Number(parametroPix);
      if (!Number.isSafeInteger(id) || id <= 0) {
        this.erroPix.set('Pedido inválido.');
        return;
      }
      const titular = this.auth.sessao().subject;
      this.pedidoService.getMeuPedidoById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: pedido => {
          if (titular !== this.auth.sessao().subject) return;
          if (!pedido.pixReal) {
            this.erroPix.set('Este pedido não possui pagamento Pix online.');
            return;
          }
          this.pedidoCriado.set(pedido);
          if (pedido.status === 'PENDENTE') this.emitirPix(pedido);
        },
        error: () => this.erroPix.set('Não foi possível abrir o pedido.')
      });
      return;
    }

    this.pix.disponibilidade().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ ativo }) => {
        this.pixAtivo.set(ativo);
        if (ativo && this.etapa() < 3) this.formaPagamento.set('PIX');
      },
      error: () => this.pixAtivo.set(false)
    });
    this.perfilService.carregarMeuPerfil().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(() => of(null))
    ).subscribe((perfil) => {
      if (perfil?.cpf) {
        const formatado = this.formatarCpf(perfil.cpf);
        this.cpfPagador.set(formatado);
        this.cpfSalvo.set(formatado);
      }
    });
    try { await this.enderecos.carregar(); }
    catch { this.ui.mostrarToast('Falha ao carregar endereços.', 'erro'); }
    const user = this.auth.usuarioAtual();
    if (user) {
      this.nomeComprador = user.nome || '';
      this.emailComprador = user.email || '';
    }
    const padrao = this.enderecos.itens().find((e) => e.padrao) ?? this.enderecos.itens()[0];
    if (padrao) {
      this.selecionarEndereco(padrao);
    } else {
      const ops = this.consumer.simularFrete('');
      this.opcoesEntrega.set(ops);
      this.entregaSelecionada.set(ops[0]);
      this.endForm = this.novoEndVazio();
      this.endForm.destinatario = this.nomeComprador;
      this.formEnderecoAberto.set(true);
    }
  }

  irEtapa(n: EtapaCheckout): void {
    if (n <= this.etapa()) this.etapa.set(n);
  }

  selecionarFormaPagamento(forma: FormaPagamento): void {
    if (forma === 'PIX' && !this.pixAtivo()) return;
    this.formaPagamento.set(forma);
    if (forma === 'CARTAO') {
      this.modalCartoesAberto.set(true);
    }
  }

  aoSelecionarCartao(cartao: { id: string; bandeira: string; ultimosDigitos: string }): void {
    this.cartaoSelecionadoId.set(cartao.id);
    this.modalCartoesAberto.set(false);
    this.ui.mostrarToast(`Cartão ${cartao.bandeira} •••• ${cartao.ultimosDigitos} selecionado.`, 'sucesso');
  }

  aoDigitarCpf(valor: string): void {
    this.erroCpf.set('');
    this.cpfPagador.set(this.formatarCpf(valor));
  }

  salvarCpfRapido(aoConcluir?: () => void): void {
    const digitos = this.cpfPagador().replace(/\D/g, '');
    if (!this.cpfMatematicamenteValido(digitos)) {
      this.erroCpf.set('Informe um CPF válido com 11 dígitos.');
      return;
    }
    this.salvandoCpf.set(true);
    this.erroCpf.set('');
    this.perfilService
      .atualizarCampoSimples('cpf', digitos)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvandoCpf.set(false))
      )
      .subscribe({
        next: (perfil) => {
          const formatado = this.formatarCpf(perfil.cpf || digitos);
          this.cpfPagador.set(formatado);
          this.cpfSalvo.set(formatado);
          this.ui.mostrarToast('CPF salvo com sucesso!', 'sucesso');
          aoConcluir?.();
        },
        error: (err) => {
          this.erroCpf.set(err?.error?.erro || 'Não foi possível salvar o CPF. Verifique os números.');
        }
      });
  }

  avancarParaRevisao(): void {
    if (this.formaPagamento() !== 'PIX') {
      this.etapa.set(4);
      return;
    }
    if (this.cpfSalvoNoPerfil()) {
      this.etapa.set(4);
      return;
    }
    this.salvarCpfRapido(() => this.etapa.set(4));
  }

  private formatarCpf(valor: string): string {
    const d = (valor || '').replace(/\D/g, '').slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  }

  private cpfMatematicamenteValido(d: string): boolean {
    if (!/^[0-9]{11}$/.test(d) || /^([0-9])\1{10}$/.test(d)) return false;
    for (let tamanho = 9; tamanho <= 10; tamanho++) {
      let soma = 0;
      for (let i = 0; i < tamanho; i++) soma += Number(d[i]) * (tamanho + 1 - i);
      if (((soma * 10) % 11) % 10 !== Number(d[tamanho])) return false;
    }
    return true;
  }

  erroNome(): string {
    const n = this.nomeComprador.trim();
    if (!n) return 'Informe seu nome completo.';
    return '';
  }

  erroEmail(): string {
    const e = this.emailComprador.trim();
    if (!e) return 'Informe seu e-mail.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Informe um e-mail válido.';
    return '';
  }

  identificacaoCompleta(): boolean {
    return !this.erroNome() && !this.erroEmail();
  }

  avancarParaEntrega(): void {
    this.tentouAvancarEtapa1.set(true);
    if (!this.identificacaoCompleta()) {
      this.ui.mostrarToast('Complete todos os dados de identificação corretamente para continuar.', 'aviso');
      return;
    }
    if (this.enderecos.itens().length === 0) {
      this.endForm.destinatario = this.endForm.destinatario || this.nomeComprador;
      this.formEnderecoAberto.set(true);
    }
    this.etapa.set(2);
  }

  avancarParaPagamento(): void {
    if (this.formEnderecoAberto() || !this.enderecoAtual()) {
      this.ui.mostrarToast('Cadastre e salve um endereço de entrega antes de continuar.', 'aviso');
      return;
    }
    this.etapa.set(3);
  }

  selecionarEndereco(end: EnderecoCliente): void {
    this.enderecoSelecionadoId.set(end.id);
    const ops = this.consumer.simularFrete(end.cep);
    this.opcoesEntrega.set(ops);
    this.entregaSelecionada.set(ops[0]);
  }

  abrirNovoEndereco(): void {
    this.enderecoEditandoId.set(null);
    this.linkMaps.set('');
    this.erroMaps.set('');
    this.endForm = this.novoEndVazio();
    this.endForm.destinatario = this.nomeComprador;
    this.formEnderecoAberto.set(true);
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
    this.enderecoEditandoId.set(end.id);
    this.endForm = { ...end };
    this.formEnderecoAberto.set(true);
  }

  async excluirEndereco(end: EnderecoCliente): Promise<void> {
    const ok = await this.ui.confirmar({
      titulo: 'Excluir endereço',
      mensagem: `Deseja apagar o endereço "${end.apelido || end.logradouro}"?`,
      confirmarTexto: 'Excluir',
      perigoso: true
    });
    if (!ok) return;
    try {
      await this.enderecos.remover(end.id);
      const restantes = this.enderecos.itens();
      if (restantes.length === 0) {
        this.enderecoSelecionadoId.set('');
        this.abrirNovoEndereco();
      } else if (this.enderecoSelecionadoId() === end.id) {
        this.selecionarEndereco(restantes[0]);
      }
      this.ui.mostrarToast('Endereço excluído com sucesso.', 'info');
    } catch {
      this.ui.mostrarToast('Não foi possível excluir este endereço.', 'erro');
    }
  }

  buscarCep(): void {
    const digits = this.endForm.cep.replace(/\D/g, '');
    if (digits.length < 8) return;
    this.viaCep.consultar(digits).pipe(catchError(() => of(null))).subscribe((res) => {
      if (res && !res.erro) {
        this.endForm.logradouro = res.logradouro || this.endForm.logradouro;
        this.endForm.bairro = res.bairro || this.endForm.bairro;
        this.endForm.cidade = res.localidade || this.endForm.cidade;
        this.endForm.uf = res.uf || this.endForm.uf;
        this.endForm.latitude = null;
        this.endForm.longitude = null;
      }
    });
  }

  salvarEnderecoForm(): void {
    this.endForm.apelido = this.endForm.apelido.trim() || 'Principal';
    this.endForm.destinatario = this.endForm.destinatario.trim() || this.nomeComprador;
    this.confirmandoMapaEndereco.set(true);
  }

  async confirmarESalvarEndereco(enderecoConfirmado: Omit<EnderecoCliente, 'id'>): Promise<void> {
    this.confirmandoMapaEndereco.set(false);
    this.endForm = { ...enderecoConfirmado };
    let salvo: EnderecoCliente;
    try { salvo = await this.enderecos.salvar(this.endForm, this.enderecoEditandoId() ?? undefined); }
    catch { this.ui.mostrarToast('Confira os campos e tente salvar novamente.', 'erro'); return; }
    this.selecionarEndereco(salvo);
    this.formEnderecoAberto.set(false);
    this.ui.mostrarToast('Endereço e localização no mapa salvos com sucesso!', 'sucesso');
  }

  // getRandomValues também funciona no acesso HTTP da rede local.
  private readonly tentativa = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('')
    .replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');

  confirmarPedido(): void {
    if (this.processando() || !this.entregaSelecionada() || this.formEnderecoAberto()) return;
    if (!this.auth.autenticado()) {
      this.auth.exigirLogin('Faça login para finalizar seu pedido na ColdWheels.');
      return;
    }

    const end = this.enderecoAtual();
    if (!end) {
      this.ui.mostrarToast('Selecione um endereço de entrega.', 'aviso');
      this.etapa.set(2);
      return;
    }


    const titular = this.auth.sessao().subject;
    this.processando.set(true);
    this.pedidoService
      .criarMeuPedido({
        tentativa: this.tentativa,
        enderecoId: end.id,
        pagamento: this.formaPagamento(),
        modalidade: this.entregaSelecionada()!.id,
        cupom: this.consumer.cupomAtivo()?.codigo,
        totalEsperado: Number(this.total().toFixed(2)),
        itens: this.cart.itens().map((i) => ({
          tipoProduto: i.tipo,
          idProduto: i.id,
          quantidade: i.quantidade
        }))
      })
      .subscribe({
        next: (pedidoReal) => {
          if (titular !== this.auth.sessao().subject) return;
          this.pedidoCriado.set(pedidoReal);
          this.cart.limpar();
          if (pedidoReal.pixReal && pedidoReal.status === 'PENDENTE') this.emitirPix(pedidoReal);
          this.consumer.removerCupom();
          this.processando.set(false);
          this.ui.mostrarToast(`Pedido ${pedidoReal.numeroPedido} registrado no sistema!`, 'sucesso');
        },
        error: (err) => {
          if (titular !== this.auth.sessao().subject) return;
          this.processando.set(false);
          this.ui.mostrarToast(
            err?.error?.message || 'Não foi possível registrar o pedido no servidor. Tente novamente.',
            'erro'
          );
        }
      });
  }

  emitirPix(pedido: Pedido): void {
    if (this.carregandoPix()) return;
    const titular = this.auth.sessao().subject;
    this.carregandoPix.set(true);
    this.erroPix.set('');
    this.pollingPix?.unsubscribe();
    this.pix.emitir(pedido.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.carregandoPix.set(false))
    ).subscribe({
      next: cobranca => {
        if (titular !== this.auth.sessao().subject) return;
        this.aplicarCobranca(cobranca);
        if (cobranca.statusPedido !== 'PENDENTE' || this.pixFinalizado()) return;
        this.pollingPix = timer(4000, 4000).pipe(
          exhaustMap(() => this.pix.consultar(pedido.id).pipe(catchError(err => {
            this.erroPix.set('Falha temporária ao consultar o Pix. A tela tentará novamente.');
            if (err.status === 401 || err.status === 403) this.pollingPix?.unsubscribe();
            return EMPTY;
          }))),
          takeUntilDestroyed(this.destroyRef)
        ).subscribe(atualizada => {
          if (titular !== this.auth.sessao().subject) {
            this.pollingPix?.unsubscribe();
            return;
          }
          this.erroPix.set('');
          this.aplicarCobranca(atualizada);
          if (atualizada.statusPedido !== 'PENDENTE' || this.pixFinalizado()) this.pollingPix?.unsubscribe();
        });
      },
      error: err => {
        if (titular === this.auth.sessao().subject) {
          this.erroPix.set(err?.error?.message || 'Não foi possível emitir o Pix. Tente novamente.');
        }
      }
    });
  }

  private aplicarCobranca(cobranca: CobrancaPix): void {
    this.cobrancaPix.set(cobranca);
    this.pedidoCriado.update(pedido => pedido ? { ...pedido, status: cobranca.statusPedido } : null);
    if (cobranca.statusPedido === 'PAGO') {
      this.cart.limpar();
      this.consumer.removerCupom();
    }
  }

  async copiarPix(campo: HTMLInputElement): Promise<void> {
    campo.select();
    try {
      await navigator.clipboard.writeText(campo.value);
      this.ui.mostrarToast('Código Pix copiado.', 'sucesso');
    } catch {
      this.ui.mostrarToast('Código selecionado. Use a opção de copiar do seu dispositivo.', 'aviso');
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

  private novoEndVazio(): Omit<EnderecoCliente, 'id'> {
    return {
      apelido: '',
      destinatario: '',
      cep: '',
      logradouro: '',
      numero: '',
      complemento: '',
      bairro: '',
      cidade: '',
      uf: '',
      padrao: false
    };
  }
}
