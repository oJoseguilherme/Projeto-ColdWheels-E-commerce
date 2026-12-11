import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-store-footer',
  standalone: true,
  imports: [RouterLink, MatIconModule],
  template: `
    <footer class="cw-global-footer">
      <div class="cw-gf-grid">
        <div class="cw-gf-brand">
          <a routerLink="/" class="cw-gf-logo">COLDWHEELS</a>
          <p>
            Loja oficial de miniaturas die-cast, pistas radicais e colecionáveis de alta velocidade.
            Envio protegido para todo o Brasil.
          </p>
          <div class="cw-gf-badges">
            <span><mat-icon>verified_user</mat-icon> Compra Segura</span>
            <span><mat-icon>local_shipping</mat-icon> ColdWheels Full</span>
          </div>
        </div>

        <nav class="cw-gf-col" aria-label="Explorar loja">
          <h3>Explorar</h3>
          <a routerLink="/loja/catalogo">Catálogo completo</a>
          <a routerLink="/loja/categorias">Todas as categorias</a>
          <a routerLink="/loja/ofertas">Ofertas e promoções</a>
          <a routerLink="/loja/lancamentos">Lançamentos</a>
          <a routerLink="/loja/mais-vendidos">Mais vendidos</a>
          <a routerLink="/loja/colecoes">Coleções</a>
        </nav>

        <nav class="cw-gf-col" aria-label="Minha conta">
          <h3>Minha Conta</h3>
          <a routerLink="/minha-conta">Visão geral</a>
          <a routerLink="/meus-pedidos">Meus pedidos</a>
          <a routerLink="/loja/favoritos">Favoritos</a>
          <a routerLink="/loja/recentes">Vistos recentemente</a>
          <a routerLink="/loja/carrinho">Meu carrinho</a>
          <a routerLink="/pos-venda">Trocas e devoluções</a>
        </nav>

        <nav class="cw-gf-col" aria-label="Atendimento e políticas">
          <h3>Atendimento & Políticas</h3>
          <a routerLink="/ajuda">Central de ajuda</a>
          <a routerLink="/faq">Perguntas frequentes</a>
          <a routerLink="/fale-conosco">Fale conosco</a>
          <a routerLink="/sobre">Sobre a ColdWheels</a>
          <a routerLink="/politica-frete">Entrega e frete</a>
          <a routerLink="/politica-trocas">Trocas e devoluções</a>
          <a routerLink="/politica-pagamento">Política de pagamento</a>
        </nav>
      </div>

      <div class="cw-gf-bottom">
        <span>© 2026 ColdWheels Colecionáveis Ltda. Todos os direitos reservados.</span>
        <div class="cw-gf-legal">
          <a routerLink="/politica-privacidade">Privacidade</a>
          <a routerLink="/termos-de-uso">Termos de uso</a>
          <a routerLink="/cookies">Preferências de cookies</a>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    .cw-global-footer {
      background: #0d1624;
      color: #cbd5e1;
      margin-top: 56px;
      border-top: 1px solid rgba(140, 218, 255, 0.16);
      font-family: var(--cw-font-body, 'Archivo', sans-serif);
    }
    .cw-gf-grid {
      max-width: 1240px;
      margin: 0 auto;
      padding: 44px 20px 32px;
      display: grid;
      grid-template-columns: 1.5fr repeat(3, 1fr);
      gap: 32px;
    }
    .cw-gf-logo {
      font-family: var(--cw-font-brand, 'Heavy Heap', Impact, sans-serif);
      font-size: 1.5rem;
      letter-spacing: 0.06em;
      color: #8cdaff;
      text-decoration: none;
    }
    .cw-gf-brand p {
      margin: 12px 0 16px;
      font-size: 0.88rem;
      line-height: 1.6;
      color: #94a3b8;
      max-width: 320px;
    }
    .cw-gf-badges {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .cw-gf-badges span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: 999px;
      background: rgba(140, 218, 255, 0.1);
      border: 1px solid rgba(140, 218, 255, 0.22);
      color: #c2eeff;
      font-size: 0.76rem;
      font-weight: 600;
    }
    .cw-gf-badges mat-icon { font-size: 15px; width: 15px; height: 15px; }
    .cw-gf-col {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .cw-gf-col h3 {
      margin: 0 0 6px;
      font-size: 0.92rem;
      font-weight: 700;
      color: #f8fafc;
    }
    .cw-gf-col a {
      color: #94a3b8;
      text-decoration: none;
      font-size: 0.85rem;
      transition: color 0.15s ease;
    }
    .cw-gf-col a:hover { color: #8cdaff; }
    .cw-gf-bottom {
      max-width: 1240px;
      margin: 0 auto;
      padding: 18px 20px 26px;
      border-top: 1px solid rgba(148, 163, 184, 0.15);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.8rem;
      color: #64748b;
    }
    .cw-gf-legal { display: flex; gap: 18px; flex-wrap: wrap; }
    .cw-gf-legal a { color: #94a3b8; text-decoration: none; }
    .cw-gf-legal a:hover { color: #8cdaff; }
    @media (max-width: 900px) {
      .cw-gf-grid { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 560px) {
      .cw-gf-grid { grid-template-columns: 1fr; }
    }
  `]
})
export class StoreFooterComponent {}
