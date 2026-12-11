import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { catchError, of } from 'rxjs';

import { AuthService } from '../../../auth/auth.service';
import { CartService } from '../../../services/cart.service';
import { Pedido, PedidoService } from '../../../services/pedido.service';
import {
  EnderecoCliente,
  OpcaoFrete,
  StoreConsumerService
} from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { ViaCepService } from '../../../services/via-cep.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';

type EtapaCheckout = 1 | 2 | 3 | 4;
type ResultadoPagamento = 'confirmado' | 'pendente' | 'recusado' | 'expirado';

@Component({
  selector: 'app-store-checkout',
  standalone: true,
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <!-- Stepper visual -->
        @if (!processando() && !resultado()) {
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
            <h1>Processando seu pagamento...</h1>
            <p>Estamos validando os dados com a instituição financeira de forma segura. Aguarde um instante.</p>
          </section>
        } @else if (resultado(); as res) {
          <!-- Telas de Resultado de Pagamento -->
          <section class="cw-result-card" [class]="'res-' + res">
            <div class="cw-res-icon">
              <mat-icon>
                @switch (res) {
                  @case ('confirmado') { check_circle }
                  @case ('pendente') { schedule }
                  @case ('recusado') { cancel }
                  @case ('expirado') { timer_off }
                }
              </mat-icon>
            </div>

            @switch (res) {
              @case ('confirmado') {
                <h1>Pedido confirmado com sucesso!</h1>
                <p>Obrigado por comprar na ColdWheels! Seu pedido <strong>{{ pedidoCriado()?.numeroPedido }}</strong> já foi registrado no sistema e está pronto para envio.</p>
              }
              @case ('pendente') {
                <h1>Pagamento pendente</h1>
                <p>Seu pedido <strong>{{ pedidoCriado()?.numeroPedido }}</strong> foi reservado! Conclua o pagamento via {{ formaPagamento() === 'PIX' ? 'Pix' : 'Boleto' }} para liberar o envio.</p>
                @if (formaPagamento() === 'PIX') {
                  <div class="cw-pix-box">
                    <strong>Código Pix Copia e Cola</strong>
                    <code>00020126580014BR.GOV.BCB.PIX0136coldwheels-pagamentos-oficial5204000053039865802BR</code>
                    <button type="button" class="cw-btn-sec" (click)="copiarCodigo('Pix')">Copiar código Pix</button>
                  </div>
                } @else {
                  <div class="cw-pix-box">
                    <strong>Linha digitável do Boleto</strong>
                    <code>34191.79001 01043.510047 91020.150008 4 98760000014990</code>
                    <button type="button" class="cw-btn-sec" (click)="copiarCodigo('Boleto')">Copiar código de barras</button>
                  </div>
                }
              }
              @case ('recusado') {
                <h1>Pagamento recusado</h1>
                <p>Não foi possível aprovar o pagamento pela operadora. Você pode tentar novamente com outro método ou outro cartão.</p>
              }
              @case ('expirado') {
                <h1>Tempo de pagamento expirado</h1>
                <p>O prazo do código Pix/Boleto expirou antes da confirmação. Gere uma nova cobrança para concluir seu pedido.</p>
              }
            }

            <div class="cw-res-actions">
              @if (res === 'recusado' || res === 'expirado' || res === 'pendente') {
                <button type="button" class="cw-btn-pri" (click)="novaTentativaPagamento()">
                  Tentar pagamento novamente
                </button>
              }
              <a routerLink="/" class="cw-btn-pri">Voltar para a tela inicial</a>
              @if (pedidoCriado(); as ped) {
                <a routerLink="/meus-pedidos" class="cw-btn-sec">Ver meus pedidos</a>
                <a [routerLink]="['/rastrear', ped.id]" class="cw-btn-sec">Acompanhar entrega ao vivo</a>
              }
            </div>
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
                      <p class="cw-step-sub">Preencha todos os dados para emissão da nota fiscal e acompanhamento do pedido.</p>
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
                        [(ngModel)]="nomeComprador"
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
                        [(ngModel)]="emailComprador"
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

                  <div class="cw-field">
                    <label for="ck-cpf">CPF <span class="cw-req">*</span></label>
                    <div
                      class="cw-input-wrap"
                      [class.is-error]="tentouAvancarEtapa1() && erroCpf()"
                      [class.is-valid]="!erroCpf() && cpfComprador.trim().length > 0"
                    >
                      <mat-icon class="cw-field-icon">badge</mat-icon>
                      <input
                        id="ck-cpf"
                        type="text"
                        inputmode="numeric"
                        maxlength="14"
                        [ngModel]="cpfComprador"
                        (ngModelChange)="onCpfInput($event)"
                        placeholder="000.000.000-00"
                        required
                      />
                      @if (!erroCpf() && cpfComprador.trim().length > 0) {
                        <mat-icon class="cw-valid-icon">check_circle</mat-icon>
                      }
                    </div>
                    @if (tentouAvancarEtapa1() && erroCpf()) {
                      <span class="cw-field-err">{{ erroCpf() }}</span>
                    }
                  </div>

                  <div class="cw-field">
                    <label for="ck-tel">Telefone / WhatsApp <span class="cw-req">*</span></label>
                    <div
                      class="cw-input-wrap"
                      [class.is-error]="tentouAvancarEtapa1() && erroTelefone()"
                      [class.is-valid]="!erroTelefone() && telefoneComprador.trim().length > 0"
                    >
                      <mat-icon class="cw-field-icon">phone_iphone</mat-icon>
                      <input
                        id="ck-tel"
                        type="tel"
                        inputmode="numeric"
                        maxlength="15"
                        [ngModel]="telefoneComprador"
                        (ngModelChange)="onTelefoneInput($event)"
                        placeholder="(63) 99999-9999"
                        autocomplete="tel"
                        required
                      />
                      @if (!erroTelefone() && telefoneComprador.trim().length > 0) {
                        <mat-icon class="cw-valid-icon">check_circle</mat-icon>
                      }
                    </div>
                    @if (tentouAvancarEtapa1() && erroTelefone()) {
                      <span class="cw-field-err">{{ erroTelefone() }}</span>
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
                      <label><span>Número</span><input type="text" name="num" [(ngModel)]="endForm.numero" required /></label>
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
                    @for (end of consumer.enderecos(); track end.id) {
                      <div class="cw-addr-card" [class.active]="enderecoSelecionadoId() === end.id" (click)="selecionarEndereco(end)">
                        <input type="radio" name="addr" [checked]="enderecoSelecionadoId() === end.id" />
                        <div class="cw-addr-body">
                          <strong>{{ end.apelido }} — {{ end.destinatario }}</strong>
                          <span>{{ end.logradouro }}, {{ end.numero }} {{ end.complemento ? '· ' + end.complemento : '' }}</span>
                          <span>{{ end.bairro }} · {{ end.cidade }}/{{ end.uf }} · CEP {{ end.cep }}</span>
                        </div>
                        <button type="button" class="cw-btn-link" (click)="$event.stopPropagation(); editarEndereco(end)">Editar</button>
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
                <h2>3. Forma de pagamento</h2>
                <div class="cw-pay-tabs">
                  <button type="button" [class.active]="formaPagamento() === 'PIX'" (click)="formaPagamento.set('PIX')">
                    <mat-icon>pix</mat-icon> Pix (Aprovação imediata)
                  </button>
                  <button type="button" [class.active]="formaPagamento() === 'CARTAO'" (click)="formaPagamento.set('CARTAO')">
                    <mat-icon>credit_card</mat-icon> Cartão de crédito
                  </button>
                  <button type="button" [class.active]="formaPagamento() === 'BOLETO'" (click)="formaPagamento.set('BOLETO')">
                    <mat-icon>receipt_long</mat-icon> Boleto bancário
                  </button>
                </div>

                @if (formaPagamento() === 'PIX') {
                  <div class="cw-pay-detail">
                    <h3>Pagamento instantâneo via Pix</h3>
                    <p>Ao confirmar o pedido, exibiremos o QR Code e o código Copia e Cola válido por 30 minutos. Liberação imediata para envio!</p>
                  </div>
                } @else if (formaPagamento() === 'CARTAO') {
                  <div class="cw-pay-detail">
                    <h3>Cartão de crédito (Simulação segura — dados não armazenados)</h3>
                    <div class="cw-form-grid">
                      <label><span>Nome impresso no cartão</span><input type="text" [(ngModel)]="cartaoTitular" placeholder="COMO NO CARTÃO" autocomplete="off" /></label>
                      <label><span>Número do cartão (fictício)</span><input type="text" [(ngModel)]="cartaoNumero" placeholder="0000 0000 0000 0000" maxlength="19" autocomplete="off" /></label>
                      <label><span>Validade</span><input type="text" [(ngModel)]="cartaoValidade" placeholder="MM/AA" maxlength="5" autocomplete="off" /></label>
                      <label><span>CVV</span><input type="password" [(ngModel)]="cartaoCvv" placeholder="•••" maxlength="4" autocomplete="off" /></label>
                      <label>
                        <span>Parcelamento</span>
                        <select [(ngModel)]="parcelas">
                          @for (n of [1, 2, 3, 4, 5, 6]; track n) {
                            <option [ngValue]="n">{{ n }}x de {{ formatar(total() / n) }} sem juros</option>
                          }
                        </select>
                      </label>
                    </div>
                  </div>
                } @else {
                  <div class="cw-pay-detail">
                    <h3>Boleto bancário</h3>
                    <p>O boleto tem vencimento em 2 dias úteis e compensação bancária em até 1 dia útil após o pagamento.</p>
                  </div>
                }

                <div class="cw-sim-box">
                  <label>
                    <span>Cenário de simulação do pagamento (para demonstração):</span>
                    <select [ngModel]="cenarioSimulado()" (ngModelChange)="cenarioSimulado.set($event)">
                      <option value="confirmado">Pagamento aprovado (padrão)</option>
                      <option value="pendente">Pagamento pendente</option>
                      <option value="recusado">Pagamento recusado</option>
                      <option value="expirado">Pagamento expirado</option>
                    </select>
                  </label>
                </div>

                <div class="cw-step-footer">
                  <button type="button" class="cw-btn-sec" (click)="etapa.set(2)">Voltar</button>
                  <button type="button" class="cw-btn-pri" (click)="etapa.set(4)">Revisar pedido</button>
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
                      {{ formaPagamento() === 'PIX' ? 'Pix à vista' : formaPagamento() === 'BOLETO' ? 'Boleto bancário' : 'Cartão de crédito em ' + parcelas + 'x sem juros' }}
                    </p>
                  </div>
                </div>

                <div class="cw-step-footer">
                  <button type="button" class="cw-btn-sec" (click)="etapa.set(3)">Voltar</button>
                  <button type="button" class="cw-btn-pri" (click)="confirmarPedido()">Confirmar e pagar {{ formatar(total()) }}</button>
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
    .cw-ship-card div { flex: 1; display: flex; flex-direction: column; font-size: 0.88rem; }
    .cw-ship-card small { color: #64748b; }
    .cw-ship-price { font-weight: 700; color: #00a650; }
    .cw-addr-form { padding: 16px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 16px; }
    .cw-addr-form h3 { margin: 0 0 12px; font-size: 1rem; }
    .cw-pay-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
    .cw-pay-tabs button {
      padding: 12px; border-radius: 10px; border: 1.5px solid #cbd5e1; background: #fff;
      display: flex; flex-direction: column; align-items: center; gap: 6px; font-weight: 700; font-size: 0.84rem; cursor: pointer;
    }
    .cw-pay-tabs button.active { border-color: #0284c7; background: #f0f9ff; color: #0369a1; }
    .cw-pay-detail { padding: 16px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0; margin-bottom: 14px; }
    .cw-pay-detail h3 { margin: 0 0 8px; font-size: 0.98rem; }
    .cw-pay-detail p { margin: 0; font-size: 0.88rem; color: #475569; }
    .cw-sim-box { padding: 12px; border-radius: 10px; background: #fffbeb; border: 1px solid #fde68a; font-size: 0.84rem; }
    .cw-sim-box label { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; font-weight: 600; color: #92400e; }
    .cw-sim-box select { padding: 6px 10px; border-radius: 6px; border: 1px solid #fcd34d; }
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
    .cw-pix-box {
      width: 100%; padding: 14px; border-radius: 10px; background: #f8fafc; border: 1px solid #e2e8f0;
      display: grid; gap: 8px;
    }
    .cw-pix-box code { word-break: break-all; font-size: 0.78rem; color: #334155; }
    .cw-res-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 8px; }
    .cw-spinner {
      width: 48px; height: 48px; border-radius: 50%;
      border: 4px solid #e2e8f0; border-top-color: #0284c7; animation: cwSpin 0.8s linear infinite;
    }
    @keyframes cwSpin { to { transform: rotate(360deg); } }
    @media (max-width: 920px) {
      .cw-checkout-grid { grid-template-columns: 1fr; }
      .cw-stepper { grid-template-columns: 1fr 1fr; }
      .cw-form-grid, .cw-pay-tabs { grid-template-columns: 1fr; }
    }
  `]
})
export class StoreCheckoutComponent implements OnInit {
  private readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly pedidoService = inject(PedidoService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);
  private readonly viaCep = inject(ViaCepService);
  private readonly router = inject(Router);

  readonly etapa = signal<EtapaCheckout>(1);
  readonly processando = signal(false);
  readonly resultado = signal<ResultadoPagamento | null>(null);
  readonly pedidoCriado = signal<Pedido | null>(null);

  readonly tentouAvancarEtapa1 = signal(false);

  nomeComprador = '';
  emailComprador = '';
  cpfComprador = '';
  telefoneComprador = '';

  readonly enderecoSelecionadoId = signal('');
  readonly formEnderecoAberto = signal(false);
  readonly enderecoEditandoId = signal<string | null>(null);
  endForm: Omit<EnderecoCliente, 'id'> = this.novoEndVazio();

  readonly opcoesEntrega = signal<OpcaoFrete[]>([]);
  readonly entregaSelecionada = signal<OpcaoFrete | null>(null);

  readonly formaPagamento = signal<'PIX' | 'CARTAO' | 'BOLETO'>('PIX');
  readonly cenarioSimulado = signal<ResultadoPagamento>('confirmado');
  cartaoTitular = '';
  cartaoNumero = '';
  cartaoValidade = '';
  cartaoCvv = '';
  parcelas = 1;

  readonly enderecoAtual = computed(() =>
    this.consumer.enderecos().find((e) => e.id === this.enderecoSelecionadoId()) ?? this.consumer.enderecos()[0]
  );

  readonly desconto = computed(() => {
    const c = this.consumer.cupomAtivo();
    return c?.percentual ? Number(((this.cart.subtotal() * c.percentual) / 100).toFixed(2)) : 0;
  });

  readonly valorFrete = computed(() => this.entregaSelecionada()?.valor ?? 0);

  readonly total = computed(() =>
    Math.max(0, this.cart.subtotal() - this.desconto() + this.valorFrete())
  );

  ngOnInit(): void {
    const user = this.auth.usuarioAtual();
    if (user) {
      this.nomeComprador = user.nome || '';
      this.emailComprador = user.email || '';
    }
    const padrao = this.consumer.enderecos().find((e) => e.padrao) ?? this.consumer.enderecos()[0];
    if (padrao) {
      this.selecionarEndereco(padrao);
    } else {
      const ops = this.consumer.simularFrete('', this.cart.subtotal());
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

  onCpfInput(valor: string): void {
    const digits = (valor || '').replace(/\D/g, '').slice(0, 11);
    let fmt = digits;
    if (digits.length > 9) {
      fmt = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
    } else if (digits.length > 6) {
      fmt = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    } else if (digits.length > 3) {
      fmt = `${digits.slice(0, 3)}.${digits.slice(3)}`;
    }
    this.cpfComprador = fmt;
  }

  onTelefoneInput(valor: string): void {
    const digits = (valor || '').replace(/\D/g, '').slice(0, 11);
    let fmt = digits;
    if (digits.length > 10) {
      fmt = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    } else if (digits.length > 6) {
      fmt = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    } else if (digits.length > 2) {
      fmt = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    } else if (digits.length > 0) {
      fmt = `(${digits}`;
    }
    this.telefoneComprador = fmt;
  }

  erroNome(): string {
    const n = this.nomeComprador.trim();
    if (!n) return 'Informe seu nome completo.';
    if (n.length < 3 || !n.includes(' ')) return 'Informe nome e sobrenome.';
    return '';
  }

  erroEmail(): string {
    const e = this.emailComprador.trim();
    if (!e) return 'Informe seu e-mail.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return 'Informe um e-mail válido.';
    return '';
  }

  erroCpf(): string {
    const digits = this.cpfComprador.replace(/\D/g, '');
    if (!digits) return 'Informe seu CPF.';
    if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return 'Informe um CPF válido com 11 dígitos.';
    let soma = 0;
    for (let i = 0; i < 9; i++) soma += Number(digits[i]) * (10 - i);
    let d1 = (soma * 10) % 11;
    if (d1 === 10) d1 = 0;
    if (d1 !== Number(digits[9])) return 'CPF inválido. Verifique os números digitados.';
    soma = 0;
    for (let i = 0; i < 10; i++) soma += Number(digits[i]) * (11 - i);
    let d2 = (soma * 10) % 11;
    if (d2 === 10) d2 = 0;
    if (d2 !== Number(digits[10])) return 'CPF inválido. Verifique os números digitados.';
    return '';
  }

  erroTelefone(): string {
    const digits = this.telefoneComprador.replace(/\D/g, '');
    if (!digits) return 'Informe seu telefone ou WhatsApp.';
    if (digits.length < 10 || digits.length > 11) return 'Informe um número com DDD válido.';
    return '';
  }

  identificacaoCompleta(): boolean {
    return !this.erroNome() && !this.erroEmail() && !this.erroCpf() && !this.erroTelefone();
  }

  avancarParaEntrega(): void {
    this.tentouAvancarEtapa1.set(true);
    if (!this.identificacaoCompleta()) {
      this.ui.mostrarToast('Complete todos os dados de identificação corretamente para continuar.', 'aviso');
      return;
    }
    if (this.consumer.enderecos().length === 0) {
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
    const ops = this.consumer.simularFrete(end.cep, this.cart.subtotal());
    this.opcoesEntrega.set(ops);
    this.entregaSelecionada.set(ops[0]);
  }

  abrirNovoEndereco(): void {
    this.enderecoEditandoId.set(null);
    this.endForm = this.novoEndVazio();
    this.endForm.destinatario = this.nomeComprador;
    this.formEnderecoAberto.set(true);
  }

  editarEndereco(end: EnderecoCliente): void {
    this.enderecoEditandoId.set(end.id);
    this.endForm = { ...end };
    this.formEnderecoAberto.set(true);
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
      }
    });
  }

  salvarEnderecoForm(): void {
    if (
      !this.endForm.cep.trim() ||
      !this.endForm.logradouro.trim() ||
      !this.endForm.numero.trim() ||
      !this.endForm.bairro.trim() ||
      !this.endForm.cidade.trim() ||
      !this.endForm.uf.trim()
    ) {
      this.ui.mostrarToast('Preencha os campos obrigatórios do endereço (CEP, logradouro, número, bairro, cidade e UF).', 'aviso');
      return;
    }
    if (!this.endForm.apelido.trim()) {
      this.endForm.apelido = 'Principal';
    }
    if (!this.endForm.destinatario.trim()) {
      this.endForm.destinatario = this.nomeComprador || 'Destinatário';
    }
    const salvo = this.consumer.salvarEndereco(this.endForm, this.enderecoEditandoId() ?? undefined);
    this.selecionarEndereco(salvo);
    this.formEnderecoAberto.set(false);
    this.ui.mostrarToast('Endereço salvo com sucesso!', 'sucesso');
  }

  confirmarPedido(): void {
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

    // Limpa campos sensíveis imediatamente da memória (nunca persiste cartão/CVV)
    this.cartaoNumero = '';
    this.cartaoCvv = '';

    const cenario = this.cenarioSimulado();
    if (cenario === 'recusado' || cenario === 'expirado') {
      this.processando.set(true);
      setTimeout(() => {
        this.processando.set(false);
        this.resultado.set(cenario);
      }, 700);
      return;
    }

    this.processando.set(true);
    this.pedidoService
      .criarMeuPedido({
        status: cenario === 'confirmado' ? 'PAGO' : 'PENDENTE',
        itens: this.cart.itens().map((i) => ({
          tipoProduto: i.tipo,
          idProduto: i.id,
          quantidade: i.quantidade,
          precoUnitario: i.preco
        }))
      })
      .subscribe({
        next: (pedidoReal) => {
          this.pedidoCriado.set(pedidoReal);
          this.cart.limpar();
          this.consumer.removerCupom();
          this.processando.set(false);
          this.resultado.set(cenario);
          this.ui.mostrarToast(`Pedido ${pedidoReal.numeroPedido} registrado no sistema!`, 'sucesso');
        },
        error: (err) => {
          this.processando.set(false);
          this.ui.mostrarToast(
            err?.error?.message || 'Não foi possível registrar o pedido no servidor. Tente novamente.',
            'erro'
          );
        }
      });
  }

  novaTentativaPagamento(): void {
    this.resultado.set(null);
    this.etapa.set(3);
  }

  copiarCodigo(tipo: string): void {
    this.ui.mostrarToast(`Código ${tipo} copiado para a área de transferência!`, 'sucesso');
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
