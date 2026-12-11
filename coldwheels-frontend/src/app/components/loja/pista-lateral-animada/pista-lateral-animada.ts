import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../../services/i18n.service';

interface RaceCarConfig {
  id: string;
  title: string;
  lane: 'left' | 'center' | 'right';
  gridRow: 0 | 1; // 0: 1ª fila (frente), 1: 2ª fila (atrás)
  durationMs: number;
  bodyColor: string;
  stripeColor: string;
  cabinColor: string;
  trailColor: string;
}

interface RaceDimensions {
  width: number;
  height: number;
  startY: number;
  crossY: number;
  endY: number;
  leftX: number;
  rightX: number;
  centerPath: string;
  leftLanePath: string;
  rightLanePath: string;
}

@Component({
  selector: 'app-pista-lateral-animada',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './pista-lateral-animada.html',
  styleUrl: './pista-lateral-animada.css'
})
export class PistaLateralAnimadaComponent implements AfterViewInit, OnDestroy {
  private readonly ngZone = inject(NgZone);
  private readonly hostRef = inject(ElementRef<HTMLElement>);
  readonly i18n = inject(I18nService);

  @ViewChild('pathLeftLane') pathLeftLane?: ElementRef<SVGPathElement>;
  @ViewChild('pathCenterLane') pathCenterLane?: ElementRef<SVGPathElement>;
  @ViewChild('pathRightLane') pathRightLane?: ElementRef<SVGPathElement>;

  @ViewChildren('raceCarEl') raceCarEls?: QueryList<ElementRef<HTMLDivElement>>;
  @ViewChild('confettiBurst') confettiBurst?: ElementRef<HTMLDivElement>;
  @ViewChild('f1Light1') f1Light1?: ElementRef<SVGCircleElement>;
  @ViewChild('f1Light2') f1Light2?: ElementRef<SVGCircleElement>;
  @ViewChild('f1Light3') f1Light3?: ElementRef<SVGCircleElement>;

  readonly carros: readonly RaceCarConfig[] = [
    // 1ª fila (3 carros alinhados na frente)
    {
      id: 'ice-1',
      title: 'ColdWheels Ice #1',
      lane: 'left',
      gridRow: 0,
      durationMs: 34000,
      bodyColor: '#0284C7',
      stripeColor: '#E0F2FE',
      cabinColor: '#0D1624',
      trailColor: '#38BDF8'
    },
    {
      id: 'red-2',
      title: 'ColdWheels Red #2',
      lane: 'center',
      gridRow: 0,
      durationMs: 36800,
      bodyColor: '#E11D48',
      stripeColor: '#FFE4E6',
      cabinColor: '#0F172A',
      trailColor: '#FB7185'
    },
    {
      id: 'navy-3',
      title: 'ColdWheels Navy #3',
      lane: 'right',
      gridRow: 0,
      durationMs: 39200,
      bodyColor: '#0F172A',
      stripeColor: '#8CDAFF',
      cabinColor: '#38BDF8',
      trailColor: '#8CDAFF'
    },
    // 2ª fila (3 carros parados logo atrás)
    {
      id: 'gold-4',
      title: 'ColdWheels Gold #4',
      lane: 'left',
      gridRow: 1,
      durationMs: 35600,
      bodyColor: '#F59E0B',
      stripeColor: '#FEF3C7',
      cabinColor: '#1E293B',
      trailColor: '#FCD34D'
    },
    {
      id: 'emerald-5',
      title: 'ColdWheels Emerald #5',
      lane: 'center',
      gridRow: 1,
      durationMs: 38000,
      bodyColor: '#10B981',
      stripeColor: '#D1FAE5',
      cabinColor: '#0F172A',
      trailColor: '#34D399'
    },
    {
      id: 'violet-6',
      title: 'ColdWheels Violet #6',
      lane: 'right',
      gridRow: 1,
      durationMs: 40400,
      bodyColor: '#7C3AED',
      stripeColor: '#EDE9FE',
      cabinColor: '#1E1B4B',
      trailColor: '#A78BFA'
    }
  ];

  readonly dims = signal<RaceDimensions>({
    width: 1440,
    height: 2200,
    startY: 142,
    crossY: 820,
    endY: 2080,
    leftX: 28,
    rightX: 1412,
    centerPath: '',
    leftLanePath: '',
    rightLanePath: ''
  });

