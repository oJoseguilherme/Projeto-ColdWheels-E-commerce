import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { catchError, of } from 'rxjs';

import { EnderecosLojaService } from '../../../services/enderecos-loja.service';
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

@Component({
  selector: 'app-store-checkout',
  standalone: true,
  providers: [EnderecosLojaService],
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <!-- Stepper visual -->
        @if (!processando() && !pedidoCriado()) {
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
          <section class="cw-result-card res-pendente">
            <div class="cw-res-icon"><mat-icon>schedule</mat-icon></div>
            <h1>Pedido reservado</h1>
            <p>Pedido <strong>{{ ped.numeroPedido }}</strong> registrado por {{ formatar(ped.quantiaTotal) }}. O pagamento aguarda confirmação.</p>
            <div class="cw-res-actions">
              <a [routerLink]="['/rastrear', ped.id]" class="cw-btn-pri">Acompanhar entrega</a>
              <a routerLink="/meus-pedidos" class="cw-btn-sec">Ver meus pedidos</a>
              <a routerLink="/" class="cw-btn-sec">Voltar para a loja</a>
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
                <h2>1. Identificação do comprador</h2>
                <div class="cw-form-grid">
                  <label>
                    <span>Nome completo</span>
                    <input type="text" [value]="nomeComprador" readonly />
                  </label>
                  <label>
                    <span>E-mail</span>
                    <input type="email" [value]="emailComprador" readonly />
                  </label>
                </div>
                <div class="cw-step-footer">
                  <a routerLink="/loja/carrinho" class="cw-btn-sec">Voltar ao carrinho</a>
                  <button type="button" class="cw-btn-pri" (click)="avancarParaEntrega()">Continuar para entrega</button>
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
                    @for (end of enderecos.itens(); track end.id) {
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

                <div class="cw-step-footer">
                  <button type="button" class="cw-btn-sec" (click)="etapa.set(1)">Voltar</button>
                  <button type="button" class="cw-btn-pri" [disabled]="!entregaSelecionada()" (click)="etapa.set(3)">Continuar para pagamento</button>
                </div>
              }

              <!-- ETAPA 3: FORMA DE PAGAMENTO -->
              @if (etapa() === 3) {
                <h2>3. Forma de pagamento</h2>
                <div class="cw-pay-tabs">
                  <button type="button" [class.active]="formaPagamento() === 'PIX'" (click)="formaPagamento.set('PIX')">
                    <mat-icon>pix</mat-icon> Pix
                  </button>
                  <button type="button" [class.active]="formaPagamento() === 'CARTAO'" (click)="formaPagamento.set('CARTAO')">
                    <mat-icon>credit_card</mat-icon> Cartão de crédito
                  </button>
                  <button type="button" [class.active]="formaPagamento() === 'BOLETO'" (click)="formaPagamento.set('BOLETO')">
                    <mat-icon>receipt_long</mat-icon> Boleto bancário
                  </button>
                </div>

                <p>O pedido ficará reservado até a confirmação do pagamento.</p>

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
                      {{ formaPagamento() === 'PIX' ? 'Pix à vista' : formaPagamento() === 'BOLETO' ? 'Boleto bancário' : 'Cartão de crédito' }}
                    </p>
                  </div>
                </div>

                <div class="cw-step-footer">
                  <button type="button" class="cw-btn-sec" [disabled]="!entregaSelecionada()" (click)="etapa.set(3)">Voltar</button>
                  <button type="button" class="cw-btn-pri" (click)="confirmarPedido()">Confirmar pedido de {{ formatar(total()) }}</button>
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
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px;
    }
    .cw-step-panel h2 { margin: 0 0 18px; font-size: 1.25rem; }
    .cw-step-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 14px; }
    .cw-step-head h2 { margin: 0; }
    .cw-form-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    .cw-form-grid label { display: flex; flex-direction: column; gap: 5px; font-size: 0.84rem; font-weight: 600; color: #334155; }
    .cw-form-grid input, .cw-form-grid select {
      padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 0.9rem;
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
    .cw-step-footer { margin-top: 22px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
    .cw-btn-pri, .cw-btn-sec, .cw-btn-link {
      padding: 11px 20px; border-radius: 10px; font-weight: 700; font-size: 0.9rem;
      text-decoration: none; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
    }
    .cw-btn-pri { background: linear-gradient(135deg, #0284c7 0%, #0369a1 100%); color: #fff; border: none; }
    .cw-btn-sec { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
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
  readonly enderecos = inject(EnderecosLojaService);
  private readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  private readonly pedidoService = inject(PedidoService);
  readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);
  private readonly viaCep = inject(ViaCepService);
  private readonly router = inject(Router);

  readonly etapa = signal<EtapaCheckout>(1);
  readonly processando = signal(false);
  readonly pedidoCriado = signal<Pedido | null>(null);

  nomeComprador = '';
  emailComprador = '';

  readonly enderecoSelecionadoId = signal('');
  readonly formEnderecoAberto = signal(false);
  readonly enderecoEditandoId = signal<string | null>(null);
  endForm: Omit<EnderecoCliente, 'id'> = this.novoEndVazio();

  readonly opcoesEntrega = signal<OpcaoFrete[]>([]);
  readonly entregaSelecionada = signal<OpcaoFrete | null>(null);

  readonly formaPagamento = signal<'PIX' | 'CARTAO' | 'BOLETO'>('PIX');


  readonly enderecoAtual = computed(() =>
    this.enderecos.itens().find((e) => e.id === this.enderecoSelecionadoId()) ?? this.enderecos.itens()[0]
  );

  readonly desconto = computed(() => {
    const c = this.consumer.cupomAtivo();
    return c?.percentual ? Math.round(Math.round(this.cart.subtotal() * 100) * c.percentual / 100) / 100 : 0;
  });

  readonly valorFrete = computed(() => {
    if (this.consumer.cupomAtivo()?.freteGratis) return 0;
    return this.entregaSelecionada()?.valor ?? 0;
  });

  readonly total = computed(() =>
    Math.max(0, this.cart.subtotal() - this.desconto() + this.valorFrete())
  );

  async ngOnInit(): Promise<void> {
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
    }
  }

  irEtapa(n: EtapaCheckout): void {
    if (n <= this.etapa()) this.etapa.set(n);
  }

  avancarParaEntrega(): void {
    if (!this.nomeComprador.trim() || !this.emailComprador.trim()) {
      this.ui.mostrarToast('Preencha nome e e-mail para continuar.', 'aviso');
      return;
    }
    this.etapa.set(2);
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

  async salvarEnderecoForm(): Promise<void> {
    let salvo: EnderecoCliente;
    try { salvo = await this.enderecos.salvar(this.endForm, this.enderecoEditandoId() ?? undefined); }
    catch { this.ui.mostrarToast('Confira os campos e tente salvar novamente.', 'erro'); return; }
    this.selecionarEndereco(salvo);
    this.formEnderecoAberto.set(false);
    this.ui.mostrarToast('Endereço salvo com sucesso!', 'sucesso');
  }

  // getRandomValues também funciona no acesso HTTP da rede local.
  private readonly tentativa = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('')
    .replace(/^(........)(....)(....)(....)(............)$/, '$1-$2-$3-$4-$5');

  confirmarPedido(): void {
    if (this.processando() || !this.entregaSelecionada()) return;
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
          this.pedidoCriado.set(pedidoReal);
          this.cart.limpar();
          this.consumer.removerCupom();
          this.processando.set(false);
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
