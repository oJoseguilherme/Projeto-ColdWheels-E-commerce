import { Directive, ElementRef, Input, NgZone, OnChanges, OnDestroy, OnInit, SimpleChanges, inject } from '@angular/core';

@Directive({
  selector: '[appScrollReveal]',
  standalone: true
})
export class ScrollRevealDirective implements OnInit, OnChanges, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);

  @Input() revealDelay = 0;
  @Input() revealKey?: string | number;

  private observer: IntersectionObserver | null = null;

  ngOnInit(): void {
    const host = this.el.nativeElement;
    host.classList.add('cw-reveal');
    if (this.revealDelay > 0) {
      host.style.setProperty('--reveal-delay', `${this.revealDelay}ms`);
    }
    this.iniciarObservacao();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['revealKey'] && !changes['revealKey'].firstChange) {
      this.iniciarObservacao();
    }
  }

  private iniciarObservacao(): void {
    const host = this.el.nativeElement;
    this.observer?.disconnect();
    this.observer = null;
    host.classList.remove('cw-revealed');

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      host.classList.add('cw-revealed');
      return;
    }

    this.ngZone.runOutsideAngular(() => {
      this.observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              host.classList.add('cw-revealed');
              this.observer?.disconnect();
              this.observer = null;
              break;
            }
          }
        },
        { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
      );
      this.observer.observe(host);
    });
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
