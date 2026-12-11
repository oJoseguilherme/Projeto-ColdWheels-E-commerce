import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  QueryList,
  ViewChild,
  ViewChildren,
  effect,
  inject,
  signal
} from '@angular/core';
import { CommonModule, DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../services/auth.service';
import { CartService } from '../../../services/cart.service';
import { I18nService, IdiomaOpcao } from '../../../services/i18n.service';
import { ProdutoLoja, StoreConsumerService } from '../../../services/store-consumer.service';

@Component({
  selector: 'app-store-header',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule],
  templateUrl: './store-header.html',
  styleUrl: './store-header.css'
})
export class StoreHeaderComponent implements AfterViewInit {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);

  readonly auth = inject(AuthService);
  readonly cart = inject(CartService);
  readonly i18n = inject(I18nService);
  readonly consumer = inject(StoreConsumerService);

  @ViewChild('langTrigger') langTriggerRef?: ElementRef<HTMLButtonElement>;
  @ViewChild('langMenu') langMenuRef?: ElementRef<HTMLDivElement>;
  @ViewChild('langGroup') langGroupRef?: ElementRef<HTMLDivElement>;
  @ViewChildren('navLinkEl') navLinkEls?: QueryList<ElementRef<HTMLAnchorElement>>;

  @Input() termoBusca = '';
  @Output() termoBuscaChange = new EventEmitter<string>();
  @Output() navegarSecao = new EventEmitter<string>();
  @Output() abrirCarrinho = new EventEmitter<void>();

  readonly menuIdiomaAberto = signal(false);
  readonly menuContaAberto = signal(false);
  readonly menuMobileAberto = signal(false);
  readonly sugestoesAbertas = signal(false);
  readonly abaAtiva = signal<string>('');
  readonly lampLeft = signal<number>(0);
  readonly lampWidth = signal<number>(0);
  readonly lampPronta = signal<boolean>(false);

  private enterMenuOnOpen = false;

  constructor() {
    effect(() => {
      // Recalcula a pílula da aba ativa sempre que o idioma mudar a largura dos links
      this.i18n.idiomaAtual();
      if (typeof requestAnimationFrame !== 'undefined') {
        requestAnimationFrame(() => this.atualizarPosicaoLamp(this.abaAtiva()));
      }
    });
  }

  ngAfterViewInit(): void {
    this.consumer.carregarCatalogo().subscribe();
    this.configurarFallbackFocusgroup();
    this.sincronizarAbaComRota();
    requestAnimationFrame(() => this.atualizarPosicaoLamp(this.abaAtiva()));
  }

  private sincronizarAbaComRota(): void {
    const path = this.router.url.split('?')[0].split('#')[0];
    if (path.startsWith('/loja/carros')) {
      this.abaAtiva.set('miniaturas');
    } else if (path.startsWith('/loja/pistas')) {
      this.abaAtiva.set('pistas');
    } else if (path.startsWith('/minha-colecao')) {
      this.abaAtiva.set('minha-colecao');
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    this.atualizarPosicaoLamp(this.abaAtiva());
  }

  private atualizarPosicaoLamp(secao: string): void {
    const links = this.navLinkEls?.toArray();
    if (!links?.length || !secao) {
      this.lampPronta.set(false);
      return;
    }
    const alvo = links.find((ref) => ref.nativeElement.dataset['tab'] === secao)?.nativeElement;
    if (!alvo) {
      this.lampPronta.set(false);
      return;
    }
    this.lampLeft.set(alvo.offsetLeft);
    this.lampWidth.set(alvo.offsetWidth);
    this.lampPronta.set(true);
  }

  private configurarFallbackFocusgroup(): void {
    const group = this.langGroupRef?.nativeElement;
    if (!group || typeof HTMLElement === 'undefined') {
      return;
    }

    if (!('focusGroup' in HTMLElement.prototype)) {
      group.setAttribute('role', 'menu');
      group.addEventListener(
        'keydown',
        (event: KeyboardEvent) => {
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
            return;
          }
          const items = Array.from(group.querySelectorAll<HTMLButtonElement>('button')).filter(
            (item) => !item.disabled && item.getAttribute('aria-disabled') !== 'true'
          );
          if (!items.length) {
            return;
          }
          const current = items.indexOf(this.document.activeElement as HTMLButtonElement);
          if (current < 0) {
            return;
          }
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? items.length - 1
                : (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
          event.preventDefault();
          event.stopImmediatePropagation();
          items[next].focus({ preventScroll: true });
        },
        true
      );
    }
  }

  onLangTriggerClick(): void {
    if (typeof HTMLButtonElement !== 'undefined' && 'commandForElement' in HTMLButtonElement.prototype) {
      return;
    }
    const menu = this.langMenuRef?.nativeElement;
    if (menu && typeof menu.togglePopover === 'function') {
      menu.togglePopover();
    }
  }

  onLangTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.enterMenuOnOpen = true;
      if (this.menuIdiomaAberto()) {
        this.focarPrimeiroIdioma();
        this.enterMenuOnOpen = false;
      } else {
        this.langTriggerRef?.nativeElement.click();
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      this.enterMenuOnOpen = true;
    }
  }

  onLangPopoverToggle(event: Event): void {
    const toggleEvent = event as ToggleEvent;
    const aberto = toggleEvent.newState === 'open';
    this.menuIdiomaAberto.set(aberto);

    if (aberto) {
      this.posicionarMenuFallback();
      if (this.enterMenuOnOpen) {
        this.enterMenuOnOpen = false;
        this.focarPrimeiroIdioma();
      }
    } else {
      this.enterMenuOnOpen = false;
    }
  }

  private focarPrimeiroIdioma(): void {
    const group = this.langGroupRef?.nativeElement;
    if (!group) {
      return;
    }
    const ativo =
      group.querySelector<HTMLButtonElement>('button[aria-checked="true"]') ??
      group.querySelector<HTMLButtonElement>('button');
    ativo?.focus({ preventScroll: true });
  }

  private posicionarMenuFallback(): void {
    if (typeof CSS !== 'undefined' && CSS.supports('position-area', 'block-end')) {
      return;
    }
    const trigger = this.langTriggerRef?.nativeElement;
    const menu = this.langMenuRef?.nativeElement;
    if (!trigger || !menu) {
      return;
    }
    const triggerRect = trigger.getBoundingClientRect();
    const menuWidth = menu.offsetWidth || 180;
    const left = Math.max(
      8,
      Math.min(triggerRect.right - menuWidth, window.innerWidth - menuWidth - 8)
    );
    const top = triggerRect.bottom + 6;
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
  }

  selecionarIdioma(idioma: IdiomaOpcao): void {
    const mudou = idioma.code !== this.i18n.idiomaAtual().code;
    this.i18n.definirIdioma(idioma);
    const menu = this.langMenuRef?.nativeElement;
    if (menu && typeof menu.hidePopover === 'function' && menu.matches(':popover-open')) {
      menu.hidePopover();
    }
    if (mudou && typeof window !== 'undefined') {
      window.location.reload();
    }
  }

  sugestoesBusca(): ProdutoLoja[] {
    const q = this.termoBusca.trim().toLowerCase();
    if (q.length < 2) return [];
    return this.consumer
      .produtos()
      .filter((p) => `${p.nome} ${p.categoriaNome} ${p.marca}`.toLowerCase().includes(q))
      .slice(0, 5);
  }

  onBuscar(): void {
    this.termoBuscaChange.emit(this.termoBusca);
    this.sugestoesAbertas.set(this.termoBusca.trim().length >= 2);
  }

  onSubmitBusca(): void {
    this.sugestoesAbertas.set(false);
    const q = this.termoBusca.trim();
    this.termoBuscaChange.emit(q);
    void this.router.navigate(['/loja/busca'], { queryParams: q ? { q } : {} });
  }

  abrirSugestao(p: ProdutoLoja): void {
    this.sugestoesAbertas.set(false);
    void this.router.navigate(['/loja/produto', p.tipoSlug, p.id]);
  }

  limparBusca(): void {
    this.termoBusca = '';
    this.sugestoesAbertas.set(false);
    this.termoBuscaChange.emit('');
  }

  onLogoClick(event: Event): void {
    const caminhoAtual = this.router.url.split('?')[0].split('#')[0];
    if (caminhoAtual === '/' || caminhoAtual === '') {
      event.preventDefault();
      this.abaAtiva.set('');
      this.atualizarPosicaoLamp('');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  irParaSecao(secao: string, event: Event): void {
    event.preventDefault();
    this.abaAtiva.set(secao);
    this.atualizarPosicaoLamp(secao);

    if (secao === 'minha-colecao') {
      void this.router.navigate(['/minha-colecao']);
      return;
    }
    if (secao === 'miniaturas') {
      this.router.navigate(['/loja/carros']);
      return;
    }
    if (secao === 'pistas') {
      this.router.navigate(['/loja/pistas']);
      return;
    }

    const path = this.router.url.split('?')[0].split('#')[0];
    if (path !== '/' && path !== '') {
      this.router.navigate(['/'], { fragment: secao });
      return;
    }

    this.navegarSecao.emit(secao);
  }

  onEntrarClick(): void {
    this.auth.abrirModalLogin();
  }

  onAbrirCarrinho(): void {
    void this.router.navigate(['/loja/carrinho']);
  }

  onSairClick(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/');
  }
}
