import { Component, Input, signal } from '@angular/core';

@Component({
  selector: 'app-tilt-card',
  standalone: true,
  template: `
    <div
      class="cw-tilt-outer"
      [style.perspective.px]="perspective"
      (mousemove)="onMouseMove($event)"
      (mouseenter)="onMouseEnter()"
      (mouseleave)="onMouseLeave()"
    >
      <div
        class="cw-tilt-inner"
        [style.transform]="transformStyle()"
        [class.is-hovering]="hovering()"
      >
        <ng-content />
        @if (spotlight) {
          <div
            class="cw-tilt-spotlight"
            [style.opacity]="hovering() ? 1 : 0"
            [style.background]="spotlightBg()"
            aria-hidden="true"
          ></div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host {
      display: block;
    }
    .cw-tilt-outer {
      display: block;
      width: 100%;
    }
    .cw-tilt-inner {
      position: relative;
      transform-style: preserve-3d;
      transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease;
      border-radius: 18px;
      will-change: transform;
    }
    .cw-tilt-inner.is-hovering {
      transition: transform 0.08s linear;
    }
    .cw-tilt-spotlight {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      transition: opacity 0.25s ease;
      mix-blend-mode: soft-light;
      z-index: 5;
    }
  `]
})
export class TiltCardComponent {
  @Input() tiltLimit = 15;
  @Input() scale = 1.05;
  @Input() perspective = 1200;
  @Input() effect: 'gravitate' | 'evade' = 'evade';
  @Input() spotlight = true;

  readonly hovering = signal(false);
  readonly transformStyle = signal('rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
  readonly spotlightBg = signal(
    'radial-gradient(circle 220px at 50% 50%, rgba(255,255,255,0.45), transparent 80%)'
  );

  onMouseEnter(): void {
    this.hovering.set(true);
  }

  onMouseMove(event: MouseEvent): void {
    const target = event.currentTarget as HTMLElement | null;
    if (!target) return;

    const rect = target.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const px = x / rect.width;
    const py = y / rect.height;

    const dir = this.effect === 'gravitate' ? -1 : 1;
    const rotateY = dir * (px - 0.5) * 2 * this.tiltLimit;
    const rotateX = dir * (0.5 - py) * 2 * this.tiltLimit;

    this.transformStyle.set(
      `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(${this.scale}, ${this.scale}, ${this.scale})`
    );
    this.spotlightBg.set(
      `radial-gradient(circle 240px at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.55), rgba(255,255,255,0.12) 45%, transparent 75%)`
    );
  }

  onMouseLeave(): void {
    this.hovering.set(false);
    this.transformStyle.set('rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
  }
}
