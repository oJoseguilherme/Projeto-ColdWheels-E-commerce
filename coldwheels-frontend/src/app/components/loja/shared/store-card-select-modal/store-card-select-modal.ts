import { Component, EventEmitter, Input, OnInit, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';

import { CartaoSalvoSimulado, StoreConsumerService } from '../../../../services/store-consumer.service';
import { TiltCardComponent } from '../tilt-card/tilt-card';

@Component({
  selector: 'app-store-card-select-modal',
  standalone: true,
  imports: [FormsModule, MatIconModule, TiltCardComponent],
  template: `
    <div class="cw-cm-backdrop" role="dialog" aria-modal="true" aria-labelledby="cw-cm-title" (click)="fechar.emit()">
      <div class="cw-cm-modal" (click)="$event.stopPropagation()">
        <header class="cw-cm-head">
          <div>
            <h3 id="cw-cm-title">
              {{ mostrandoForm() ? 'Cadastrar novo cartão' : 'Escolha seu cartão de crédito' }}
            </h3>
            <p>
              {{
                mostrandoForm()
                  ? 'Armazenamos apenas os 4 últimos dígitos (simulação segura).'
                  : 'Passe o mouse para ver o efeito 3D e clique no cartão que deseja usar.'
              }}
            </p>
          </div>
          <button type="button" class="cw-cm-close" (click)="fechar.emit()" aria-label="Fechar">
            <mat-icon>close</mat-icon>
          </button>
        </header>

        <div class="cw-cm-body">
          @if (!mostrandoForm() && consumer.cartoes().length > 0) {
            <div class="cw-cm-grid">
              @for (c of consumer.cartoes(); track c.id) {
                <div
                  class="cw-cm-tile"
                  [class.selected]="cartaoSelecionadoId === c.id"
                  (click)="escolherCartao(c)"
                >
                  <app-tilt-card [tiltLimit]="15" [scale]="1.04" [perspective]="1200" effect="evade" [spotlight]="true">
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

                  <div class="cw-cm-tile-foot">
                    @if (cartaoSelecionadoId === c.id) {
                      <span class="cw-cm-badge-ok"><mat-icon>check_circle</mat-icon> Selecionado</span>
                    } @else {
                      <span class="cw-cm-pick">Clique para selecionar</span>
                    }
                  </div>
                </div>
              }
            </div>

            <div class="cw-cm-actions-bar">
              <button type="button" class="cw-cm-btn sec" (click)="mostrandoForm.set(true)">
                <mat-icon>add_card</mat-icon> Cadastrar novo cartão
              </button>
              <button type="button" class="cw-cm-btn pri" (click)="fechar.emit()">Concluir</button>
            </div>
          } @else {
            <div class="cw-cm-new-layout">
              <div class="cw-cm-preview-wrap">
                <app-tilt-card [tiltLimit]="15" [scale]="1.03" [perspective]="1200" effect="evade" [spotlight]="true">
                  <article class="cw-cc-visual" [class]="'cw-cc-' + novoCartao.bandeira.toLowerCase()">
                    <div class="cw-cc-top">
                      <div class="cw-cc-chip" aria-hidden="true">
                        <span></span><span></span><span></span><span></span>
                      </div>
                      <div class="cw-cc-brand-wrap">
                        <span class="cw-cc-contactless" aria-hidden="true">
                          <mat-icon>contactless</mat-icon>
                        </span>
                        <span class="cw-cc-brand">{{ novoCartao.bandeira }}</span>
                      </div>
                    </div>

                    <div class="cw-cc-number">
                      •••• &nbsp;•••• &nbsp;•••• &nbsp;<strong>{{ novoCartao.ultimosDigitos || '0000' }}</strong>
                    </div>

                    <div class="cw-cc-bottom">
                      <div class="cw-cc-meta">
                        <small>TITULAR</small>
                        <strong>{{ novoCartao.titular || 'NOME IMPRESSO' }}</strong>
                      </div>
                      <div class="cw-cc-meta cw-cc-meta-right">
                        <small>VALIDADE</small>
                        <strong>{{ novoCartao.validade || 'MM/AAAA' }}</strong>
                      </div>
                    </div>
                  </article>
                </app-tilt-card>
              </div>

              <form class="cw-cm-form" (ngSubmit)="salvarNovoCartao()">
                <div class="cw-cm-form-grid">
                  <label>
                    <span>Bandeira</span>
                    <select name="bandeira" [(ngModel)]="novoCartao.bandeira">
                      <option value="Visa">Visa</option>
                      <option value="Mastercard">Mastercard</option>
                      <option value="Elo">Elo</option>
                      <option value="Amex">Amex</option>
                    </select>
                  </label>
                  <label>
                    <span>Últimos 4 dígitos</span>
                    <input
                      type="text"
                      name="digitos"
                      inputmode="numeric"
                      maxlength="4"
                      [ngModel]="novoCartao.ultimosDigitos"
                      (ngModelChange)="formatarDigitosCartao($event)"
                      placeholder="1234"
                      required
                    />
                  </label>
                  <label>
                    <span>Titular</span>
                    <input
                      type="text"
                      name="titular"
                      [ngModel]="novoCartao.titular"
                      (ngModelChange)="novoCartao.titular = ($event || '').toUpperCase()"
                      style="text-transform: uppercase;"
                      placeholder="NOME IMPRESSO"
                      required
                    />
                  </label>
                  <label>
                    <span>Validade</span>
                    <input
                      type="text"
                      name="validade"
                      inputmode="numeric"
                      maxlength="7"
                      [ngModel]="novoCartao.validade"
                      (ngModelChange)="formatarValidadeCartao($event)"
                      placeholder="MM/AAAA"
                      required
                    />
                  </label>
                </div>

                @if (erroForm()) {
                  <p class="cw-cm-err">{{ erroForm() }}</p>
                }

                <div class="cw-cm-actions-bar">
                  @if (consumer.cartoes().length > 0) {
                    <button type="button" class="cw-cm-btn sec" (click)="mostrandoForm.set(false)">
                      Ver cartões salvos
                    </button>
                  } @else {
                    <button type="button" class="cw-cm-btn sec" (click)="fechar.emit()">Cancelar</button>
                  }
                  <button type="submit" class="cw-cm-btn pri">
                    <mat-icon>check</mat-icon> Salvar e usar este cartão
                  </button>
                </div>
              </form>
            </div>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .cw-cm-backdrop {
      position: fixed; inset: 0; z-index: 1350;
      background: rgba(15, 23, 42, 0.68);
      backdrop-filter: blur(4px);
      display: flex; align-items: center; justify-content: center;
      padding: 16px;
    }
    .cw-cm-modal {
      width: 100%; max-width: 760px; max-height: 90vh;
      background: #ffffff; border-radius: 18px; overflow: hidden;
      box-shadow: 0 28px 68px rgba(15, 23, 42, 0.4);
      display: flex; flex-direction: column;
    }
    .cw-cm-head {
      padding: 18px 22px; border-bottom: 1px solid #e2e8f0;
      display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;
    }
    .cw-cm-head h3 { margin: 0; font-size: 1.12rem; color: #0f172a; }
    .cw-cm-head p { margin: 4px 0 0; font-size: 0.84rem; color: #64748b; }
    .cw-cm-close {
      width: 34px; height: 34px; border-radius: 9px; border: none;
      background: #f1f5f9; color: #334155; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .cw-cm-close:hover { background: #e2e8f0; }

    .cw-cm-body {
      padding: 20px 22px 22px; overflow-y: auto;
      display: flex; flex-direction: column; gap: 18px;
    }

    .cw-cm-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px;
    }
    .cw-cm-tile {
      cursor: pointer; border-radius: 20px; padding: 6px;
      border: 2px solid transparent; transition: border-color 0.18s ease, background 0.18s ease;
    }
    .cw-cm-tile:hover { background: #f8fafc; }
    .cw-cm-tile.selected { border-color: #0284c7; background: #f0f9ff; }
    .cw-cm-tile-foot {
      margin-top: 8px; display: flex; justify-content: center; font-size: 0.8rem; font-weight: 600;
    }
    .cw-cm-badge-ok {
      display: inline-flex; align-items: center; gap: 4px; color: #0284c7;
    }
    .cw-cm-badge-ok mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-cm-pick { color: #64748b; }

    .cw-cm-new-layout {
      display: grid; grid-template-columns: minmax(260px, 310px) 1fr; gap: 22px; align-items: start;
    }
    .cw-cm-preview-wrap { width: 100%; }
    .cw-cm-form { display: flex; flex-direction: column; gap: 14px; }
    .cw-cm-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .cw-cm-form label { display: flex; flex-direction: column; gap: 5px; }
    .cw-cm-form label span { font-size: 0.8rem; font-weight: 600; color: #334155; }
    .cw-cm-form input, .cw-cm-form select {
      padding: 10px 12px; border-radius: 9px; border: 1.5px solid #cbd5e1;
      font-size: 0.9rem; color: #0f172a; background: #fff;
    }
    .cw-cm-form select option { background: #fff; color: #0f172a; }
    .cw-cm-form input:focus, .cw-cm-form select:focus { outline: none; border-color: #0284c7; }
    .cw-cm-err { margin: 0; color: #dc2626; font-size: 0.82rem; font-weight: 600; }

    .cw-cm-actions-bar {
      display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; padding-top: 6px;
    }
    .cw-cm-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 10px 18px; border-radius: 10px; font-size: 0.88rem; font-weight: 700;
      border: none; cursor: pointer;
    }
    .cw-cm-btn.sec { background: #f1f5f9; color: #0f172a; border: 1px solid #cbd5e1; }
    .cw-cm-btn.pri { background: #0284c7; color: #ffffff; }
    .cw-cm-btn.pri:hover { background: #0369a1; }
    .cw-cm-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }

    /* Visual 3D do cartão */
    .cw-cc-visual {
      width: 100%; aspect-ratio: 1.586 / 1; border-radius: 16px;
      padding: 18px 20px; box-sizing: border-box; color: #ffffff;
      display: flex; flex-direction: column; justify-content: space-between;
      position: relative; overflow: hidden;
      box-shadow: 0 16px 32px -12px rgba(15, 23, 42, 0.45);
      user-select: none;
    }
    .cw-cc-visual::before {
      content: ''; position: absolute; inset: -40% -20% auto auto;
      width: 200px; height: 200px; border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.18), transparent 70%);
      pointer-events: none;
    }
    .cw-cc-mastercard { background: linear-gradient(135deg, #0f172a 0%, #1e293b 52%, #334155 100%); }
    .cw-cc-visa { background: linear-gradient(135deg, #0369a1 0%, #0284c7 50%, #0c4a6e 100%); }
    .cw-cc-elo { background: linear-gradient(135deg, #18181b 0%, #27272a 60%, #713f12 100%); }
    .cw-cc-amex { background: linear-gradient(135deg, #334155 0%, #64748b 50%, #1e293b 100%); }
    .cw-cc-top { display: flex; align-items: center; justify-content: space-between; }
    .cw-cc-chip {
      width: 40px; height: 29px; border-radius: 6px;
      background: linear-gradient(135deg, #fef08a 0%, #eab308 55%, #ca8a04 100%);
      display: grid; grid-template-columns: 1fr 1fr; gap: 2px; padding: 4px;
      box-sizing: border-box; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
    }
    .cw-cc-chip span { border: 1px solid rgba(113, 63, 18, 0.35); border-radius: 2px; }
    .cw-cc-brand-wrap { display: flex; align-items: center; gap: 6px; }
    .cw-cc-contactless mat-icon { font-size: 18px; width: 18px; height: 18px; opacity: 0.78; }
    .cw-cc-brand { font-size: 0.96rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; }
    .cw-cc-number { font-size: 1.05rem; letter-spacing: 0.08em; font-family: monospace; }
    .cw-cc-bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; }
    .cw-cc-meta { display: flex; flex-direction: column; min-width: 0; }
    .cw-cc-meta small { font-size: 0.6rem; opacity: 0.72; letter-spacing: 0.08em; }
    .cw-cc-meta strong {
      font-size: 0.8rem; font-weight: 700; text-transform: uppercase;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 170px;
    }
    .cw-cc-meta-right { text-align: right; }

    @media (max-width: 680px) {
      .cw-cm-new-layout { grid-template-columns: 1fr; }
      .cw-cm-form-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class StoreCardSelectModalComponent implements OnInit {
  readonly consumer = inject(StoreConsumerService);

  @Input() cartaoSelecionadoId: string | null = null;
  @Output() selecionar = new EventEmitter<CartaoSalvoSimulado>();
  @Output() fechar = new EventEmitter<void>();

  readonly mostrandoForm = signal(false);
  readonly erroForm = signal('');

  novoCartao: {
    bandeira: 'Visa' | 'Mastercard' | 'Elo' | 'Amex';
    ultimosDigitos: string;
    titular: string;
    validade: string;
  } = {
    bandeira: 'Visa',
    ultimosDigitos: '',
    titular: '',
    validade: ''
  };

  ngOnInit(): void {
    this.mostrandoForm.set(this.consumer.cartoes().length === 0);
  }

  formatarDigitosCartao(valor: string): void {
    this.novoCartao.ultimosDigitos = (valor || '').replace(/\D/g, '').slice(0, 4);
  }

  formatarValidadeCartao(valor: string): void {
    const d = (valor || '').replace(/\D/g, '').slice(0, 6);
    this.novoCartao.validade = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  }

  escolherCartao(c: CartaoSalvoSimulado): void {
    this.selecionar.emit(c);
  }

  salvarNovoCartao(): void {
    const digitos = this.novoCartao.ultimosDigitos.replace(/\D/g, '').slice(-4);
    const titular = this.novoCartao.titular.trim().toUpperCase();
    const validade = this.novoCartao.validade.trim();

    if (digitos.length !== 4 || !titular) {
      this.erroForm.set('Preencha os 4 últimos dígitos e o nome do titular.');
      return;
    }

    const erroVal = this.validarValidadeCartao(validade);
    if (erroVal) {
      this.erroForm.set(erroVal);
      return;
    }

    this.erroForm.set('');
    this.consumer.adicionarCartaoSimulado({
      bandeira: this.novoCartao.bandeira,
      ultimosDigitos: digitos,
      titular,
      validade
    });

    const lista = this.consumer.cartoes();
    const criado = lista[lista.length - 1];
    if (criado) {
      this.selecionar.emit(criado);
    }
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
}
