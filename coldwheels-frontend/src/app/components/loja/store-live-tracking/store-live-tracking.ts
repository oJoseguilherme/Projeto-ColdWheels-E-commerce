import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';
import { StoreTrackingMapComponent } from '../shared/store-tracking-map/store-tracking-map';

@Component({
  selector: 'app-store-live-tracking',
  standalone: true,
  imports: [
    RouterLink,
    MatIconModule,
    StoreHeaderComponent,
    StoreFooterComponent,
    StoreTrackingMapComponent
  ],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <nav class="cw-crumb" aria-label="Breadcrumb">
          <a routerLink="/">Início</a>
          <mat-icon>chevron_right</mat-icon>
          <a routerLink="/meus-pedidos">Meus Pedidos</a>
          <mat-icon>chevron_right</mat-icon>
          <span>Rastreamento ao vivo #{{ pedidoId() }}</span>
        </nav>

        @if (pedidoId() > 0) {
          <app-store-tracking-map [pedidoId]="pedidoId()" [mostrarCodigo]="true" />
        } @else {
          <section class="cw-invalid">
            <mat-icon>error_outline</mat-icon>
            <h1>Pedido inválido</h1>
            <a routerLink="/meus-pedidos" class="cw-btn">Voltar para Meus Pedidos</a>
          </section>
        }
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-container { max-width: 1040px; margin: 0 auto; padding: 20px 16px 48px; }
    .cw-crumb { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #64748b; margin-bottom: 16px; }
    .cw-crumb a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .cw-crumb mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-invalid { background: #fff; border-radius: 14px; padding: 40px; text-align: center; display: grid; gap: 10px; justify-items: center; }
    .cw-btn { padding: 10px 18px; border-radius: 9px; background: #0284c7; color: #fff; text-decoration: none; font-weight: 700; }
  `]
})
export class StoreLiveTrackingPageComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly pedidoId = signal(0);

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('pedidoId'));
      this.pedidoId.set(Number.isFinite(id) && id > 0 ? id : 0);
    });
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