  readonly confetes = [
    { dx: '-28px', dy: '-34px', rot: '-45deg', color: '#38BDF8', delay: '0s' },
    { dx: '-18px', dy: '-44px', rot: '30deg', color: '#FACC15', delay: '0.04s' },
    { dx: '-6px', dy: '-48px', rot: '-20deg', color: '#0284C7', delay: '0.02s' },
    { dx: '8px', dy: '-46px', rot: '55deg', color: '#FB7185', delay: '0.06s' },
    { dx: '20px', dy: '-38px', rot: '-65deg', color: '#38BDF8', delay: '0.03s' },
    { dx: '30px', dy: '-28px', rot: '40deg', color: '#FACC15', delay: '0.08s' },
    { dx: '-24px', dy: '-18px', rot: '75deg', color: '#34D399', delay: '0.05s' },
    { dx: '22px', dy: '-16px', rot: '-35deg', color: '#8CDAFF', delay: '0.07s' },
    { dx: '-12px', dy: '-30px', rot: '110deg', color: '#F59E0B', delay: '0.09s' },
    { dx: '12px', dy: '-32px', rot: '-90deg', color: '#E11D48', delay: '0.04s' }
  ];

  private rafId?: number;
  private resizeObserver?: ResizeObserver;
  private onWindowResize = () => this.recalcularPista();
  private cycleStartTime = 0;
  private lastCycleIndex = -1;
  private confettiTriggered = false;
  private lastLightPhase = -1;

  // Semáforo estilo F1 (3 luzes vermelhas em sequência -> verde!) + corrida com 6 carrinhos em 2 filas de 3
  private readonly LIGHTS_GO_MS = 2700;
  private readonly GRID_ROW_GAP_PX = 42;
  private readonly WINNER_RACE_MS = 34000;
  private readonly LAST_CAR_END_MS = 40400;
  private readonly FINISH_HOLD_MS = 3000;
  private readonly TOTAL_CYCLE_MS = this.LIGHTS_GO_MS + this.LAST_CAR_END_MS + this.FINISH_HOLD_MS;

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;

    this.recalcularPista();
    setTimeout(() => this.recalcularPista(), 300);
    setTimeout(() => this.recalcularPista(), 1200);

    window.addEventListener('resize', this.onWindowResize, { passive: true });

