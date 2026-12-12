import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import {
  RastreamentoEntregaDTO,
  RastreamentoService
} from '../../../services/rastreamento.service';

interface WakeLockSentinelLike {
  release(): Promise<void>;
}

@Component({
  selector: 'app-entrega-entregador',
  standalone: true,
  imports: [DecimalPipe, MatIconModule],
  template: `
    <div class="cw-del-shell">
      <main class="cw-del-card">
        <header class="cw-del-header">
          <span class="cw-del-brand">COLDWHEELS</span>
          <span class="cw-del-conn" [class.offline]="!online()">
            <span class="dot"></span>
            {{ online() ? 'Online' : 'Sem conexão' }}
          </span>
        </header>

        @if (carregando()) {
          <div class="cw-del-center">
            <div class="cw-del-spinner"></div>
            <p>Validando link de entrega...</p>
          </div>
        } @else if (tokenInvalido()) {
          <section class="cw-del-state err">
            <mat-icon>link_off</mat-icon>
            <h1>Link inválido ou encerrado</h1>
            <p>{{ erroFatal() }}</p>
            <small>Solicite um novo link ao administrador da ColdWheels caso a entrega ainda esteja pendente.</small>
          </section>
        } @else if (entregaConcluida()) {
          <section class="cw-del-state ok">
            <mat-icon>verified</mat-icon>
            <h1>Entrega concluída!</h1>
            <p>O pedido <strong>{{ rastreamento()?.numeroPedido }}</strong> foi marcado como <strong>ENTREGUE</strong> e o compartilhamento de localização foi encerrado.</p>
            <small>Você já pode fechar esta aba com segurança.</small>
          </section>
        } @else {
          <section class="cw-del-order">
            <span class="cw-del-label">PEDIDO EM ENTREGA</span>
            <h1>{{ rastreamento()?.numeroPedido }}</h1>
            <div class="cw-del-status-pill" [class.active]="compartilhando()">
              <span class="pulse"></span>
              {{ compartilhando() ? 'Compartilhamento de GPS ativo' : 'Compartilhamento pausado' }}
            </div>
          </section>

          @if (mensagemErro()) {
            <div class="cw-del-alert" role="alert">
              <mat-icon>warning_amber</mat-icon>
              <span>{{ mensagemErro() }}</span>
            </div>
          }

          <section class="cw-del-metrics">
            <div class="cw-metric">
              <small>Precisão do GPS</small>
              <strong>{{ precisaoMetros() !== null ? (precisaoMetros()! | number:'1.0-0') + ' m' : '—' }}</strong>
            </div>
            <div class="cw-metric">
              <small>Último envio</small>
              <strong>{{ ultimaAtualizacaoTexto() || 'Aguardando' }}</strong>
            </div>
            <div class="cw-metric">
              <small>Tela ativa</small>
              <strong>{{ wakeLockAtivo() ? 'Bloqueio ativo' : 'Padrão' }}</strong>
            </div>
            <div class="cw-metric">
              <small>Envios</small>
              <strong>{{ totalEnvios() }}</strong>
            </div>
          </section>

          <div class="cw-del-actions">
            @if (!compartilhando()) {
              <button type="button" class="cw-btn-start" (click)="iniciarCompartilhamento()">
                <mat-icon>my_location</mat-icon>
                <span>Iniciar compartilhamento</span>
              </button>
            } @else {
              <button type="button" class="cw-btn-pause" (click)="pararCompartilhamento()">
                <mat-icon>pause_circle</mat-icon>
                <span>Pausar compartilhamento</span>
              </button>
            }

            <button
              type="button"
              class="cw-btn-finish"
              [disabled]="concluindo()"
              (click)="modalConfirmacaoAberto.set(true)"
            >
              <mat-icon>check_circle</mat-icon>
              <span>{{ concluindo() ? 'Encerrando...' : 'Confirmar entrega concluída' }}</span>
            </button>
          </div>

          <p class="cw-del-tip">
            Mantenha esta tela aberta no Chrome enquanto realiza a entrega. O envio ocorre automaticamente a cada 3 a 5 segundos.
          </p>
        }
      </main>

      <!-- Modal de confirmação de entrega -->
      @if (modalConfirmacaoAberto()) {
        <div class="cw-modal-bg" (click)="modalConfirmacaoAberto.set(false)">
          <div class="cw-modal-card" (click)="$event.stopPropagation()" role="dialog" aria-modal="true">
            <h2>Confirmar entrega concluída?</h2>
            <p>
              Ao confirmar, o pedido <strong>{{ rastreamento()?.numeroPedido }}</strong> será marcado como
              <strong>ENTREGUE</strong>, o compartilhamento do seu GPS será encerrado e este link perderá a validade.
            </p>
            <label for="codigo-entrega">Código de seis dígitos informado pelo cliente</label>
            <input id="codigo-entrega" inputmode="numeric" maxlength="6" autocomplete="off"
              [value]="codigoEntrega()" (input)="codigoEntrega.set($any($event.target).value.replace(regexNaoDigito, ''))"
              (keydown.enter)="confirmarEntrega()" />
            @if (mensagemErro()) { <p role="alert">{{ mensagemErro() }}</p> }
            <div class="cw-modal-btns">
              <button type="button" class="cw-btn-cancel" (click)="modalConfirmacaoAberto.set(false)">Voltar</button>
              <button type="button" class="cw-btn-ok" [disabled]="codigoEntrega().length !== 6 || concluindo()" (click)="confirmarEntrega()">Confirmar entrega</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    #codigo-entrega { display: block; width: 100%; margin: 8px 0 16px; padding: 10px; border-radius: 8px; border: 1px solid #94a3b8; }
    .cw-btn-ok:disabled { opacity: .55; cursor: not-allowed; }
    .cw-del-shell {
      min-height: 100svh;
      background: radial-gradient(circle at top, #152b47 0%, #0b1220 75%);
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px 14px;
      font-family: var(--cw-font-body, 'Archivo', system-ui, sans-serif);
    }
    .cw-del-card {
      width: 100%;
      max-width: 440px;
      background: #111b2e;
      border: 1px solid rgba(140, 218, 255, 0.24);
      border-radius: 20px;
      padding: 22px 20px;
      display: flex;
      flex-direction: column;
      gap: 18px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    }
    .cw-del-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 12px;
      border-bottom: 1px solid rgba(140, 218, 255, 0.14);
    }
    .cw-del-brand {
      font-family: var(--cw-font-brand, 'Heavy Heap', Impact, sans-serif);
      font-size: 1.25rem;
      letter-spacing: 0.08em;
      color: #8cdaff;
    }
    .cw-del-conn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 0.78rem;
      font-weight: 700;
      color: #34d399;
      background: rgba(16, 185, 129, 0.14);
      padding: 4px 10px;
      border-radius: 999px;
    }
    .cw-del-conn .dot { width: 8px; height: 8px; border-radius: 50%; background: #34d399; }
    .cw-del-conn.offline { color: #fca5a5; background: rgba(239, 68, 68, 0.16); }
    .cw-del-conn.offline .dot { background: #ef4444; }
    .cw-del-order { text-align: center; display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .cw-del-label { font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; color: #8cdaff; }
    .cw-del-order h1 { margin: 0; font-size: 1.8rem; }
    .cw-del-status-pill {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 6px 14px; border-radius: 999px;
      background: rgba(148, 163, 184, 0.16); color: #cbd5e1;
      font-size: 0.82rem; font-weight: 700; margin-top: 4px;
    }
    .cw-del-status-pill .pulse { width: 9px; height: 9px; border-radius: 50%; background: #94a3b8; }
    .cw-del-status-pill.active { background: rgba(16, 185, 129, 0.18); color: #6ee7b7; }
    .cw-del-status-pill.active .pulse { background: #10b981; animation: cwPulse 1.2s infinite; }
    @keyframes cwPulse { 0%,100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.35; transform: scale(1.3); } }
    .cw-del-alert {
      display: flex; align-items: flex-start; gap: 8px; padding: 12px;
      border-radius: 12px; background: rgba(239, 68, 68, 0.16);
      border: 1px solid rgba(248, 113, 113, 0.4); color: #fecaca; font-size: 0.84rem; line-height: 1.4;
    }
    .cw-del-metrics { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .cw-metric {
      background: #0b1220; border: 1px solid rgba(140, 218, 255, 0.14);
      border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 4px;
    }
    .cw-metric small { font-size: 0.74rem; color: #94a3b8; }
    .cw-metric strong { font-size: 1rem; color: #f8fafc; }
    .cw-del-actions { display: grid; gap: 10px; }
    .cw-btn-start, .cw-btn-pause, .cw-btn-finish {
      height: 52px; border-radius: 12px; border: none; font-size: 0.96rem; font-weight: 700;
      display: inline-flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;
    }
    .cw-btn-start { background: linear-gradient(135deg, #8cdaff 0%, #38bdf8 100%); color: #0b1220; }
    .cw-btn-pause { background: rgba(251, 191, 36, 0.18); border: 1px solid rgba(251, 191, 36, 0.45); color: #fde68a; }
    .cw-btn-finish { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #fff; }
    .cw-btn-finish:disabled { opacity: 0.55; cursor: not-allowed; }
    .cw-del-tip { margin: 0; font-size: 0.8rem; color: #94a3b8; text-align: center; line-height: 1.45; }
    .cw-del-center { padding: 36px 0; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px; color: #94a3b8; }
    .cw-del-spinner { width: 42px; height: 42px; border-radius: 50%; border: 4px solid rgba(140,218,255,0.2); border-top-color: #8cdaff; animation: cwSpin 0.8s linear infinite; }
    @keyframes cwSpin { to { transform: rotate(360deg); } }
    .cw-del-state { text-align: center; padding: 18px 6px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .cw-del-state mat-icon { font-size: 52px; width: 52px; height: 52px; }
    .cw-del-state.err mat-icon { color: #f87171; }
    .cw-del-state.ok mat-icon { color: #34d399; }
    .cw-del-state h1 { margin: 0; font-size: 1.4rem; }
    .cw-del-state p { margin: 0; color: #cbd5e1; font-size: 0.92rem; line-height: 1.5; }
    .cw-del-state small { color: #94a3b8; font-size: 0.8rem; }
    .cw-modal-bg {
      position: fixed; inset: 0; z-index: 1200; background: rgba(0,0,0,0.7);
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .cw-modal-card {
      width: 100%; max-width: 390px; background: #16233a; border: 1px solid rgba(140,218,255,0.28);
      border-radius: 16px; padding: 22px; display: grid; gap: 12px;
    }
    .cw-modal-card h2 { margin: 0; font-size: 1.15rem; }
    .cw-modal-card p { margin: 0; color: #cbd5e1; font-size: 0.9rem; line-height: 1.5; }
    .cw-modal-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 6px; }
    .cw-btn-cancel, .cw-btn-ok { height: 44px; border-radius: 10px; font-weight: 700; cursor: pointer; border: none; }
    .cw-btn-cancel { background: rgba(148,163,184,0.2); color: #f8fafc; }
    .cw-btn-ok { background: #10b981; color: #fff; }
  `]
})
export class EntregaEntregadorComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly rastreamentoService = inject(RastreamentoService);

  private token = '';
  private watchId: number | null = null;
  private ultimoEnvioMs = 0;
  private wakeLock: WakeLockSentinelLike | null = null;

  readonly carregando = signal(true);
  readonly tokenInvalido = signal(false);
  readonly erroFatal = signal('');
  readonly rastreamento = signal<RastreamentoEntregaDTO | null>(null);
  readonly compartilhando = signal(false);
  readonly entregaConcluida = signal(false);
  readonly concluindo = signal(false);
  readonly modalConfirmacaoAberto = signal(false);
  readonly codigoEntrega = signal('');
  readonly regexNaoDigito = /[^0-9]/g;
  readonly online = signal(typeof navigator !== 'undefined' ? navigator.onLine : true);
  readonly wakeLockAtivo = signal(false);
  readonly mensagemErro = signal('');
  readonly precisaoMetros = signal<number | null>(null);
  readonly ultimaAtualizacaoTexto = signal('');
  readonly totalEnvios = signal(0);

  private readonly onOnline = () => this.online.set(true);
  private readonly onOffline = () => {
    this.online.set(false);
    this.mensagemErro.set('Conexão de internet perdida. Tentaremos reenviar assim que o sinal voltar.');
  };
  private readonly onVisibilityChange = () => {
    if (document.visibilityState === 'visible' && this.compartilhando()) {
      void this.ativarWakeLock();
    }
  };

  ngOnInit(): void {
    this.token = (this.route.snapshot.paramMap.get('token') || '').trim();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnline);
      window.addEventListener('offline', this.onOffline);
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }

    if (!this.token) {
      this.carregando.set(false);
      this.tokenInvalido.set(true);
      this.erroFatal.set('Token de entrega ausente na URL.');
      return;
    }

    this.rastreamentoService.validarTokenEntregador(this.token).subscribe({
      next: (dados) => {
        this.rastreamento.set(dados);
        this.carregando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.carregando.set(false);
        this.tokenInvalido.set(true);
        this.erroFatal.set(
          err.error?.message || 'Este link de entrega é inválido, expirou ou já foi revogado.'
        );
      }
    });
  }

  ngOnDestroy(): void {
    this.pararCompartilhamento();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnline);
      window.removeEventListener('offline', this.onOffline);
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  iniciarCompartilhamento(): void {
    this.mensagemErro.set('');

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      this.mensagemErro.set('Seu navegador não suporta geolocalização (GPS). Use o Chrome atualizado.');
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      this.mensagemErro.set('O compartilhamento de GPS exige conexão segura HTTPS.');
      return;
    }

    this.compartilhando.set(true);
    this.ultimoEnvioMs = 0;
    void this.ativarWakeLock();

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.processarPosicao(pos),
      (err) => this.tratarErroGeolocalizacao(err),
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000
      }
    );
  }

  pararCompartilhamento(): void {
    if (this.watchId !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    this.compartilhando.set(false);
    void this.liberarWakeLock();
  }

  confirmarEntrega(): void {
    if (!/^[0-9]{6}$/.test(this.codigoEntrega()) || this.concluindo()) return;
    this.concluindo.set(true);
    this.mensagemErro.set('');

    this.rastreamentoService.concluirEntregaEntregador(this.token, this.codigoEntrega()).subscribe({
      next: (dados) => {
        this.rastreamento.set(dados);
        this.concluindo.set(false);
        this.modalConfirmacaoAberto.set(false);
        this.pararCompartilhamento();
        this.codigoEntrega.set('');
        this.entregaConcluida.set(true);
      },
      error: (err: HttpErrorResponse) => {
        this.concluindo.set(false);
        this.mensagemErro.set(
          err.error?.message || 'Não foi possível confirmar a entrega. Verifique sua conexão e tente novamente.'
        );
      }
    });
  }

  private processarPosicao(pos: GeolocationPosition): void {
    const agora = Date.now();
    // Controla envio em intervalos de ~3.5 segundos
    if (agora - this.ultimoEnvioMs < 3500) {
      return;
    }
    this.ultimoEnvioMs = agora;

    const { latitude, longitude, accuracy } = pos.coords;
    this.precisaoMetros.set(accuracy ?? null);

    if (!this.online()) {
      return;
    }

    this.rastreamentoService
      .enviarLocalizacaoEntregador(this.token, {
        latitude,
        longitude,
        precisaoMetros: accuracy ?? null
      })
      .subscribe({
        next: (res) => {
          this.rastreamento.set(res);
          this.mensagemErro.set('');
          this.totalEnvios.update((n) => n + 1);
          this.ultimaAtualizacaoTexto.set(
            new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
          );
        },
        error: (err: HttpErrorResponse) => {
          if (err.status === 404 || err.status === 400) {
            this.pararCompartilhamento();
            this.tokenInvalido.set(true);
            this.erroFatal.set(err.error?.message || 'O rastreamento foi encerrado ou revogado pelo administrador.');
          } else {
            this.mensagemErro.set('Falha temporária ao enviar localização. Tentando novamente em instantes...');
          }
        }
      });
  }

  private tratarErroGeolocalizacao(err: GeolocationPositionError): void {
    switch (err.code) {
      case err.PERMISSION_DENIED:
        this.pararCompartilhamento();
        this.mensagemErro.set(
          'Permissão de localização negada. Ative o acesso à localização para este site nas configurações do Chrome e tente novamente.'
        );
        break;
      case err.POSITION_UNAVAILABLE:
        this.mensagemErro.set('Sinal de GPS indisponível no momento. Verifique se o GPS do celular está ligado.');
        break;
      case err.TIMEOUT:
        this.mensagemErro.set('Tempo esgotado ao obter o GPS. Aguardando próximo sinal...');
        break;
      default:
        this.mensagemErro.set('Não foi possível obter sua localização atual.');
    }
  }

  private async ativarWakeLock(): Promise<void> {
    try {
      const nav = navigator as Navigator & {
        wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock) {
        this.wakeLock = await nav.wakeLock.request('screen');
        this.wakeLockAtivo.set(true);
      }
    } catch {
      this.wakeLockAtivo.set(false);
    }
  }

  private async liberarWakeLock(): Promise<void> {
    try {
      if (this.wakeLock) {
        await this.wakeLock.release();
        this.wakeLock = null;
      }
    } catch {
      // ignora
    } finally {
      this.wakeLockAtivo.set(false);
    }
  }
}
