import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import * as L from 'leaflet';
import { Subscription, catchError, interval, of, startWith, switchMap } from 'rxjs';
import {
  RastreamentoEntregaDTO,
  RastreamentoService
} from '../../../../services/rastreamento.service';

@Component({
  selector: 'app-store-tracking-map',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <section class="cw-map-wrapper">
      <header class="cw-map-header">
        <div>
          <h3>
            <mat-icon>location_on</mat-icon>
            Rastreamento em tempo real
            @if (dados()?.numeroPedido) {
              <span class="cw-map-order">· {{ dados()?.numeroPedido }}</span>
            }
          </h3>
          <div class="cw-map-meta">
            <span class="cw-map-pill" [class.active]="dados()?.ativo" [class.done]="dados()?.statusCompartilhamento === 'CONCLUIDO'">
              {{ textoStatus() }}
            </span>
            @if (ultimaHora()) {
              <span>Última atualização: <strong>{{ ultimaHora() }}</strong></span>
            }
            @if (dados()?.precisaoMetros !== null && dados()?.precisaoMetros !== undefined) {
              <span>Precisão: ±{{ dados()!.precisaoMetros! | number:'1.0-0' }} m</span>
            }
          </div>
        </div>

        @if (temCoordenadas()) {
          <button type="button" class="cw-center-btn" (click)="centralizarNoEntregador()">
            <mat-icon>my_location</mat-icon>
            <span>Centralizar no entregador</span>
          </button>
        }
      </header>

      @if (erroAcesso()) {
        <div class="cw-map-alert err" role="alert">
          <mat-icon>lock</mat-icon>
          <span>{{ erroAcesso() }}</span>
        </div>
      } @else if (falhaConexao()) {
        <div class="cw-map-alert warn" role="alert">
          <mat-icon>wifi_off</mat-icon>
          <span>Conexão instável ao consultar a localização. Tentando reconectar automaticamente...</span>
        </div>
      } @else if (localizacaoDesatualizada()) {
        <div class="cw-map-alert warn" role="status">
          <mat-icon>schedule</mat-icon>
          <span>Localização sem atualização há mais de 20 segundos. Aguardando novo sinal do entregador.</span>
        </div>
      }

      @if (!erroAcesso()) {
        <div class="cw-map-stage">
          <div #mapContainer class="cw-leaflet-box" [class.hidden-map]="!temCoordenadas()"></div>

          @if (!temCoordenadas()) {
            <div class="cw-map-waiting">
              <mat-icon>
                {{ dados()?.statusCompartilhamento === 'CONCLUIDO' ? 'verified' : 'local_shipping' }}
              </mat-icon>
              @if (dados()?.statusCompartilhamento === 'NAO_INICIADO') {
                <strong>Rastreamento ainda não iniciado</strong>
                <p>Assim que o pedido sair para entrega, a localização real do entregador aparecerá aqui.</p>
              } @else if (dados()?.statusCompartilhamento === 'CONCLUIDO') {
                <strong>Entrega concluída</strong>
                <p>O compartilhamento de localização foi encerrado após a conclusão da entrega.</p>
              } @else if (dados()?.statusCompartilhamento === 'REVOGADO' || dados()?.statusCompartilhamento === 'EXPIRADO') {
                <strong>Compartilhamento encerrado</strong>
                <p>Este link de rastreamento não está mais ativo.</p>
              } @else {
                <strong>Aguardando sinal de GPS do entregador...</strong>
                <p>O mapa será exibido automaticamente assim que a primeira coordenada real for recebida (atualização a cada 3s).</p>
              }
            </div>
          }
        </div>
      }
    </section>
  `,
  styles: [`
    .cw-map-wrapper {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .cw-map-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 12px;
    }
    .cw-map-header h3 {
      margin: 0 0 6px;
      font-size: 1.05rem;
      display: flex;
      align-items: center;
      gap: 6px;
      color: #0f172a;
    }
    .cw-map-header h3 mat-icon { color: #0284c7; font-size: 20px; width: 20px; height: 20px; }
    .cw-map-order { color: #0284c7; font-weight: 700; }
    .cw-map-meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-size: 0.82rem;
      color: #475569;
    }
    .cw-map-pill {
      padding: 3px 10px;
      border-radius: 999px;
      background: #f1f5f9;
      color: #475569;
      font-weight: 700;
      font-size: 0.78rem;
    }
    .cw-map-pill.active { background: #dcfce7; color: #15803d; }
    .cw-map-pill.done { background: #e0f2fe; color: #0369a1; }
    .cw-center-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 9px;
      border: 1px solid #bae6fd;
      background: #f0f9ff;
      color: #0369a1;
      font-size: 0.84rem;
      font-weight: 700;
      cursor: pointer;
    }
    .cw-center-btn:hover { background: #e0f2fe; }
    .cw-center-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }
    .cw-map-alert {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 0.84rem;
      font-weight: 600;
    }
    .cw-map-alert.warn { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .cw-map-alert.err { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; }
    .cw-map-stage {
      position: relative;
      min-height: 360px;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
    }
    .cw-leaflet-box {
      width: 100%;
      height: 380px;
      z-index: 1;
    }
    .cw-leaflet-box.hidden-map {
      visibility: hidden;
      position: absolute;
      inset: 0;
    }
    .cw-map-waiting {
      min-height: 360px;
      padding: 32px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 8px;
      color: #475569;
    }
    .cw-map-waiting mat-icon { font-size: 46px; width: 46px; height: 46px; color: #0284c7; }
    .cw-map-waiting strong { font-size: 1.02rem; color: #0f172a; }
    .cw-map-waiting p { margin: 0; max-width: 440px; font-size: 0.88rem; line-height: 1.5; }
  `]
})
export class StoreTrackingMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  private readonly rastreamentoService = inject(RastreamentoService);

  @Input({ required: true }) pedidoId!: number;
  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  readonly dados = signal<RastreamentoEntregaDTO | null>(null);
  readonly temCoordenadas = signal(false);
  readonly ultimaHora = signal('');
  readonly falhaConexao = signal(false);
  readonly localizacaoDesatualizada = signal(false);
  readonly erroAcesso = signal('');

  private map: L.Map | null = null;
  private marker: L.CircleMarker | null = null;
  private accuracyCircle: L.Circle | null = null;
  private pollingSub: Subscription | null = null;
  private viewReady = false;
  private centralizadoInicial = false;

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.iniciarPolling();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['pedidoId'] && this.viewReady) {
      this.centralizadoInicial = false;
      this.iniciarPolling();
    }
  }

  ngOnDestroy(): void {
    this.encerrarPolling();
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
  }

  textoStatus(): string {
    const st = this.dados()?.statusCompartilhamento;
    switch (st) {
      case 'ATIVO': return 'Em deslocamento (ao vivo)';
      case 'CONCLUIDO': return 'Entrega concluída';
      case 'REVOGADO': return 'Rastreamento encerrado';
      case 'EXPIRADO': return 'Link expirado';
      case 'NAO_INICIADO': return 'Aguardando envio';
      default: return 'Consultando...';
    }
  }

  centralizarNoEntregador(): void {
    const d = this.dados();
    if (this.map && d?.latitude != null && d?.longitude != null) {
      this.map.setView([d.latitude, d.longitude], Math.max(this.map.getZoom(), 16), { animate: true });
    }
  }

  private iniciarPolling(): void {
    this.encerrarPolling();
    this.erroAcesso.set('');
    this.falhaConexao.set(false);
    if (!this.pedidoId || this.pedidoId <= 0) return;

    this.pollingSub = interval(3000)
      .pipe(
        startWith(0),
        switchMap(() =>
          this.rastreamentoService.consultarLocalizacaoPedido(this.pedidoId).pipe(
            catchError((err: HttpErrorResponse) => {
              if (err.status === 401 || err.status === 403) {
                this.erroAcesso.set('Acesso não autorizado para consultar a localização deste pedido.');
                this.encerrarPolling();
              } else if (err.status === 404) {
                this.erroAcesso.set('Pedido não encontrado.');
                this.encerrarPolling();
              } else {
                this.falhaConexao.set(true);
              }
              return of(null);
            })
          )
        )
      )
      .subscribe((res) => {
        if (!res) return;
        this.falhaConexao.set(false);
        this.dados.set(res);
        this.atualizarMapa(res);

        if (res.ultimaAtualizacao) {
          const dt = new Date(res.ultimaAtualizacao);
          if (!Number.isNaN(dt.getTime())) {
            this.ultimaHora.set(
              dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
            );
            this.localizacaoDesatualizada.set(res.ativo && Date.now() - dt.getTime() > 20000);
          }
        }

        // Encerra o polling automaticamente quando a entrega for concluída, revogada ou expirada
        if (
          res.statusCompartilhamento === 'CONCLUIDO' ||
          res.statusCompartilhamento === 'REVOGADO' ||
          res.statusCompartilhamento === 'EXPIRADO'
        ) {
          this.encerrarPolling();
        }
      });
  }

  private atualizarMapa(res: RastreamentoEntregaDTO): void {
    if (res.latitude == null || res.longitude == null) {
      this.temCoordenadas.set(false);
      return;
    }

    this.temCoordenadas.set(true);
    const latLng: L.LatLngExpression = [res.latitude, res.longitude];

    if (!this.map && this.mapContainer) {
      this.map = L.map(this.mapContainer.nativeElement, {
        center: latLng,
        zoom: 16,
        zoomControl: true
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
      }).addTo(this.map);

      this.accuracyCircle = L.circle(latLng, {
        radius: Math.max(res.precisaoMetros ?? 15, 5),
        color: '#0284c7',
        fillColor: '#38bdf8',
        fillOpacity: 0.18,
        weight: 1.5
      }).addTo(this.map);

      this.marker = L.circleMarker(latLng, {
        radius: 10,
        color: '#ffffff',
        weight: 3,
        fillColor: '#0284c7',
        fillOpacity: 1
      })
        .bindTooltip('Entregador ColdWheels', { direction: 'top' })
        .addTo(this.map);

      this.centralizadoInicial = true;
      setTimeout(() => this.map?.invalidateSize(), 60);
      return;
    }

    // Atualiza a posição sem recarregar o mapa inteiro
    this.marker?.setLatLng(latLng);
    if (this.accuracyCircle) {
      this.accuracyCircle.setLatLng(latLng);
      this.accuracyCircle.setRadius(Math.max(res.precisaoMetros ?? 15, 5));
    }
    if (!this.centralizadoInicial && this.map) {
      this.map.setView(latLng, 16);
      this.centralizadoInicial = true;
    }
  }

  private encerrarPolling(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
      this.pollingSub = null;
    }
  }
}
