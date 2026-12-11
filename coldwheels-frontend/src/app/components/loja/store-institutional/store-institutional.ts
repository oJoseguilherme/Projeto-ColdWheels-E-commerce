import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

import { StoreConsumerService } from '../../../services/store-consumer.service';
import { StoreUiService } from '../../../services/store-ui.service';
import { StoreHeaderComponent } from '../store-header/store-header';
import { StoreFooterComponent } from '../shared/store-footer/store-footer';

type PaginaInstitucional =
  | 'ajuda'
  | 'faq'
  | 'contato'
  | 'sobre'
  | 'privacidade'
  | 'termos'
  | 'trocas'
  | 'frete'
  | 'pagamento'
  | 'cookies';

const FAQ_ITENS = [
  { tema: 'Pedidos', q: 'Como acompanho a entrega do meu pedido?', a: 'Acesse "Meus Pedidos" no menu da sua conta, clique no pedido desejado e veja a linha do tempo completa com o código de rastreamento.' },
  { tema: 'Frete', q: 'Como funciona o Frete Grátis e o ColdWheels Full?', a: 'Compras acima de R$ 249 ou com o cupom FRETEGRATIS têm frete grátis. Produtos ColdWheels Full saem direto do nosso CD com entrega expressa.' },
  { tema: 'Pagamento', q: 'Quais formas de pagamento são aceitas?', a: 'Aceitamos Pix com aprovação imediata, cartão de crédito em até 6x sem juros e boleto bancário.' },
  { tema: 'Trocas', q: 'Qual é o prazo para solicitar troca ou devolução?', a: 'Você tem até 7 dias corridos por arrependimento (CDC) e até 30 dias para trocas ou defeitos de fabricação através da Central de Pós-venda.' },
  { tema: 'Produtos', q: 'As miniaturas são originais e lacradas?', a: 'Sim! Todos os carrinhos die-cast e pistas vendidos pela ColdWheels são 100% originais, conferidos e enviados em embalagem reforçada.' },
  { tema: 'Conta', q: 'Como altero minha senha ou excluo minha conta?', a: 'Acesse Minha Conta > Dados pessoais para alterar sua senha ou Privacidade e Segurança para gerenciar seus dados conforme a LGPD.' }
];

