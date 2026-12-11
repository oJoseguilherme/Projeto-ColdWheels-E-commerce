import { Directive, ElementRef, NgZone, OnDestroy, OnInit, inject } from '@angular/core';

@Directive({
  selector: '[appFrostSpotlight]',
  standalone: true
})
export class FrostSpotlightDirective implements OnInit, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);

  private readonly onPointerMove = (event: PointerEvent): void => {
    const host = this.el.nativeElement;
    const rect = host.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    host.style.setProperty('--spot-x', `${x.toFixed(1)}px`);
    host.style.setProperty('--spot-y', `${y.toFixed(1)}px`);
    host.style.setProperty('--spot-xp', (event.clientX / Math.max(window.innerWidth, 1)).toFixed(3));
    host.style.setProperty('--spot-opacity', '1');
  };

  private readonly onPointerLeave = (): void => {
    this.el.nativeElement.style.setProperty('--spot-opacity', '0');
  };

  ngOnInit(): void {
    const host = this.el.nativeElement;
    host.style.setProperty('--spot-opacity', '0');

    this.ngZone.runOutsideAngular(() => {
      host.addEventListener('pointermove', this.onPointerMove, { passive: true });
      host.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
      host.addEventListener('pointercancel', this.onPointerLeave, { passive: true });
    });
  }

  ngOnDestroy(): void {
    const host = this.el.nativeElement;
    host.removeEventListener('pointermove', this.onPointerMove);
    host.removeEventListener('pointerleave', this.onPointerLeave);
    host.removeEventListener('pointercancel', this.onPointerLeave);
  }
}
