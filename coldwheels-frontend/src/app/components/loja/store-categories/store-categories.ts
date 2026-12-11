import { Component, OnInit, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { StoreConsumerService } from '../../../services/store-consumer.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';

interface GrupoCategoria {
  slug: string;
  nome: string;
  total: number;
  imagem: string;
  subcategorias: { slug: string; nome: string; total: number }[];
}

@Component({
  selector: 'app-store-categories',
  standalone: true,
  imports: [RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-page">
      <app-store-header
        (abrirCarrinho)="irCarrinho()"
        (navegarSecao)="onNav($event)"
      />

      <main class="cw-container">
        <nav class="cw-crumb" aria-label="Breadcrumb">
          <a routerLink="/">Início</a>
          <mat-icon>chevron_right</mat-icon>
          <span>Todas as categorias</span>
        </nav>

        <header class="cw-hero-strip">
          <div>
            <span class="cw-eyebrow">EXPLORE A COLDWHEELS</span>
            <h1>Todas as Categorias & Coleções</h1>
            <p>Navegue por categorias, escalas, linhas de pistas e coleções exclusivas de colecionador.</p>
          </div>
          <div class="cw-quick-links">
            <a routerLink="/loja/ofertas" class="cw-pill"><mat-icon>local_offer</mat-icon> Ofertas</a>
            <a routerLink="/loja/lancamentos" class="cw-pill"><mat-icon>new_releases</mat-icon> Lançamentos</a>
            <a routerLink="/loja/mais-vendidos" class="cw-pill"><mat-icon>trending_up</mat-icon> Mais vendidos</a>
            <a routerLink="/loja/colecoes" class="cw-pill"><mat-icon>collections_bookmark</mat-icon> Coleções</a>
          </div>
        </header>

        @if (consumer.carregandoCatalogo()) {
          <div class="cw-cat-grid">
            @for (s of [1, 2, 3, 4, 5, 6]; track s) {
              <div class="cw-skel"></div>
            }
          </div>
        } @else {
          <section class="cw-cat-grid">
            @for (cat of grupos(); track cat.slug) {
              <article class="cw-cat-card">
                <a [routerLink]="['/loja/categoria', cat.slug]" class="cw-cat-head">
                  <img [src]="cat.imagem" [alt]="cat.nome" />
                  <div>
                    <h2>{{ cat.nome }}</h2>
                    <span>{{ cat.total }} {{ cat.total === 1 ? 'produto' : 'produtos' }}</span>
                  </div>
                  <mat-icon>arrow_forward</mat-icon>
                </a>

                @if (cat.subcategorias.length > 0) {
                  <div class="cw-sub-list">
                    @for (sub of cat.subcategorias; track sub.slug) {
                      <a [routerLink]="['/loja/categoria', cat.slug, sub.slug]" class="cw-sub-chip">
                        <span>{{ sub.nome }}</span>
                        <small>{{ sub.total }}</small>
                      </a>
                    }
                  </div>
                }
              </article>
            }
          </section>
        }

        <section class="cw-collections-banner">
          <div>
            <h2>Coleções Especiais ColdWheels</h2>
            <p>Descubra edições limitadas da Série Glacial 12/12, Garagem Premium e Pistas de Campeonato.</p>
          </div>
          <a routerLink="/loja/colecoes" class="cw-btn-primary">Ver todas as coleções</a>
        </section>
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-container { max-width: 1200px; margin: 0 auto; padding: 20px 16px 40px; }
    .cw-crumb { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #64748b; margin-bottom: 16px; }
    .cw-crumb a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .cw-crumb mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-hero-strip {
      background: linear-gradient(135deg, #0d1624 0%, #1d3557 100%);
      color: #f8fafc; border-radius: 16px; padding: 28px; margin-bottom: 24px;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px;
    }
    .cw-eyebrow { font-size: 0.74rem; font-weight: 800; letter-spacing: 0.08em; color: #8cdaff; }
    .cw-hero-strip h1 { margin: 6px 0; font-size: 1.8rem; }
    .cw-hero-strip p { margin: 0; color: #cbd5e1; font-size: 0.94rem; }
    .cw-quick-links { display: flex; flex-wrap: wrap; gap: 10px; }
    .cw-pill {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 9px 14px; border-radius: 999px; background: rgba(140,218,255,0.14);
      border: 1px solid rgba(140,218,255,0.3); color: #fff; text-decoration: none;
      font-size: 0.84rem; font-weight: 600;
    }
    .cw-pill:hover { background: rgba(140,218,255,0.24); }
    .cw-pill mat-icon { font-size: 17px; width: 17px; height: 17px; color: #8cdaff; }
    .cw-cat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 18px; }
    .cw-cat-card {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px;
      display: flex; flex-direction: column; gap: 14px; box-shadow: 0 2px 10px rgba(15,23,42,0.05);
    }
    .cw-cat-head {
      display: flex; align-items: center; gap: 14px; text-decoration: none; color: inherit;
    }
    .cw-cat-head img {
      width: 72px; height: 72px; object-fit: contain; background: #f8fafc;
      border-radius: 12px; padding: 8px; border: 1px solid #f1f5f9;
    }
    .cw-cat-head h2 { margin: 0 0 4px; font-size: 1.08rem; color: #0f172a; }
    .cw-cat-head span { font-size: 0.82rem; color: #64748b; }
    .cw-cat-head mat-icon { margin-left: auto; color: #0284c7; }
    .cw-sub-list { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 10px; border-top: 1px solid #f1f5f9; }
    .cw-sub-chip {
      display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px;
      border-radius: 999px; background: #f0f9ff; border: 1px solid #bae6fd;
      color: #0369a1; text-decoration: none; font-size: 0.8rem; font-weight: 600;
    }
    .cw-sub-chip small { opacity: 0.75; }
    .cw-collections-banner {
      margin-top: 28px; background: #fff; border: 1px solid #bae6fd; border-radius: 14px;
      padding: 24px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px;
    }
    .cw-collections-banner h2 { margin: 0 0 6px; font-size: 1.25rem; }
    .cw-collections-banner p { margin: 0; color: #475569; font-size: 0.92rem; }
    .cw-btn-primary {
      padding: 11px 20px; border-radius: 10px; background: #0284c7; color: #fff;
      text-decoration: none; font-weight: 700; font-size: 0.9rem;
    }
    .cw-skel { height: 150px; border-radius: 14px; background: #e2e8f0; }
  `]
})
export class StoreCategoriesComponent implements OnInit {
  readonly consumer = inject(StoreConsumerService);
  private readonly router = inject(Router);

  readonly grupos = computed<GrupoCategoria[]>(() => {
    const mapa = new Map<string, GrupoCategoria>();
    for (const p of this.consumer.produtos()) {
      let g = mapa.get(p.categoriaSlug);
      if (!g) {
        g = {
          slug: p.categoriaSlug,
          nome: p.categoriaNome,
          total: 0,
          imagem: p.imagemUrl,
          subcategorias: []
        };
        mapa.set(p.categoriaSlug, g);
      }
      g.total += 1;
      const sub = g.subcategorias.find((s) => s.slug === p.subcategoriaSlug);
      if (sub) {
        sub.total += 1;
      } else {
        g.subcategorias.push({ slug: p.subcategoriaSlug, nome: p.subcategoriaNome, total: 1 });
      }
    }
    return Array.from(mapa.values());
  });

  ngOnInit(): void {
    this.consumer.carregarCatalogo().subscribe();
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