    const pageEl = this.hostRef.nativeElement.closest('.cw-store-page') as HTMLElement | null;
    if (pageEl && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.recalcularPista());
      this.resizeObserver.observe(pageEl);
    }

    this.ngZone.runOutsideAngular(() => {
      this.cycleStartTime = performance.now();
      const tick = (now: number) => {
        this.atualizarCarros(now);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  ngOnDestroy(): void {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.onWindowResize);
    }
  }

  private recalcularPista(): void {
    const pageEl = this.hostRef.nativeElement.closest('.cw-store-page') as HTMLElement | null;
    if (!pageEl) return;

    const width = Math.max(pageEl.clientWidth, 1280);
    const height = Math.max(pageEl.scrollHeight, 1600);

    const headerEl = pageEl.querySelector('.cw-store-header') as HTMLElement | null;
    const destaquesEl = pageEl.querySelector('#destaques') as HTMLElement | null;
    const footerEl = pageEl.querySelector('.cw-store-footer') as HTMLElement | null;

    const pageRect = pageEl.getBoundingClientRect();
    let crossY = 820;
    if (destaquesEl) {
      const destRect = destaquesEl.getBoundingClientRect();
      crossY = Math.round(destRect.bottom - pageRect.top + 28);
    }

    let endY = height - 120;
    if (footerEl) {
      const footerRect = footerEl.getBoundingClientRect();
      endY = Math.round(footerRect.top - pageRect.top - 26);
    }

    const headerHeight = headerEl ? headerEl.offsetHeight : 172;
    const startY = Math.round(headerHeight + 46);
    const leftX = 28;
    const rightX = width - 28;
    const radius = 32;

    const buildPath = (offset: number): string => {
      const lx = leftX + offset;
      const rx = rightX + offset;
      const cy = crossY - offset;
      const r = Math.max(14, radius - offset * 0.5);

      return [
        `M ${lx} ${startY}`,
        `L ${lx} ${cy - r}`,
        `Q ${lx} ${cy} ${lx + r} ${cy}`,
        `L ${rx - r} ${cy}`,
        `Q ${rx} ${cy} ${rx} ${cy + r}`,
        `L ${rx} ${endY}`
      ].join(' ');
    };

    this.dims.set({
      width,
      height,
      startY,
      crossY,
      endY,
      leftX,
      rightX,
      leftLanePath: buildPath(-11),
      centerPath: buildPath(0),
      rightLanePath: buildPath(11)
    });
  }

  private atualizarCarros(now: number): void {
    const pLeft = this.pathLeftLane?.nativeElement;
    const pCenter = this.pathCenterLane?.nativeElement;
    const pRight = this.pathRightLane?.nativeElement;

    if (!pLeft || !pCenter || !pRight) return;

    const totalElapsed = now - this.cycleStartTime;
    const cycleIndex = Math.floor(totalElapsed / this.TOTAL_CYCLE_MS);
    const elapsed = totalElapsed % this.TOTAL_CYCLE_MS;

    // Reinicia estado dos confetes a cada nova corrida
    if (cycleIndex !== this.lastCycleIndex) {
      this.lastCycleIndex = cycleIndex;
      this.confettiTriggered = false;
      this.confettiBurst?.nativeElement.classList.remove('active');
    }

    // Atualiza o semáforo F1: 0 (apagado) -> 1 (🔴) -> 2 (🔴🔴) -> 3 (🔴🔴🔴) -> 4 (🟢🟢🟢) -> 5 (verde suave)
    let lightPhase = 0;
    if (elapsed < 450) lightPhase = 0;
    else if (elapsed < 1150) lightPhase = 1;
    else if (elapsed < 1850) lightPhase = 2;
    else if (elapsed < this.LIGHTS_GO_MS) lightPhase = 3;
    else if (elapsed < this.LIGHTS_GO_MS + 3500) lightPhase = 4;
    else lightPhase = 0;

    if (lightPhase !== this.lastLightPhase) {
      this.lastLightPhase = lightPhase;
      this.aplicarEstadoSemaforo(lightPhase);
    }

    // Todos os 6 carros ficam visíveis e parados em 2 filas de 3 na largada até o sinal verde
    const raceElapsed = Math.max(0, elapsed - this.LIGHTS_GO_MS);
    const carEls = this.raceCarEls?.toArray() ?? [];
    const lanePaths = {
      left: pLeft,
      center: pCenter,
      right: pRight
    };

    for (let i = 0; i < this.carros.length; i++) {
      const car = this.carros[i];
      const el = carEls[i]?.nativeElement;
      if (!el) continue;

      el.style.opacity = '1';
      const startOffsetPx = car.gridRow === 0 ? this.GRID_ROW_GAP_PX : 0;
      const prog = this.easeRace(raceElapsed / car.durationMs);
      this.posicionarCarro(el, lanePaths[car.lane], prog, startOffsetPx);
    }

    // Dispara confetes sutis quando o vencedor (Ice #1) cruza a linha de chegada
    if (!this.confettiTriggered && raceElapsed >= this.WINNER_RACE_MS) {
      this.confettiTriggered = true;
      const el = this.confettiBurst?.nativeElement;
      if (el) {
        el.classList.remove('active');
        void el.offsetWidth;
        el.classList.add('active');
      }
    }
  }

  private aplicarEstadoSemaforo(phase: number): void {
    const lights = [
      this.f1Light1?.nativeElement,
      this.f1Light2?.nativeElement,
      this.f1Light3?.nativeElement
    ];

    lights.forEach((light, idx) => {
      if (!light) return;
      light.classList.remove('light-red', 'light-green');
      if (phase === 4) {
        light.classList.add('light-green');
      } else if (phase >= idx + 1 && phase <= 3) {
        light.classList.add('light-red');
      }
    });
  }

  private easeRace(x: number): number {
    const clamped = Math.max(0, Math.min(1, x));
    if (clamped < 0.06) {
      return (clamped / 0.06) * (clamped / 0.06) * 0.06;
    }
    return clamped;
  }

  private posicionarCarro(
    el: HTMLDivElement | undefined,
    path: SVGPathElement,
    progress: number,
    startOffsetPx = 0
  ): void {
    if (!el) return;
    const totalLen = path.getTotalLength();
    if (!totalLen) return;

    const travelLen = Math.max(1, totalLen - startOffsetPx);
    const dist = startOffsetPx + progress * travelLen;
    const pt = path.getPointAtLength(Math.min(totalLen, dist));
    const ahead = path.getPointAtLength(Math.min(totalLen, dist + 2));
    const behind = path.getPointAtLength(Math.max(0, dist - 2));

    const angleRad = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const angleDeg = (angleRad * 180) / Math.PI;

    el.style.transform = `translate3d(${pt.x - 16}px, ${pt.y - 8}px, 0) rotate(${angleDeg}deg)`;
  }
}
