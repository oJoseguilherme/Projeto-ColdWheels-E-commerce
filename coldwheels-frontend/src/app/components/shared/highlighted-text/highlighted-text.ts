import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, inject, input, signal } from '@angular/core';

@Component({
  selector: 'app-highlighted-text',
  standalone: true,
  template: `
    <span
      class="cw-ht-wrap"
      [class.cw-ht-active]="ativo()"
      [attr.data-from]="from()"
      [style.--ht-delay.s]="delay()"
    >
      <span class="cw-ht-ice" aria-hidden="true">
        <span class="cw-ht-sheen"></span>
        <span class="cw-ht-drip cw-ht-drip-1"></span>
        <span class="cw-ht-drip cw-ht-drip-2"></span>
      </span>
      <span class="cw-ht-content"><ng-content /></span>
    </span>
  `,
  styles: `
    :host {
      display: inline;
      font: inherit;
      font-weight: inherit;
      line-height: inherit;
      letter-spacing: inherit;
    }

    .cw-ht-wrap {
      position: relative;
      display: inline;
      padding: 0 0.16em;
      isolation: isolate;
    }

    /* Cápsula de gelo líquido translúcido suave atrás da palavra, preservando o baseline */
    .cw-ht-ice {
      position: absolute;
      inset: -0.04em -0.04em -0.1em;
      z-index: -1;
      border-radius: 12px 14px 10px 13px / 11px 13px 12px 10px;
      pointer-events: none;
      background: linear-gradient(
        150deg,
        rgba(255, 255, 255, 0.22) 0%,
        rgba(186, 230, 253, 0.13) 40%,
        rgba(56, 189, 248, 0.09) 72%,
        rgba(224, 242, 254, 0.2) 100%
      );
      border: 1px solid rgba(224, 242, 254, 0.36);
      box-shadow:
        inset 0 1px 2px rgba(255, 255, 255, 0.52),
        inset 0 -2px 5px rgba(14, 165, 233, 0.2),
        0 4px 14px rgba(6, 24, 44, 0.24);
      backdrop-filter: blur(5px) saturate(1.2);
      -webkit-backdrop-filter: blur(5px) saturate(1.2);
      transform: scaleY(0);
      transform-origin: bottom center;
      opacity: 0;
      transition:
        transform 0.9s cubic-bezier(0.22, 1, 0.36, 1) var(--ht-delay, 0s),
        opacity 0.7s ease var(--ht-delay, 0s);
    }

    .cw-ht-wrap[data-from='left'] .cw-ht-ice {
      transform: scaleX(0);
      transform-origin: left center;
    }

    .cw-ht-wrap[data-from='right'] .cw-ht-ice {
      transform: scaleX(0);
      transform-origin: right center;
    }

    .cw-ht-wrap[data-from='top'] .cw-ht-ice {
      transform: scaleY(0);
      transform-origin: top center;
    }

    .cw-ht-wrap.cw-ht-active .cw-ht-ice {
      transform: scale(1);
      opacity: 1;
    }

    /* Sincronização nativa com o rolamento: só começa a congelar ao chegar na seção */
    @supports (animation-timeline: view()) {
      @media (prefers-reduced-motion: no-preference) {
        .cw-ht-ice {
          transition: none;
          animation: cwWordIceScrollFreeze linear both;
          animation-timeline: view();
          animation-range: entry 35% cover 58%;
        }
      }
    }

    @keyframes cwWordIceScrollFreeze {
      0%,
      12% {
        transform: scaleY(0);
        opacity: 0;
        filter: blur(4px);
      }
      100% {
        transform: scaleY(1);
        opacity: 1;
        filter: blur(0);
      }
    }

    /* Reflexo especular suave passando sobre o gelo */
    .cw-ht-sheen {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      overflow: hidden;
    }

    .cw-ht-sheen::before {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(
        112deg,
        transparent 24%,
        rgba(255, 255, 255, 0.26) 48%,
        rgba(224, 242, 254, 0.1) 58%,
        transparent 76%
      );
      transform: translateX(-130%);
    }

    /* Gotinhas sutis derretendo na base da cápsula */
    .cw-ht-drip {
      position: absolute;
      bottom: -2px;
      width: 4.5px;
      height: 6.5px;
      border-radius: 50% 50% 50% 50% / 35% 35% 65% 65%;
      background: linear-gradient(180deg, rgba(224, 242, 254, 0.7) 0%, rgba(125, 211, 252, 0.72) 100%);
      box-shadow:
        inset 0 1px 1px rgba(255, 255, 255, 0.75),
        0 2px 5px rgba(56, 189, 248, 0.3);
      opacity: 0;
      transform: translateY(0) scale(0.7);
    }

    .cw-ht-drip-1 {
      left: 24%;
    }

    .cw-ht-drip-2 {
      right: 22%;
      width: 3.5px;
      height: 5.5px;
    }

    @media (prefers-reduced-motion: no-preference) {
      .cw-ht-wrap.cw-ht-active .cw-ht-sheen::before {
        animation: cwWordIceSheen 7.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
      }

      .cw-ht-wrap.cw-ht-active .cw-ht-drip-1 {
        animation: cwWordIceDrip 5.4s cubic-bezier(0.45, 0, 0.55, 1) 1s infinite;
      }

      .cw-ht-wrap.cw-ht-active .cw-ht-drip-2 {
        animation: cwWordIceDrip 6.4s cubic-bezier(0.45, 0, 0.55, 1) 3s infinite;
      }
    }

    @keyframes cwWordIceSheen {
      0%,
      68% {
        transform: translateX(-130%);
      }
      100% {
        transform: translateX(130%);
      }
    }

    @keyframes cwWordIceDrip {
      0% {
        opacity: 0;
        transform: translateY(-2px) scaleY(0.6);
      }
      24% {
        opacity: 0.65;
        transform: translateY(3px) scaleY(1.12);
      }
      62% {
        opacity: 0.52;
        transform: translateY(12px) scaleY(0.95);
      }
      100% {
        opacity: 0;
        transform: translateY(18px) scale(0.45);
      }
    }

    .cw-ht-content {
      position: relative;
      z-index: 1;
      color: #f8fafc;
      text-shadow: 0 2px 10px rgba(7, 25, 44, 0.42);
    }

    @media (prefers-reduced-motion: reduce) {
      .cw-ht-ice {
        transition: none;
        animation: none;
        transform: scale(1);
        opacity: 1;
      }
    }
  `
})
export class HighlightedTextComponent implements AfterViewInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);

  readonly from = input<'left' | 'right' | 'top' | 'bottom'>('bottom');
  readonly delay = input<number>(0);
  readonly inView = input<boolean>(false);

  readonly ativo = signal(false);

  private observer: IntersectionObserver | null = null;

  ngAfterViewInit(): void {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || !this.inView() || typeof IntersectionObserver === 'undefined') {
      requestAnimationFrame(() => this.ativo.set(true));
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              this.ngZone.run(() => this.ativo.set(true));
              this.observer?.disconnect();
              this.observer = null;
              break;
            }
          }
        },
        { threshold: 0.65, rootMargin: '0px 0px -120px 0px' }
      );
      this.observer.observe(this.el.nativeElement);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
