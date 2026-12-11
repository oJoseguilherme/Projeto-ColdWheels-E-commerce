import { Directive, ElementRef, Input, NgZone, OnDestroy, OnInit, inject } from '@angular/core';

@Directive({
  selector: '[appInteractiveCard]',
  standalone: true
})
export class InteractiveCardDirective implements OnInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);

  @Input() tiltMax = 5;

  private rafId: number | null = null;
  private lastEvent: PointerEvent | null = null;
  private prefersReducedMotion = false;

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') {
      return;
    }
    this.lastEvent = event;
    if (this.rafId !== null) {
      return;
    }
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      if (!this.lastEvent) {
        return;
      }
      const host = this.el.nativeElement;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return;
      }

      const x = this.lastEvent.clientX - rect.left;
      const y = this.lastEvent.clientY - rect.top;
      const px = (x / rect.width) * 2 - 1;  // -1 .. 1
      const py = (y / rect.height) * 2 - 1; // -1 .. 1

      host.style.setProperty('--card-x', `${x.toFixed(1)}px`);
      host.style.setProperty('--card-y', `${y.toFixed(1)}px`);
      host.style.setProperty('--card-active', '1');

      if (!this.prefersReducedMotion && this.tiltMax > 0) {
        const rotateX = (-py * this.tiltMax).toFixed(2);
        const rotateY = (px * this.tiltMax).toFixed(2);
        host.style.setProperty('--tilt-x', `${rotateX}deg`);
        host.style.setProperty('--tilt-y', `${rotateY}deg`);
      }
    });
  };

  private readonly onPointerLeave = (): void => {
    this.lastEvent = null;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const host = this.el.nativeElement;
    host.style.setProperty('--card-active', '0');
    host.style.setProperty('--tilt-x', '0deg');
    host.style.setProperty('--tilt-y', '0deg');
  };

  ngOnInit(): void {
    const host = this.el.nativeElement;
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    host.style.setProperty('--card-active', '0');
    host.style.setProperty('--tilt-x', '0deg');
    host.style.setProperty('--tilt-y', '0deg');

    this.ngZone.runOutsideAngular(() => {
      host.addEventListener('pointermove', this.onPointerMove, { passive: true });
      host.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
      host.addEventListener('pointercancel', this.onPointerLeave, { passive: true });
    });
  }

  ngOnDestroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    const host = this.el.nativeElement;
    host.removeEventListener('pointermove', this.onPointerMove);
    host.removeEventListener('pointerleave', this.onPointerLeave);
    host.removeEventListener('pointercancel', this.onPointerLeave);
  }
}
