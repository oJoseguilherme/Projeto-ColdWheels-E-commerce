import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import * as L from 'leaflet';

import { EnderecoMapsResolvido, EnderecosLojaService } from '../../../../services/enderecos-loja.service';
import type { EnderecoCliente } from '../../../../services/store-consumer.service';

@Component({
  selector: 'app-store-address-map-confirm',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="cw-am-backdrop" role="dialog" aria-modal="true" aria-labelledby="cw-am-title" (click)="cancelar.emit()">
      <div class="cw-am-modal" (click)="$event.stopPropagation()">
        <header class="cw-am-head">
          <div>
            <h3 id="cw-am-title">Confirmar localização no mapa</h3>
            <p>Arraste o mapa para posicionar o marcador exatamente no local da entrega.</p>
          </div>
          <button type="button" class="cw-am-close" (click)="cancelar.emit()" aria-label="Fechar">
            <mat-icon>close</mat-icon>
          </button>
        </header>

        <div class="cw-am-stage">
          <div #mapEl class="cw-am-map" aria-label="Mapa para confirmar endereço"></div>

          <!-- Pin fixo no centro estilo Uber -->
          <div class="cw-am-center-pin" [class.moving]="movendo()" aria-hidden="true">
            <div class="cw-am-pin-head">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="#ffffff" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 3L2 12h3v8h5v-6h4v6h5v-8h3L12 3z"/>
              </svg>
            </div>
            <div class="cw-am-pin-stem"></div>
            <div class="cw-am-pin-shadow"></div>
          </div>

          <button type="button" class="cw-am-gps-btn" (click)="usarGps()" [disabled]="buscandoGps()">
            <mat-icon>my_location</mat-icon>
            <span>{{ buscandoGps() ? 'Localizando...' : 'Usar minha localização' }}</span>
          </button>

          @if (localizandoInicial()) {
            <div class="cw-am-overlay-pill">Localizando endereço no mapa...</div>
          }
        </div>

        <footer class="cw-am-foot">
          <div class="cw-am-preview">
            <div class="cw-am-preview-top">
              <strong>{{ moveuMapa() ? 'Localização ajustada no mapa' : 'Endereço informado' }}</strong>
              @if (buscandoReverso()) {
                <span class="cw-am-updating">Atualizando endereço...</span>
              }
            </div>
            <p>{{ resumoEnderecoAtual() }}</p>
            @if (erroMapa()) {
              <small class="cw-am-err">{{ erroMapa() }}</small>
            }
          </div>

          <div class="cw-am-actions">
            <button type="button" class="cw-am-btn sec" (click)="cancelar.emit()">Voltar</button>
            <button
              type="button"
              class="cw-am-btn pri"
              [disabled]="localizandoInicial() || buscandoReverso() || !coordenadaAtual()"
              (click)="confirmarLocalizacao()"
            >
              <mat-icon>check</mat-icon> Confirmar localização e salvar
            </button>
          </div>
        </footer>
      </div>
    </div>
  `,
  styles: [`
    .cw-am-backdrop {
      position: fixed; inset: 0; z-index: 1300;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(3px);
      display: flex; align-items: center; justify-content: center;
      padding: 16px;
    }
    .cw-am-modal {
      width: 100%; max-width: 760px;
      background: #ffffff; border-radius: 16px; overflow: hidden;
      box-shadow: 0 24px 64px rgba(15, 23, 42, 0.35);
      display: flex; flex-direction: column;
    }
    .cw-am-head {
      padding: 16px 20px; border-bottom: 1px solid #e2e8f0;
      display: flex; justify-content: space-between; align-items: flex-start; gap: 12px;
    }
    .cw-am-head h3 { margin: 0; font-size: 1.08rem; color: #0f172a; }
    .cw-am-head p { margin: 4px 0 0; font-size: 0.84rem; color: #64748b; }
    .cw-am-close {
      width: 34px; height: 34px; border-radius: 9px; border: none;
      background: #f1f5f9; color: #334155; cursor: pointer;
      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .cw-am-close:hover { background: #e2e8f0; }

    .cw-am-stage {
      position: relative; width: 100%; height: 390px; background: #e2e8f0;
    }
    .cw-am-map { width: 100%; height: 100%; z-index: 1; }

    .cw-am-center-pin {
      position: absolute; top: 50%; left: 50%;
      transform: translate(-50%, -100%);
      z-index: 450; pointer-events: none;
      display: flex; flex-direction: column; align-items: center;
      transition: transform 0.16s ease;
    }
    .cw-am-center-pin.moving {
      transform: translate(-50%, calc(-100% - 10px));
    }
    .cw-am-pin-head {
      width: 40px; height: 40px; border-radius: 50%;
      background: #15803d; border: 3px solid #ffffff;
      box-shadow: 0 6px 16px rgba(15, 23, 42, 0.35);
      display: flex; align-items: center; justify-content: center;
    }
    .cw-am-pin-stem {
      width: 4px; height: 12px; background: #15803d;
      border-radius: 0 0 4px 4px; margin-top: -2px;
    }
    .cw-am-pin-shadow {
      width: 14px; height: 6px; border-radius: 50%;
      background: rgba(15, 23, 42, 0.35); filter: blur(1.5px);
      margin-top: -2px;
    }

    .cw-am-gps-btn {
      position: absolute; right: 14px; bottom: 14px; z-index: 460;
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 14px; border-radius: 999px;
      border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a;
      font-size: 0.82rem; font-weight: 700; cursor: pointer;
      box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);
    }
    .cw-am-gps-btn:hover { background: #f8fafc; }
    .cw-am-gps-btn mat-icon { font-size: 17px; width: 17px; height: 17px; color: #0284c7; }
    .cw-am-gps-btn:disabled { opacity: 0.65; cursor: not-allowed; }

    .cw-am-overlay-pill {
      position: absolute; top: 14px; left: 50%; transform: translateX(-50%);
      z-index: 460; background: rgba(15, 23, 42, 0.84); color: #fff;
      padding: 7px 14px; border-radius: 999px; font-size: 0.8rem; font-weight: 600;
    }

    .cw-am-foot {
      padding: 16px 20px; border-top: 1px solid #e2e8f0; background: #f8fafc;
      display: flex; flex-direction: column; gap: 14px;
    }
    .cw-am-preview-top {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
    }
    .cw-am-preview strong { font-size: 0.84rem; color: #0c4a6e; }
    .cw-am-updating { font-size: 0.78rem; color: #0284c7; font-weight: 600; }
    .cw-am-preview p { margin: 4px 0 0; font-size: 0.9rem; color: #0f172a; font-weight: 500; }
    .cw-am-err { display: block; margin-top: 4px; color: #dc2626; font-size: 0.8rem; }

    .cw-am-actions {
      display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap;
    }
    .cw-am-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 10px 18px; border-radius: 10px; font-size: 0.88rem; font-weight: 700;
      border: none; cursor: pointer;
    }
    .cw-am-btn.sec { background: #e2e8f0; color: #0f172a; }
    .cw-am-btn.pri { background: #0284c7; color: #ffffff; }
    .cw-am-btn.pri:hover { background: #0369a1; }
    .cw-am-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .cw-am-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }

    @media (max-width: 640px) {
      .cw-am-stage { height: 320px; }
      .cw-am-actions { flex-direction: column-reverse; }
      .cw-am-btn { justify-content: center; }
    }
  `]
})
export class StoreAddressMapConfirmComponent implements AfterViewInit, OnDestroy {
  private readonly enderecos = inject(EnderecosLojaService);

  @Input({ required: true }) endereco!: Omit<EnderecoCliente, 'id'>;
  @Output() confirmar = new EventEmitter<Omit<EnderecoCliente, 'id'>>();
  @Output() cancelar = new EventEmitter<void>();

  @ViewChild('mapEl') mapEl?: ElementRef<HTMLDivElement>;

  readonly localizandoInicial = signal(true);
  readonly movendo = signal(false);
  readonly moveuMapa = signal(false);
  readonly buscandoReverso = signal(false);
  readonly buscandoGps = signal(false);
  readonly erroMapa = signal('');
  readonly coordenadaAtual = signal<{ lat: number; lng: number } | null>(null);
  readonly enderecoDoMapa = signal<EnderecoMapsResolvido | null>(null);

  private map: L.Map | null = null;
  private ignorarProximoMove = false;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private requisicaoSeq = 0;

  ngAfterViewInit(): void {
    this.inicializarMapa();
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.map?.remove();
    this.map = null;
  }

  resumoEnderecoAtual(): string {
    const doMapa = this.moveuMapa() ? this.enderecoDoMapa() : null;
    if (doMapa) {
      const log = doMapa.logradouro || this.endereco.logradouro;
      const num = doMapa.numero || this.endereco.numero;
      const bai = doMapa.bairro || this.endereco.bairro;
      const cid = doMapa.cidade || this.endereco.cidade;
      const uf = doMapa.uf || this.endereco.uf;
      const cep = doMapa.cep || this.endereco.cep;
      return `${log}, ${num} · ${bai} · ${cid}/${uf}${cep ? ' · CEP ' + cep : ''}`;
    }
    const e = this.endereco;
    return `${e.logradouro}, ${e.numero} · ${e.bairro} · ${e.cidade}/${e.uf}${e.cep ? ' · CEP ' + e.cep : ''}`;
  }

  usarGps(): void {
    if (!navigator.geolocation || !this.map) {
      this.erroMapa.set('Geolocalização não disponível neste navegador.');
      return;
    }
    this.buscandoGps.set(true);
    this.erroMapa.set('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.buscandoGps.set(false);
        this.moveuMapa.set(true);
        this.map?.setView([coords.latitude, coords.longitude], 17, { animate: true });
      },
      () => {
        this.buscandoGps.set(false);
        this.erroMapa.set('Não foi possível obter sua localização atual.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  confirmarLocalizacao(): void {
    const coord = this.coordenadaAtual();
    if (!coord) return;

    const resultado: Omit<EnderecoCliente, 'id'> = {
      ...this.endereco,
      latitude: +coord.lat.toFixed(6),
      longitude: +coord.lng.toFixed(6)
    };

    if (this.moveuMapa()) {
      const doMapa = this.enderecoDoMapa();
      if (doMapa) {
        if (doMapa.cep && /^[0-9]{5}-?[0-9]{3}$/.test(doMapa.cep)) resultado.cep = doMapa.cep;
        if (doMapa.logradouro) resultado.logradouro = doMapa.logradouro;
        if (doMapa.numero) resultado.numero = doMapa.numero;
        if (doMapa.bairro) resultado.bairro = doMapa.bairro;
        if (doMapa.cidade) resultado.cidade = doMapa.cidade;
        if (doMapa.uf && /^[A-Za-z]{2}$/.test(doMapa.uf)) resultado.uf = doMapa.uf;
      }
    }

    this.confirmar.emit(resultado);
  }

  private inicializarMapa(): void {
    if (!this.mapEl) return;

    this.map = L.map(this.mapEl.nativeElement, {
      center: [-10.2128, -48.3603],
      zoom: 13
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(this.map);

    this.map.on('movestart', () => {
      if (!this.ignorarProximoMove) {
        this.movendo.set(true);
      }
    });

    this.map.on('moveend', () => {
      this.movendo.set(false);
      if (!this.map) return;
      const centro = this.map.getCenter().wrap();
      this.coordenadaAtual.set({ lat: centro.lat, lng: centro.lng });

      if (this.ignorarProximoMove) {
        this.ignorarProximoMove = false;
        return;
      }

      this.moveuMapa.set(true);
      this.agendarReverseGeocoding(centro.lat, centro.lng);
    });

    this.map.on('click', (ev: L.LeafletMouseEvent) => {
      this.moveuMapa.set(true);
      this.map?.panTo(ev.latlng, { animate: true });
    });

    setTimeout(() => this.map?.invalidateSize(), 60);
    void this.posicionarInicial();
  }

  private async posicionarInicial(): Promise<void> {
    this.localizandoInicial.set(true);
    try {
      if (this.endereco.latitude != null && this.endereco.longitude != null) {
        this.definirCentroInicial(this.endereco.latitude, this.endereco.longitude, 17);
        return;
      }

      const e = this.endereco;
      const numeroLimpo = (e.numero || '').trim().toUpperCase() === 'S/N' ? '' : e.numero;
      const consultas = Array.from(
        new Set(
          [
            [e.logradouro, numeroLimpo, e.bairro, e.cidade, e.uf, 'Brasil'].filter(Boolean).join(', '),
            [e.logradouro, e.cidade, e.uf, 'Brasil'].filter(Boolean).join(', '),
            [e.bairro, e.cidade, e.uf, 'Brasil'].filter(Boolean).join(', '),
            [e.cidade, e.uf, 'Brasil'].filter(Boolean).join(', ')
          ].filter((q) => q.length > 8)
        )
      );

      for (const q of consultas) {
        const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(q)}`;
        const resp = await fetch(url, { headers: { 'Accept-Language': 'pt-BR' } });
        if (!resp.ok) continue;
        const itens = (await resp.json()) as Array<{ lat?: string; lon?: string }>;
        const lat = Number(itens?.[0]?.lat);
        const lon = Number(itens?.[0]?.lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          this.definirCentroInicial(lat, lon, 17);
          return;
        }
      }

      // Fallback caso não encontre pelo texto: mantém centro inicial e deixa o usuário ajustar
      const c = this.map?.getCenter();
      if (c) this.coordenadaAtual.set({ lat: c.lat, lng: c.lng });
    } catch {
      const c = this.map?.getCenter();
      if (c) this.coordenadaAtual.set({ lat: c.lat, lng: c.lng });
    } finally {
      this.localizandoInicial.set(false);
    }
  }

  private definirCentroInicial(lat: number, lng: number, zoom: number): void {
    this.ignorarProximoMove = true;
    this.coordenadaAtual.set({ lat, lng });
    this.map?.setView([lat, lng], zoom, { animate: false });
  }

  private agendarReverseGeocoding(lat: number, lng: number): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.erroMapa.set('');
    this.debounceTimer = setTimeout(() => {
      const seq = ++this.requisicaoSeq;
      this.buscandoReverso.set(true);
      this.enderecos
        .buscarEnderecoPorCoordenadas(lat, lng)
        .then((res) => {
          if (seq !== this.requisicaoSeq) return;
          this.enderecoDoMapa.set(res);
        })
        .catch(() => {
          if (seq !== this.requisicaoSeq) return;
          this.erroMapa.set('Não foi possível consultar o nome da rua, mas o ponto exato no mapa será salvo.');
        })
        .finally(() => {
          if (seq === this.requisicaoSeq) this.buscandoReverso.set(false);
        });
    }, 450);
  }
}
