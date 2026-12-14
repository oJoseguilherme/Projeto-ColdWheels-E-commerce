import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  DestroyRef,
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
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, catchError, exhaustMap, interval, of, startWith } from 'rxjs';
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

        @if (dados()?.latitude != null) {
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

      @if (dados(); as pedido) {
        @if (pedido.enderecoDestino) { <p><strong>Destino:</strong> {{ pedido.enderecoDestino }}</p> }
        @if (mostrarCodigo && pedido.ativo) {
          <div class="cw-map-actions">
            <button type="button" class="cw-center-btn" (click)="consultarCodigo()">
              <mat-icon>pin</mat-icon> {{ codigoEntrega() ? 'Ocultar código' : 'Ver código da entrega' }}
            </button>
            @if (codigoEntrega(); as codigo) {
              <p role="status">Informe ao entregador somente ao receber o pedido: <strong>{{ codigo }}</strong></p>
            }
          </div>
        }
      }
      @if (erroAcao()) { <p class="cw-map-alert err" role="alert">{{ erroAcao() }}</p> }
      @if (!erroAcesso()) {
        <div class="cw-map-stage">
          <div #mapContainer class="cw-leaflet-box" aria-label="Mapa de rastreamento"></div>
        </div>
        @if (dados()?.ativo && dados()?.latitude == null) { <p role="status">Aguardando o GPS do entregador.</p> }
      }
    </section>
  `,
  styles: [`
    .cw-map-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
    .cw-map-actions p { margin: 0; }
    .cw-center-btn:disabled { opacity: .55; cursor: not-allowed; }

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
  `]
})
export class StoreTrackingMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  private readonly rastreamentoService = inject(RastreamentoService);

  @Input({ required: true }) pedidoId!: number;
  @Input() mostrarCodigo = false;
  private readonly destroyRef = inject(DestroyRef);
  @ViewChild('mapContainer') mapContainer?: ElementRef<HTMLDivElement>;

  readonly dados = signal<RastreamentoEntregaDTO | null>(null);
  readonly codigoEntrega = signal('');
  readonly erroAcao = signal('');
  readonly editando = signal(false);
  readonly salvando = signal(false);
  readonly destinoSelecionado = signal<L.LatLng | null>(null);
  readonly ultimaHora = signal('');
  readonly falhaConexao = signal(false);
  readonly localizacaoDesatualizada = signal(false);
  readonly erroAcesso = signal('');

  private map: L.Map | null = null;
  private marker: L.CircleMarker | null = null;
  private destinoMarker?: L.Marker;
  private destinoRascunho?: L.Marker;
  private destinoGeocodificado: L.LatLng | null = null;
  private enderecoGeocodificado = '';
  private geocodificando = false;
  private accuracyCircle: L.Circle | null = null;
  private pollingSub: Subscription | null = null;
  private viewReady = false;
  private enquadramentoAplicado: 'nenhum' | 'um' | 'ambos' = 'nenhum';

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.iniciarPolling();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['pedidoId'] && this.viewReady) {
      this.enquadramentoAplicado = 'nenhum';
      this.destinoGeocodificado = null;
      this.enderecoGeocodificado = '';
      this.geocodificando = false;
      this.codigoEntrega.set('');
      this.erroAcao.set('');
      this.cancelarEdicao();
      this.removerMapa();
      this.iniciarPolling();
    }
  }

  ngOnDestroy(): void {
    this.encerrarPolling();
    this.removerMapa();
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
    this.dados.set(null);
    this.falhaConexao.set(false);
    if (!this.pedidoId || this.pedidoId <= 0) return;

    this.pollingSub = interval(3000)
      .pipe(
        startWith(0),
        exhaustMap(() =>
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
        if (!res.ativo || res.expiraEm !== this.dados()?.expiraEm) this.codigoEntrega.set('');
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

        if (res.statusPedido === 'ENTREGUE' || res.statusPedido === 'CANCELADO') {
          this.cancelarEdicao();
          this.encerrarPolling();
        }
      });
  }

  consultarCodigo(): void {
    this.erroAcao.set('');
    if (this.codigoEntrega()) {
      this.codigoEntrega.set('');
      return;
    }
    const pedido = this.pedidoId;
    const validade = this.dados()?.expiraEm;
    this.rastreamentoService.consultarCodigo(pedido).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ codigo }) => {
        if (pedido === this.pedidoId && this.dados()?.ativo && validade === this.dados()?.expiraEm) this.codigoEntrega.set(codigo);
      },
      error: err => this.erroAcao.set(err.error?.message || 'Não foi possível consultar o código deste pedido.')
    });
  }

  alternarEdicao(): void {
    this.erroAcao.set('');
    if (this.editando()) this.cancelarEdicao();
    else this.editando.set(true);
  }

  usarCentro(): void {
    if (this.map) this.selecionarDestino(this.map.getCenter());
  }

  usarLocalizacao(): void {
    this.erroAcao.set('');
    if (!navigator.geolocation) {
      this.erroAcao.set('Localização indisponível. Selecione o endereço no mapa.');
      return;
    }
    const pedido = this.pedidoId;
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (pedido !== this.pedidoId || !this.editando()) return;
      const ponto = L.latLng(coords.latitude, coords.longitude);
      this.map?.setView(ponto, 17);
      this.selecionarDestino(ponto);
    }, () => {
      if (pedido === this.pedidoId && this.editando()) {
        this.erroAcao.set('Não foi possível obter sua localização. Selecione o endereço no mapa.');
      }
    }, { enableHighAccuracy: true, timeout: 8000 });
  }

  confirmarDestino(): void {
    const destino = this.destinoSelecionado();
    if (!destino || this.salvando()) return;
    const pedido = this.pedidoId;
    this.salvando.set(true);
    this.erroAcao.set('');
    this.rastreamentoService.salvarDestino(pedido, +destino.lat.toFixed(6), +destino.lng.toFixed(6))
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: dados => {
          this.salvando.set(false);
          if (pedido !== this.pedidoId) return;
          this.cancelarEdicao();
          this.enquadramentoAplicado = 'nenhum';
          this.dados.set(dados);
          this.atualizarMapa(dados);
        },
        error: err => {
          this.salvando.set(false);
          if (pedido === this.pedidoId) this.erroAcao.set(err.error?.message || 'Não foi possível salvar o destino.');
        }
      });
  }

  private selecionarDestino(ponto: L.LatLng): void {
    if (!this.editando() || !this.map) return;
    const normalizado = ponto.wrap();
    this.destinoSelecionado.set(normalizado);
    if (this.destinoRascunho) this.destinoRascunho.setLatLng(normalizado);
    else this.destinoRascunho = this.criarPin(normalizado, 'Destino a salvar', 0.65);
  }

  private cancelarEdicao(): void {
    this.editando.set(false);
    this.destinoSelecionado.set(null);
    this.destinoRascunho?.remove();
    this.destinoRascunho = undefined;
  }

  private criarPin(latLng: L.LatLngExpression, titulo: string, opacity = 1): L.Marker {
    return L.marker(latLng, {
      title: titulo,
      alt: titulo,
      opacity,
      icon: L.divIcon({
        className: '',
        html:
          '<div style="width:36px;height:36px;border-radius:50%;background:#15803d;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.38);display:flex;align-items:center;justify-content:center;" aria-hidden="true">' +
          '<svg width="19" height="19" viewBox="0 0 24 24" fill="#ffffff" xmlns="http://www.w3.org/2000/svg">' +
          '<path d="M12 3L2 12h3v8h5v-6h4v6h5v-8h3L12 3z"/>' +
          '</svg></div>',
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      })
    }).bindTooltip(titulo, { direction: 'top', offset: [0, -16] }).addTo(this.map!);
  }

  private async geocodificarEnderecoSeNecessario(res: RastreamentoEntregaDTO): Promise<void> {
    if (res.latitudeDestino != null && res.longitudeDestino != null) return;
    const endereco = res.enderecoDestino?.trim();
    if (!endereco || endereco === this.enderecoGeocodificado || this.geocodificando) return;

    this.geocodificando = true;
    this.enderecoGeocodificado = endereco;
    const pedidoAtual = this.pedidoId;

    // Formato recebido do backend: "logradouro, numero · bairro · cidade/uf"
    const partes = endereco.split('·').map((p) => p.trim()).filter(Boolean);
    const ruaNumero = partes[0] ?? '';
    const rua = ruaNumero.split(',')[0]?.trim() ?? '';
    const bairro = partes.length >= 3 ? partes[1] : '';
    const cidadeUf = partes[partes.length - 1]?.replace('/', ', ') ?? '';

    const consultas = Array.from(
      new Set(
        [
          [ruaNumero, bairro, cidadeUf, 'Brasil'].filter(Boolean).join(', '),
          [rua, cidadeUf, 'Brasil'].filter(Boolean).join(', '),
          [bairro, cidadeUf, 'Brasil'].filter(Boolean).join(', '),
          [cidadeUf, 'Brasil'].filter(Boolean).join(', ')
        ].filter((q) => q.length > 8)
      )
    );

    try {
      for (const q of consultas) {
        if (pedidoAtual !== this.pedidoId) return;
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(q)}`;
        const resp = await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } });
        if (!resp.ok) continue;
        const itens = (await resp.json()) as Array<{ lat?: string; lon?: string }>;
        const primeiro = itens?.[0];
        const lat = Number(primeiro?.lat);
        const lon = Number(primeiro?.lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          if (pedidoAtual !== this.pedidoId) return;
          this.destinoGeocodificado = L.latLng(lat, lon);
          const dadosAtuais = this.dados();
          if (dadosAtuais && dadosAtuais.pedidoId === pedidoAtual) {
            this.atualizarMapa(dadosAtuais);
          }
          return;
        }
      }
    } catch {
      // Falha silenciosa de rede na geocodificação; o usuário ainda pode marcar manualmente no mapa.
    } finally {
      this.geocodificando = false;
    }
  }

  private atualizarMapa(res: RastreamentoEntregaDTO): void {
    const entregador = res.latitude == null || res.longitude == null ? null : L.latLng(res.latitude, res.longitude);
    const destinoSalvo = res.latitudeDestino == null || res.longitudeDestino == null ? null : L.latLng(res.latitudeDestino, res.longitudeDestino);
    const destino = destinoSalvo ?? this.destinoGeocodificado;

    if (!destinoSalvo && res.enderecoDestino) {
      void this.geocodificarEnderecoSeNecessario(res);
    }

    if (!this.map && this.mapContainer) {
      this.map = L.map(this.mapContainer.nativeElement, { center: [-14.2, -51.9], zoom: 4 });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(this.map);
      setTimeout(() => this.map?.invalidateSize(), 60);
    }
    if (!this.map) return;

    const tituloDestino = res.enderecoDestino ? `Destino: ${res.enderecoDestino}` : 'Destino da entrega';
    if (destino) {
      if (this.destinoMarker) {
        this.destinoMarker.setLatLng(destino);
        this.destinoMarker.setTooltipContent(tituloDestino);
      } else {
        this.destinoMarker = this.criarPin(destino, tituloDestino);
      }
    }

    if (!entregador) {
      this.marker?.remove();
      this.accuracyCircle?.remove();
      this.marker = null;
      this.accuracyCircle = null;
    } else {
      const raio = Math.max(res.precisaoMetros ?? 15, 5);
      if (this.marker && this.accuracyCircle) {
        this.marker.setLatLng(entregador);
        this.accuracyCircle.setLatLng(entregador).setRadius(raio);
      } else {
        this.accuracyCircle = L.circle(entregador, { radius: raio, color: '#0284c7', fillOpacity: .16 }).addTo(this.map);
        this.marker = L.circleMarker(entregador, { radius: 9, color: '#fff', fillColor: '#0284c7', fillOpacity: 1 })
          .bindTooltip('Entregador ColdWheels').addTo(this.map);
      }
    }

    if (!this.editando() && (destino || entregador)) {
      if (destino && entregador && this.enquadramentoAplicado !== 'ambos') {
        this.map.fitBounds(L.latLngBounds([destino, entregador]), { padding: [56, 56], maxZoom: 16, animate: true });
        this.enquadramentoAplicado = 'ambos';
      } else if (this.enquadramentoAplicado === 'nenhum') {
        this.map.setView((destino ?? entregador)!, 16, { animate: true });
        this.enquadramentoAplicado = 'um';
      }
    }
  }

  private removerMapa(): void {
    this.map?.remove();
    this.map = null;
    this.marker = null;
    this.accuracyCircle = null;
    this.destinoMarker = undefined;
    this.destinoRascunho = undefined;
  }

  private encerrarPolling(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
      this.pollingSub = null;
    }
  }
}
