import { CUSTOM_ELEMENTS_SCHEMA, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { catchError, of } from 'rxjs';
import '@google/model-viewer';

import { AuthService } from '../../../auth/auth.service';
import { Pedido, PedidoService, StatusPedido } from '../../../services/pedido.service';
import { StoreConsumerService } from '../../../services/store-consumer.service';
import { StoreHeaderComponent } from '../store-header/store-header';

interface CarroGaragem3D {
  chave: string;
  idProduto: number;
  nome: string;
  imagemUrl: string;
  modelo3dUrl?: string;
  quantidadeTotal: number;
  ultimoPedidoNumero: string;
  ultimoPedidoId: number;
  ultimoPedidoStatus: StatusPedido;
  categoria: string;
}

const RENDERS_3D_CARROS: { keywords: string[]; url: string; glb: string }[] = [
  { keywords: ['porsche', '930', 'rwb'], url: '/assets/showcase/carro-porsche.png?v=2', glb: '/assets/models/porsche-930.glb' },
  { keywords: ['skyline', 'gt-r', 'gtr', 'r34', 'nissan'], url: '/assets/showcase/carro-porsche.png?v=2', glb: '/assets/models/skyline-r34.glb' },
  { keywords: ['mustang', 'rtr', 'spec'], url: '/assets/showcase/carro-mustang.png?v=2', glb: '/assets/models/mustang-rtr.glb' },
  { keywords: ['battista', 'pininfarina', 'eurospeed'], url: '/assets/showcase/carro-battista.png?v=2', glb: '/assets/models/battista.glb' },
  { keywords: ['ferrari', 'testarossa'], url: '/assets/showcase/carro-ferrari.png?v=2', glb: '/assets/models/ferrari-testarossa.glb' }
];

@Component({
  selector: 'app-store-my-collection',
  standalone: true,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  imports: [
    RouterLink,
    MatIconModule,
    StoreHeaderComponent
  ],
  template: `
    <div class="cw-nfs-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <!-- AMBIENTE IMERSIVO DA GARAGEM (SEM RODAPÉ) -->
      <main class="cw-nfs-garage">
        <div class="cw-nfs-vignette" aria-hidden="true"></div>

        <!-- HUD superior flutuante -->
        <header class="cw-nfs-hud-top">
          <div class="cw-hud-title">
            <span class="cw-hud-tag">GARAGEM 3D · COLDWHEELS</span>
            <h1>Minha Coleção</h1>
          </div>

          @if (auth.autenticado() && carros().length > 0) {
            <div class="cw-hud-count">
              <mat-icon>directions_car</mat-icon>
              <span>{{ carros().length }} {{ carros().length === 1 ? 'CARRINHO NA GARAGEM' : 'CARRINHOS NA GARAGEM' }}</span>
            </div>
          }
        </header>

        <!-- PALCO PRINCIPAL NO PISO DE CONCRETO -->
        @if (carregando()) {
          <section class="cw-nfs-center">
            <div class="cw-nfs-spinner"></div>
            <p class="cw-loading-txt">Preparando sua garagem 3D...</p>
          </section>
        } @else if (!auth.autenticado() || carros().length === 0) {
          <!-- GARAGEM VAZIA (limpa, sem brilho/quadrado azul) -->
          <section class="cw-nfs-empty-stage">
            <div class="cw-empty-hud">
              <span class="cw-empty-pill">SHOWROOM 3D</span>
              <h2>Garagem Vazia</h2>
              <p>
                Os <strong>carrinhos</strong> comprados na sua conta serão expostos em <strong>3D</strong>
                diretamente nesta garagem.
              </p>
              @if (!auth.autenticado()) {
                <small>Entre na sua conta para carregar os carrinhos já adquiridos.</small>
              }
              <div class="cw-empty-actions">
                @if (!auth.autenticado()) {
                  <a routerLink="/entrar" class="cw-nfs-btn primary">
                    <mat-icon>login</mat-icon> Entrar ou criar conta
                  </a>
                }
                <a routerLink="/loja/carros" class="cw-nfs-btn ghost">
                  <mat-icon>directions_car</mat-icon> Explorar Carros
                </a>
              </div>
            </div>
          </section>
        } @else {
          @let ativo = carroAtivo()!;

          <!-- CARRINHO ESTACIONADO NO PISO DE CONCRETO -->
          <section class="cw-nfs-showroom">
            @if (carros().length > 1) {
              <button type="button" class="cw-nfs-arrow left" (click)="navegar(-1)" aria-label="Carrinho anterior">
                <mat-icon>chevron_left</mat-icon>
              </button>
              <button type="button" class="cw-nfs-arrow right" (click)="navegar(1)" aria-label="Próximo carrinho">
                <mat-icon>chevron_right</mat-icon>
              </button>
            }

            <div class="cw-vehicle-bay">
              @if (ativo.modelo3dUrl) {
                <model-viewer
                  class="cw-model-viewer"
                  [attr.src]="ativo.modelo3dUrl"
                  [attr.poster]="ativo.imagemUrl"
                  [attr.alt]="ativo.nome + ' em 3D'"
                  camera-controls
                  [attr.auto-rotate]="autoRotacao() ? '' : null"
                  auto-rotate-delay="1200"
                  rotation-per-second="22deg"
                  shadow-intensity="1.2"
                  shadow-softness="0.85"
                  exposure="1.1"
                  environment-image="neutral"
                  touch-action="pan-y"
                ></model-viewer>
                <div class="cw-3d-controls">
                  <span class="cw-3d-hint">
                    <mat-icon>3d_rotation</mat-icon> Arraste para girar 360° · Scroll para zoom
                  </span>
                  <button type="button" class="cw-3d-toggle" (click)="autoRotacao.set(!autoRotacao())">
                    <mat-icon>{{ autoRotacao() ? 'pause' : 'play_arrow' }}</mat-icon>
                    {{ autoRotacao() ? 'Pausar rotação' : 'Girar automático' }}
                  </button>
                </div>
              } @else {
                <div class="cw-contact-shadow" aria-hidden="true"></div>
                <img
                  [src]="ativo.imagemUrl"
                  [alt]="ativo.nome"
                  class="cw-hero-vehicle"
                />
                <img
                  [src]="ativo.imagemUrl"
                  alt=""
                  aria-hidden="true"
                  class="cw-hero-reflection"
                />
              }
            </div>

            <aside class="cw-nfs-spec-hud">
              <div class="cw-spec-top">
                <span class="cw-spec-type">CARRO DIE-CAST 3D</span>
                <span class="cw-spec-qty">{{ ativo.quantidadeTotal }}x NA GARAGEM</span>
              </div>
              <h2>{{ ativo.nome }}</h2>
              <p class="cw-spec-meta">{{ ativo.categoria }} · Pedido {{ ativo.ultimoPedidoNumero }}</p>
              <div class="cw-spec-actions">
                <a [routerLink]="['/loja/produto/carro', ativo.idProduto]" class="cw-nfs-btn primary">
                  Ver detalhes
                </a>
                @if (ativo.ultimoPedidoStatus !== 'ENTREGUE') {
                  <a [routerLink]="['/rastrear', ativo.ultimoPedidoId]" class="cw-nfs-btn ghost">
                    Acompanhar entrega
                  </a>
                }
              </div>
            </aside>
          </section>

          <!-- DOCK INFERIOR DA GARAGEM -->
          <nav class="cw-nfs-dock" aria-label="Carrinhos estacionados na garagem">
            @for (carro of carros(); track carro.chave; let idx = $index) {
              <button
                type="button"
                class="cw-dock-slot"
                [class.active]="idx === indiceAtivo()"
                (click)="indiceAtivo.set(idx)"
              >
                <span class="cw-dock-num">{{ idx + 1 < 10 ? '0' + (idx + 1) : idx + 1 }}</span>
                <img [src]="carro.imagemUrl" [alt]="carro.nome" />
                <span class="cw-dock-name">{{ carro.nome }}</span>
              </button>
            }
          </nav>
        }
      </main>
    </div>
  `,
  styles: [`
    .cw-nfs-page {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      background: #090c10;
      color: #f8fafc;
      font-family: var(--cw-font-body, 'Archivo', system-ui, sans-serif);
    }

    .cw-nfs-garage {
      position: relative;
      flex: 1;
      min-height: calc(100vh - 76px);
      width: 100%;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 24px 32px 28px;
      box-sizing: border-box;
      background-color: #14171a;
      background-image: url('/assets/garage-hangar.jpg');
      background-size: cover;
      background-position: center 45%;
      background-repeat: no-repeat;
    }

    .cw-nfs-vignette {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
      box-shadow: inset 0 0 130px rgba(0, 0, 0, 0.72);
    }

    /* HUD Superior */
    .cw-nfs-hud-top {
      position: relative;
      z-index: 5;
      max-width: 1360px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .cw-hud-tag {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #8cdaff;
      text-shadow: 0 2px 10px rgba(0, 0, 0, 0.7);
    }

    .cw-hud-title h1 {
      margin: 2px 0 0;
      font-size: clamp(1.5rem, 2.4vw, 2.15rem);
      font-weight: 800;
      letter-spacing: -0.01em;
      text-shadow: 0 4px 18px rgba(0, 0, 0, 0.75);
    }

    .cw-hud-count {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(9, 13, 20, 0.65);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.14);
      font-size: 0.78rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: #e2e8f0;
    }

    .cw-hud-count mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      color: #8cdaff;
    }

    /* Carregando */
    .cw-nfs-center {
      position: relative;
      z-index: 5;
      margin: auto;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
    }

    .cw-nfs-spinner {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 4px solid rgba(255, 255, 255, 0.18);
      border-top-color: #8cdaff;
      animation: cwSpin 0.8s linear infinite;
    }

    @keyframes cwSpin { to { transform: rotate(360deg); } }
    .cw-loading-txt { margin: 0; color: #cbd5e1; font-weight: 600; }

    /* GARAGEM VAZIA */
    .cw-nfs-empty-stage {
      position: relative;
      z-index: 5;
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 12px;
    }

    .cw-empty-hud {
      max-width: 520px;
      width: 100%;
      background: rgba(12, 16, 23, 0.78);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 18px;
      padding: 30px 28px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
    }

    .cw-empty-pill {
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #cbd5e1;
      background: rgba(255, 255, 255, 0.08);
      padding: 4px 12px;
      border-radius: 999px;
    }

    .cw-empty-hud h2 {
      margin: 4px 0 0;
      font-size: 1.8rem;
      letter-spacing: 0.01em;
    }

    .cw-empty-hud p {
      margin: 0;
      color: #e2e8f0;
      font-size: 0.96rem;
      line-height: 1.55;
    }

    .cw-empty-hud small {
      color: #94a3b8;
      font-size: 0.84rem;
    }

    .cw-empty-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 10px;
      margin-top: 12px;
    }

    /* SHOWROOM COM CARRINHO ESTACIONADO NO CHÃO DE CONCRETO */
    .cw-nfs-showroom {
      position: relative;
      z-index: 5;
      flex: 1;
      max-width: 1360px;
      width: 100%;
      margin: 0 auto;
      display: grid;
      grid-template-columns: minmax(0, 1fr) 320px;
      align-items: end;
      gap: 24px;
      padding: 20px 0 18px;
    }

    .cw-nfs-arrow {
      position: absolute;
      top: 52%;
      transform: translateY(-50%);
      z-index: 8;
      width: 46px;
      height: 46px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(9, 13, 20, 0.68);
      backdrop-filter: blur(8px);
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background 0.2s ease, border-color 0.2s ease;
    }

    .cw-nfs-arrow:hover {
      background: rgba(255, 255, 255, 0.18);
      border-color: #ffffff;
    }

    .cw-nfs-arrow.left { left: 0; }
    .cw-nfs-arrow.right { right: 344px; }

    .cw-vehicle-bay {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      min-height: 400px;
      padding: 24px 48px 16px;
    }

    .cw-contact-shadow {
      position: absolute;
      bottom: 26px;
      width: 74%;
      height: 38px;
      border-radius: 50%;
      background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.9) 0%, rgba(0, 0, 0, 0.55) 48%, transparent 78%);
      filter: blur(8px);
      pointer-events: none;
      z-index: 2;
    }

    .cw-hero-vehicle {
      position: relative;
      z-index: 3;
      width: min(740px, 94%);
      max-height: 340px;
      object-fit: contain;
      filter: drop-shadow(0 18px 22px rgba(0, 0, 0, 0.75));
      transition: transform 0.35s ease;
    }

    .cw-hero-vehicle:hover {
      transform: scale(1.025);
    }

    .cw-model-viewer {
      position: relative;
      z-index: 4;
      width: 100%;
      height: 410px;
      background: transparent;
      --poster-color: transparent;
    }

    .cw-3d-controls {
      position: relative;
      z-index: 5;
      margin-top: 8px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }

    .cw-3d-hint {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 5px 12px;
      border-radius: 999px;
      background: rgba(9, 13, 20, 0.72);
      border: 1px solid rgba(140, 218, 255, 0.28);
      color: #cbd5e1;
      font-size: 0.76rem;
      font-weight: 600;
    }

    .cw-3d-hint mat-icon { font-size: 16px; width: 16px; height: 16px; color: #8cdaff; }

    .cw-3d-toggle {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 5px 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.22);
      background: rgba(255, 255, 255, 0.1);
      color: #f8fafc;
      font-size: 0.76rem;
      font-weight: 700;
      cursor: pointer;
    }

    .cw-3d-toggle:hover { background: rgba(255, 255, 255, 0.18); }
    .cw-3d-toggle mat-icon { font-size: 16px; width: 16px; height: 16px; }

    .cw-hero-reflection {
      position: relative;
      z-index: 1;
      width: min(740px, 94%);
      max-height: 115px;
      object-fit: contain;
      object-position: bottom;
      transform: scaleY(-1) translateY(14px);
      opacity: 0.16;
      filter: blur(2.5px);
      -webkit-mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.85) 0%, transparent 75%);
      mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.85) 0%, transparent 75%);
      pointer-events: none;
      margin-top: -18px;
    }

    /* HUD de ficha do carro */
    .cw-nfs-spec-hud {
      background: rgba(12, 16, 23, 0.78);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 16px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55);
      align-self: center;
    }

    .cw-spec-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.08em;
    }

    .cw-spec-type { color: #8cdaff; }
    .cw-spec-qty {
      background: rgba(255, 255, 255, 0.1);
      color: #e2e8f0;
      padding: 3px 8px;
      border-radius: 999px;
    }

    .cw-nfs-spec-hud h2 {
      margin: 0;
      font-size: 1.35rem;
      line-height: 1.25;
    }

    .cw-spec-meta {
      margin: 0;
      font-size: 0.84rem;
      color: #94a3b8;
    }

    .cw-spec-actions {
      display: grid;
      gap: 8px;
      margin-top: 6px;
    }

    .cw-nfs-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      padding: 10px 18px;
      border-radius: 10px;
      font-size: 0.88rem;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
      transition: filter 0.2s ease, background 0.2s ease;
    }

    .cw-nfs-btn.primary {
      background: linear-gradient(135deg, #8cdaff 0%, #38bdf8 100%);
      color: #090d14;
    }

    .cw-nfs-btn.ghost {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #f8fafc;
    }

    .cw-nfs-btn:hover { filter: brightness(1.08); }
    .cw-nfs-btn mat-icon { font-size: 18px; width: 18px; height: 18px; }

    /* Dock inferior da garagem */
    .cw-nfs-dock {
      position: relative;
      z-index: 6;
      max-width: 1360px;
      width: 100%;
      margin: 0 auto;
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding: 10px;
      border-radius: 14px;
      background: rgba(10, 14, 20, 0.72);
      backdrop-filter: blur(12px);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }

    .cw-dock-slot {
      position: relative;
      min-width: 150px;
      max-width: 170px;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1.5px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.04);
      color: #cbd5e1;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease;
    }

    .cw-dock-slot:hover {
      background: rgba(255, 255, 255, 0.1);
      transform: translateY(-2px);
    }

    .cw-dock-slot.active {
      border-color: #8cdaff;
      background: rgba(140, 218, 255, 0.14);
      color: #ffffff;
    }

    .cw-dock-num {
      position: absolute;
      top: 6px;
      left: 8px;
      font-size: 0.68rem;
      font-weight: 800;
      color: #8cdaff;
      opacity: 0.85;
    }

    .cw-dock-slot img {
      height: 52px;
      width: 100%;
      object-fit: contain;
      filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.65));
    }

    .cw-dock-name {
      font-size: 0.76rem;
      font-weight: 700;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      width: 100%;
      text-align: center;
    }

    @media (max-width: 980px) {
      .cw-nfs-garage { padding: 18px 14px 24px; }
      .cw-nfs-showroom { grid-template-columns: 1fr; }
      .cw-nfs-arrow.right { right: 0; }
      .cw-vehicle-bay { min-height: 280px; padding: 16px 24px 10px; }
    }
  `]
})
export class StoreMyCollectionComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly pedidoService = inject(PedidoService);
  private readonly consumer = inject(StoreConsumerService);
  private readonly router = inject(Router);

  readonly carregando = signal(false);
  readonly carros = signal<CarroGaragem3D[]>([]);
  readonly indiceAtivo = signal(0);
  readonly autoRotacao = signal(true);

  readonly carroAtivo = computed(() => {
    const lista = this.carros();
    if (!lista.length) return null;
    const idx = Math.min(this.indiceAtivo(), lista.length - 1);
    return lista[idx];
  });

  ngOnInit(): void {
    if (!this.auth.autenticado()) {
      return;
    }
    this.carregando.set(true);
    this.consumer.carregarCatalogo().subscribe(() => {
      this.pedidoService
        .getMeusPedidos()
        .pipe(catchError(() => of([] as Pedido[])))
        .subscribe((pedidos) => {
          this.montarGaragem(pedidos);
          this.carregando.set(false);
        });
    });
  }

  navegar(delta: number): void {
    const total = this.carros().length;
    if (total <= 1) return;
    this.indiceAtivo.update((i) => (i + delta + total) % total);
  }

  private montarGaragem(pedidos: Pedido[]): void {
    const mapa = new Map<string, CarroGaragem3D>();
    const catalogo = this.consumer.produtos();

    for (const ped of pedidos) {
      if (ped.status === 'CANCELADO' || !ped.itens) continue;
      for (const it of ped.itens) {
        // Garagem 3D exclusiva para carrinhos
        if (it.tipoProduto !== 'CARRINHO') continue;

        const chave = `CARRINHO-${it.idProduto}`;
        const prodCatalogo = catalogo.find((p) => p.tipo === 'CARRINHO' && p.id === it.idProduto);
        const nome = it.nomeProduto || prodCatalogo?.nome || 'Carrinho ColdWheels';

        const existente = mapa.get(chave);
        if (existente) {
          existente.quantidadeTotal += it.quantidade;
        } else {
          mapa.set(chave, {
            chave,
            idProduto: it.idProduto,
            nome,
            imagemUrl: this.resolverRender3D(nome, prodCatalogo?.imagemUrl),
            quantidadeTotal: it.quantidade,
            ultimoPedidoNumero: ped.numeroPedido,
            ultimoPedidoId: ped.id,
            ultimoPedidoStatus: ped.status,
            categoria: prodCatalogo?.categoriaNome || 'Die-Cast'
          });
        }
      }
    }

    const lista = Array.from(mapa.values());
    this.carros.set(lista);
    this.indiceAtivo.set(0);
    void this.detectarModelos3D(lista);
  }

  private async detectarModelos3D(lista: CarroGaragem3D[]): Promise<void> {
    const atualizada = await Promise.all(
      lista.map(async (carro) => {
        const candidatos = this.candidatosGlb(carro.idProduto, carro.nome);
        for (const url of candidatos) {
          if (await this.arquivoGlbExiste(url)) {
            return { ...carro, modelo3dUrl: url };
          }
        }
        return carro;
      })
    );
    if (atualizada.some((c) => !!c.modelo3dUrl)) {
      this.carros.set(atualizada);
    }
  }

  private candidatosGlb(idProduto: number, nome: string): string[] {
    const norm = nome
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const lista = [`/assets/models/carro-${idProduto}.glb`];
    const match = RENDERS_3D_CARROS.find((r) => r.keywords.some((kw) => norm.includes(kw)));
    if (match) lista.push(match.glb);
    return lista;
  }

  private async arquivoGlbExiste(url: string): Promise<boolean> {
    try {
      const resp = await fetch(url, { method: 'HEAD' });
      if (!resp.ok) return false;
      const tipo = (resp.headers.get('content-type') || '').toLowerCase();
      return !tipo.includes('text/html');
    } catch {
      return false;
    }
  }

  private resolverRender3D(nome: string, fallback?: string): string {
    const norm = nome
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    const match = RENDERS_3D_CARROS.find((r) => r.keywords.some((kw) => norm.includes(kw)));
    if (match) return match.url;
    return fallback || '/assets/showcase/carro-porsche.png?v=2';
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