@Component({
  selector: 'app-store-institutional',
  standalone: true,
  imports: [FormsModule, RouterLink, MatIconModule, StoreHeaderComponent, StoreFooterComponent],
  template: `
    <div class="cw-page">
      <app-store-header (abrirCarrinho)="irCarrinho()" (navegarSecao)="onNav($event)" />

      <main class="cw-container">
        <nav class="cw-crumb" aria-label="Breadcrumb">
          <a routerLink="/">Início</a>
          <mat-icon>chevron_right</mat-icon>
          <span>{{ tituloAtual() }}</span>
        </nav>

        <div class="cw-inst-layout">
          <aside class="cw-inst-menu">
            <h3>Atendimento & Políticas</h3>
            <a routerLink="/ajuda" [class.active]="pagina() === 'ajuda'">Central de ajuda</a>
            <a routerLink="/faq" [class.active]="pagina() === 'faq'">Perguntas frequentes (FAQ)</a>
            <a routerLink="/fale-conosco" [class.active]="pagina() === 'contato'">Fale conosco</a>
            <a routerLink="/sobre" [class.active]="pagina() === 'sobre'">Sobre a ColdWheels</a>
            <a routerLink="/politica-frete" [class.active]="pagina() === 'frete'">Entrega e frete</a>
            <a routerLink="/politica-trocas" [class.active]="pagina() === 'trocas'">Trocas e devoluções</a>
            <a routerLink="/politica-pagamento" [class.active]="pagina() === 'pagamento'">Política de pagamento</a>
            <a routerLink="/politica-privacidade" [class.active]="pagina() === 'privacidade'">Política de privacidade</a>
            <a routerLink="/termos-de-uso" [class.active]="pagina() === 'termos'">Termos de uso</a>
            <a routerLink="/cookies" [class.active]="pagina() === 'cookies'">Preferências de cookies</a>
          </aside>

          <article class="cw-inst-card">
            @switch (pagina()) {
              @case ('ajuda') {
                <h1>Central de Ajuda ColdWheels</h1>
                <p class="cw-lead">Como podemos ajudar você hoje? Escolha um tópico ou acesse o autoatendimento.</p>
                <div class="cw-help-grid">
                  <a routerLink="/meus-pedidos" class="cw-help-tile"><mat-icon>local_shipping</mat-icon><strong>Rastrear pedido</strong><small>Veja onde está sua entrega</small></a>
                  <a routerLink="/pos-venda" class="cw-help-tile"><mat-icon>swap_horiz</mat-icon><strong>Trocas e devoluções</strong><small>Abra ou acompanhe protocolos</small></a>
                  <a routerLink="/faq" class="cw-help-tile"><mat-icon>help_outline</mat-icon><strong>Perguntas frequentes</strong><small>Respostas rápidas sobre a loja</small></a>
                  <a routerLink="/fale-conosco" class="cw-help-tile"><mat-icon>support_agent</mat-icon><strong>Fale conosco</strong><small>Atendimento humano dedicado</small></a>
                  <a routerLink="/politica-pagamento" class="cw-help-tile"><mat-icon>payments</mat-icon><strong>Pagamentos e NF-e</strong><small>Pix, cartões, boleto e notas</small></a>
                  <a routerLink="/minha-conta/seguranca" class="cw-help-tile"><mat-icon>security</mat-icon><strong>Conta e segurança</strong><small>Senha, privacidade e LGPD</small></a>
                </div>
              }

              @case ('faq') {
                <h1>Perguntas Frequentes (FAQ)</h1>
                <input type="search" class="cw-faq-search" [(ngModel)]="buscaFaq" placeholder="Buscar dúvida por palavra-chave..." />
                <div class="cw-faq-list">
                  @for (item of faqsFiltrados(); track item.q) {
                    <details class="cw-faq-item">
                      <summary>
                        <span class="cw-faq-tag">{{ item.tema }}</span>
                        <span>{{ item.q }}</span>
                      </summary>
                      <p>{{ item.a }}</p>
                    </details>
                  } @empty {
                    <p>Nenhuma pergunta encontrada. <a routerLink="/fale-conosco">Envie sua dúvida para nossa equipe</a>.</p>
                  }
                </div>
              }

              @case ('contato') {
                <h1>Fale Conosco</h1>
                <p class="cw-lead">Atendimento de segunda a sexta, das 8h às 18h (horário de Brasília).</p>
                <div class="cw-contact-info">
                  <div><mat-icon>mail</mat-icon> suporte&#64;coldwheels.com.br</div>
                  <div><mat-icon>call</mat-icon> (63) 3210-1212 · WhatsApp Oficial</div>
                  <div><mat-icon>location_on</mat-icon> Palmas — Tocantins, Brasil</div>
                </div>
                <form class="cw-form" (ngSubmit)="enviarContato()">
                  <label><span>Seu nome</span><input type="text" name="cNome" [(ngModel)]="contatoNome" required /></label>
                  <label><span>E-mail</span><input type="email" name="cEmail" [(ngModel)]="contatoEmail" required /></label>
                  <label>
                    <span>Assunto</span>
                    <select name="cAssunto" [(ngModel)]="contatoAssunto">
                      <option>Dúvida sobre pedido</option>
                      <option>Troca ou devolução</option>
                      <option>Pagamento ou Nota Fiscal</option>
                      <option>Sugestão ou elogio</option>
                    </select>
                  </label>
                  <label><span>Mensagem</span><textarea name="cMsg" [(ngModel)]="contatoMsg" rows="4" required></textarea></label>
                  <button type="submit" class="cw-btn-pri">Enviar mensagem</button>
                </form>
              }

              @case ('sobre') {
                <h1>Sobre a ColdWheels</h1>
                <p class="cw-lead">Nascemos da paixão por miniaturas die-cast e pistas de alta velocidade, combinando curadoria de colecionador com logística de ponta.</p>
                <p>Cada miniatura e conjunto de pista passa por inspeção cuidadosa antes da expedição, garantindo blisters preservados, peças originais e entrega segura em todo o território nacional.</p>
                <div class="cw-about-stats">
                  <div><strong>+15.000</strong><span>Colecionadores atendidos</span></div>
                  <div><strong>100%</strong><span>Produtos originais</span></div>
                  <div><strong>4.9 ★</strong><span>Avaliação média dos clientes</span></div>
                </div>
              }

              @case ('privacidade') {
                <h1>Política de Privacidade (LGPD)</h1>
                <p>A ColdWheels respeita sua privacidade e trata seus dados pessoais em total conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p>
                <h2>1. Dados coletados</h2>
                <p>Coletamos apenas os dados necessários para processar compras, emitir notas fiscais, entregar pedidos e oferecer atendimento personalizado.</p>
                <h2>2. Segurança</h2>
                <p>Suas credenciais são protegidas via Keycloak OIDC e nunca armazenamos dados sensíveis de cartões de crédito.</p>
                <h2>3. Seus direitos</h2>
                <p>Você pode consultar, corrigir ou solicitar a exclusão definitiva dos seus dados a qualquer momento em <a routerLink="/minha-conta/seguranca">Privacidade e Segurança</a>.</p>
              }

              @case ('termos') {
                <h1>Termos de Uso</h1>
                <p>Ao navegar e comprar na loja ColdWheels, você concorda com as condições de uso, preços exibidos em reais (BRL) e regras de disponibilidade em estoque.</p>
                <h2>Cadastro e responsabilidade</h2>
                <p>O cliente é responsável pela veracidade dos dados cadastrais e pela confidencialidade de sua senha de acesso.</p>
                <h2>Propriedade intelectual</h2>
                <p>Marcas, logotipos, fotografias e conteúdos exibidos na plataforma são protegidos por direitos autorais.</p>
              }

              @case ('trocas') {
                <h1>Política de Trocas e Devoluções</h1>
                <p>Queremos que sua experiência de colecionador seja impecável. Você pode solicitar troca, devolução ou cancelamento diretamente em <a routerLink="/pos-venda">Pós-venda</a>.</p>
                <ul>
                  <li><strong>Direito de arrependimento:</strong> até 7 dias corridos após o recebimento, com reembolso integral.</li>
                  <li><strong>Troca por avaria ou defeito:</strong> até 30 dias corridos, com postagem reversa gratuita.</li>
                  <li><strong>Reembolso:</strong> estorno no cartão em até 2 faturas ou via Pix em até 48 horas úteis após conferência.</li>
                </ul>
              }

              @case ('frete') {
                <h1>Política de Entrega e Frete</h1>
                <p>Enviamos para todos os estados do Brasil com embalagem reforçada contra impactos para preservar caixas e blisters.</p>
                <ul>
                  <li><strong>ColdWheels Full ⚡:</strong> despacho no mesmo dia útil para pedidos aprovados até 14h.</li>
                  <li><strong>Frete Grátis:</strong> disponível para compras acima de R$ 249 ou mediante cupom promocional.</li>
                  <li><strong>Rastreamento:</strong> código disponibilizado automaticamente em <a routerLink="/meus-pedidos">Meus Pedidos</a>.</li>
                </ul>
              }

              @case ('pagamento') {
                <h1>Política de Pagamento</h1>
                <p>Todas as transações passam por camadas de verificação antifraude e criptografia ponta a ponta.</p>
                <ul>
                  <li><strong>Pix:</strong> aprovação instantânea e liberação imediata para separação.</li>
                  <li><strong>Cartão de crédito:</strong> parcelamento em até 6x sem juros nas principais bandeiras.</li>
                  <li><strong>Boleto bancário:</strong> vencimento em 2 dias úteis, com compensação em até 1 dia útil.</li>
                </ul>
              }

              @case ('cookies') {
                <h1>Preferências de Cookies</h1>
                <p class="cw-lead">Gerencie como a ColdWheels utiliza cookies para melhorar sua navegação.</p>
                <div class="cw-cookie-list">
                  <label class="cw-cookie-row">
                    <div><strong>Cookies essenciais (sempre ativos)</strong><small>Necessários para carrinho, sessão de login e segurança.</small></div>
                    <input type="checkbox" checked disabled />
                  </label>
                  <label class="cw-cookie-row">
                    <div><strong>Desempenho e análise</strong><small>Ajudam a entender quais páginas e produtos são mais procurados.</small></div>
                    <input type="checkbox" [(ngModel)]="cookies.desempenho" />
                  </label>
                  <label class="cw-cookie-row">
                    <div><strong>Personalização</strong><small>Lembram seu idioma, vistos recentemente e preferências da vitrine.</small></div>
                    <input type="checkbox" [(ngModel)]="cookies.personalizacao" />
                  </label>
                  <label class="cw-cookie-row">
                    <div><strong>Marketing e ofertas</strong><small>Permitem exibir campanhas 12/12 mais relevantes para sua coleção.</small></div>
                    <input type="checkbox" [(ngModel)]="cookies.marketing" />
                  </label>
                </div>
                <button type="button" class="cw-btn-pri" (click)="salvarCookies()">Salvar preferências de cookies</button>
              }
            }
          </article>
        </div>
      </main>

      <app-store-footer />
    </div>
  `,
  styles: [`
    .cw-page { min-height: 100vh; background: #f4f7fa; color: #0f172a; }
    .cw-container { max-width: 1180px; margin: 0 auto; padding: 20px 16px 48px; }
    .cw-crumb { display: flex; align-items: center; gap: 6px; font-size: 0.85rem; color: #64748b; margin-bottom: 16px; }
    .cw-crumb a { color: #0284c7; text-decoration: none; font-weight: 600; }
    .cw-crumb mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .cw-inst-layout { display: grid; grid-template-columns: 260px minmax(0, 1fr); gap: 22px; align-items: start; }
    .cw-inst-menu {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px;
      display: flex; flex-direction: column; gap: 4px; position: sticky; top: 88px;
    }
    .cw-inst-menu h3 { margin: 0 0 8px; font-size: 0.92rem; color: #64748b; text-transform: uppercase; }
    .cw-inst-menu a {
      padding: 9px 12px; border-radius: 8px; text-decoration: none; color: #334155; font-size: 0.88rem; font-weight: 600;
    }
    .cw-inst-menu a:hover { background: #f1f5f9; }
    .cw-inst-menu a.active { background: #e0f2fe; color: #0369a1; }
    .cw-inst-card {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 28px;
      display: flex; flex-direction: column; gap: 14px; line-height: 1.65;
    }
    .cw-inst-card h1 { margin: 0; font-size: 1.6rem; }
    .cw-inst-card h2 { margin: 10px 0 0; font-size: 1.1rem; color: #0369a1; }
    .cw-lead { font-size: 1rem; color: #475569; margin: 0; }
    .cw-help-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 8px; }
    .cw-help-tile {
      padding: 18px; border-radius: 12px; border: 1px solid #e2e8f0; background: #f8fafc;
      text-decoration: none; color: inherit; display: flex; flex-direction: column; gap: 6px;
    }
    .cw-help-tile:hover { border-color: #7dd3fc; background: #f0f9ff; }
    .cw-help-tile mat-icon { color: #0284c7; }
    .cw-help-tile small { color: #64748b; }
    .cw-faq-search { padding: 11px 14px; border: 1px solid #cbd5e1; border-radius: 10px; font-size: 0.94rem; }
    .cw-faq-list { display: grid; gap: 10px; }
    .cw-faq-item { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; background: #f8fafc; }
    .cw-faq-item summary { font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 10px; }
    .cw-faq-tag { background: #e0f2fe; color: #0369a1; font-size: 0.74rem; padding: 2px 8px; border-radius: 999px; }
    .cw-faq-item p { margin: 10px 0 0; color: #475569; font-size: 0.92rem; }
    .cw-contact-info { display: flex; flex-wrap: wrap; gap: 16px; padding: 14px; border-radius: 10px; background: #f0f9ff; color: #0c4a6e; font-size: 0.88rem; font-weight: 600; }
    .cw-contact-info div { display: flex; align-items: center; gap: 6px; }
    .cw-form { display: grid; gap: 12px; max-width: 560px; }
    .cw-form label { display: grid; gap: 4px; font-size: 0.86rem; font-weight: 600; }
    .cw-form input, .cw-form select, .cw-form textarea { padding: 10px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: inherit; }
    .cw-about-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-top: 8px; }
    .cw-about-stats div { padding: 18px; border-radius: 12px; background: #f0f9ff; text-align: center; display: flex; flex-direction: column; }
    .cw-about-stats strong { font-size: 1.5rem; color: #0284c7; }
    .cw-about-stats span { font-size: 0.84rem; color: #334155; }
    .cw-cookie-list { display: grid; gap: 10px; }
    .cw-cookie-row {
      display: flex; justify-content: space-between; align-items: center; gap: 16px;
      padding: 14px 16px; border-radius: 10px; border: 1px solid #e2e8f0; background: #f8fafc; cursor: pointer;
    }
    .cw-cookie-row div { display: flex; flex-direction: column; }
    .cw-cookie-row small { color: #64748b; }
    .cw-btn-pri {
      padding: 11px 20px; border-radius: 10px; border: none; background: #0284c7; color: #fff;
      font-weight: 700; font-size: 0.9rem; cursor: pointer; justify-self: start;
    }
    @media (max-width: 860px) {
      .cw-inst-layout, .cw-help-grid, .cw-about-stats { grid-template-columns: 1fr; }
      .cw-inst-menu { position: static; }
    }
  `]
})
export class StoreInstitutionalComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly consumer = inject(StoreConsumerService);
  private readonly ui = inject(StoreUiService);

  readonly pagina = signal<PaginaInstitucional>('ajuda');
  buscaFaq = '';
  contatoNome = '';
  contatoEmail = '';
  contatoAssunto = 'Dúvida sobre pedido';
  contatoMsg = '';
  cookies = { ...this.consumer.preferenciasCookies() };

  readonly tituloAtual = computed(() => {
    const mapa: Record<PaginaInstitucional, string> = {
      ajuda: 'Central de ajuda',
      faq: 'Perguntas frequentes',
      contato: 'Fale conosco',
      sobre: 'Sobre a ColdWheels',
      privacidade: 'Política de privacidade',
      termos: 'Termos de uso',
      trocas: 'Política de trocas e devoluções',
      frete: 'Política de entrega e frete',
      pagamento: 'Política de pagamento',
      cookies: 'Preferências de cookies'
    };
    return mapa[this.pagina()];
  });

  readonly faqsFiltrados = computed(() => {
    const q = this.buscaFaq.trim().toLowerCase();
    if (!q) return FAQ_ITENS;
    return FAQ_ITENS.filter(
      (i) => i.q.toLowerCase().includes(q) || i.a.toLowerCase().includes(q) || i.tema.toLowerCase().includes(q)
    );
  });

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      this.pagina.set((d['instPagina'] as PaginaInstitucional) || 'ajuda');
    });
  }

  enviarContato(): void {
    if (!this.contatoNome.trim() || !this.contatoEmail.trim() || !this.contatoMsg.trim()) return;
    this.contatoNome = '';
    this.contatoEmail = '';
    this.contatoMsg = '';
    this.ui.mostrarToast('Mensagem enviada! Responderemos em breve no seu e-mail.', 'sucesso');
  }

  salvarCookies(): void {
    this.consumer.salvarPreferenciasCookies({ ...this.cookies });
    this.ui.mostrarToast('Preferências de cookies salvas!', 'sucesso');
  }

  irCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onNav(secao: string): void {
    void this.router.navigate(['/'], { fragment: secao });
  }
}
