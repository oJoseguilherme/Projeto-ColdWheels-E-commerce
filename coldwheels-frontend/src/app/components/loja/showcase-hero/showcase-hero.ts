import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal
} from '@angular/core';
import { CommonModule } from '@angular/common';

export interface ShowcaseSpec {
  icon: 'scale' | 'speed' | 'bolt' | 'brand' | 'tag' | 'shipping';
  label: string;
  value: string;
}

export interface ShowcaseItem {
  id: number;
  nome: string;
  imagemUrl: string;
  corHex: string;
  precoFormatado: string;
  specs: ShowcaseSpec[];
  raw?: unknown;
}

interface ComposedTexture {
  canvas: HTMLCanvasElement;
  loaded: boolean;
}

// 12 stops de gradiente vertical inspirados no HalvenMotos
const GRADIENT_ROWS = [0, 70, 120, 200, 248, 300, 380, 450, 530, 610, 700, 810];
const GRADIENT_AMOUNTS = [-0.34, -0.26, -0.2, -0.08, 0, 0.08, 0.21, 0.36, 0.53, 0.66, 0.755, 0.82];
const SIDE_SCALE = 740 / 1240; // 0.596774
const MOVE_DURATION_MS = 1400;
const AUTOPLAY_WAIT_MS = 2400;

@Component({
  selector: 'app-showcase-hero',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './showcase-hero.html',
  styleUrl: './showcase-hero.css'
})
export class ShowcaseHeroComponent implements AfterViewInit, OnChanges, OnDestroy {
  private readonly ngZone = inject(NgZone);

  @Input() items: ShowcaseItem[] = [];
  @Input() heroWord = 'RACE OUT';
  @Input() panelTitle = 'Detalhes da Miniatura';
  @Input() ctaLabel = 'Adicionar ao carrinho';
  @Input() prevLabel = 'Anterior';
  @Input() nextLabel = 'Próximo';

  @Output() comprar = new EventEmitter<ShowcaseItem>();

  @ViewChild('heroEl') heroEl?: ElementRef<HTMLElement>;
  @ViewChild('stageCanvas') stageCanvas?: ElementRef<HTMLCanvasElement>;

  readonly activeIndex = signal(0);
  readonly dragging = signal(false);
  readonly ready = signal(false);

  private textures: ComposedTexture[] = [];
  private resizeObserver?: ResizeObserver;
  private rafId?: number;
  private autoplayTimer?: ReturnType<typeof setTimeout>;
  private prefersReducedMotion = false;

  // Estado contínuo de progresso `pos` (idêntico à arquitetura HalvenMotos)
  private pos = 0;
  private moving = false;
  private moveFrom = 0;
  private moveTo = 0;
  private moveStart = 0;
  private queuedStep = 0;

  // Estado de drag/swipe 1:1
  private activePointerId: number | null = null;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartPos = 0;
  private dragActive = false;
  private interruptedTarget: number | null = null;
  private trail: { t: number; x: number }[] = [];

  // Geometria recalculada no resize
  private geom = {
    W: 1440,
    H: 760,
    wordTop: 95,
    wordCap: 180,
    itemWidth: 620,
    itemCenterX: 720,
    itemCenterY: 365,
    groundY: 530,
    step: 720,
    arrowY: 375
  };

  private readonly onVisibilityChange = () => {
    if (document.hidden) {
      this.clearAutoplay();
    } else {
      this.scheduleAutoplay();
    }
  };

  get currentItem(): ShowcaseItem | null {
    if (!this.items.length) return null;
    const idx = ((this.activeIndex() % this.items.length) + this.items.length) % this.items.length;
    return this.items[idx] ?? null;
  }

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;

    this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    const hero = this.heroEl?.nativeElement;
    if (hero && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.computeGeometry();
        this.renderFrame();
      });
      this.resizeObserver.observe(hero);
    }

    this.computeGeometry();
    this.loadTextures();
    this.renderFrame();
    this.scheduleAutoplay(1600);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['items'] && !changes['items'].firstChange) {
      this.pos = 0;
      this.activeIndex.set(0);
      this.moving = false;
      this.queuedStep = 0;
      this.clearAutoplay();
      this.loadTextures();
      this.renderFrame();
      this.scheduleAutoplay(1600);
    }
  }

  ngOnDestroy(): void {
    this.clearAutoplay();
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  stepSlide(dir: -1 | 1): void {
    if (!this.items.length || this.dragActive) return;

    if (this.prefersReducedMotion) {
      this.pos = Math.round(this.pos) + dir;
      this.syncActiveIndex();
      this.renderFrame();
      return;
    }

    if (this.moving) {
      this.queuedStep = dir;
      return;
    }

    const from = Math.round(this.pos);
    this.startMove(from, from + dir);
  }

  onCtaClick(): void {
    const item = this.currentItem;
    if (item) {
      this.comprar.emit(item);
    }
  }

  onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this.activePointerId !== null || !this.items.length) return;

    this.activePointerId = event.pointerId;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);

    if (this.moving) {
      this.interruptedTarget = this.moveTo;
      this.moving = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = undefined;
      }
    } else {
      this.interruptedTarget = null;
    }

    this.queuedStep = 0;
    this.clearAutoplay();
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.dragStartPos = this.pos;
    this.dragActive = false;
    this.trail = [{ t: performance.now(), x: event.clientX }];
  }

  onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== this.activePointerId) return;

    const dx = event.clientX - this.dragStartX;
    const dy = event.clientY - this.dragStartY;

    if (!this.dragActive) {
      if (Math.abs(dx) < 5) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        this.activePointerId = null;
        return;
      }
      this.dragActive = true;
      this.dragging.set(true);
    }

    const now = performance.now();
    this.trail.push({ t: now, x: event.clientX });
    while (this.trail.length > 2 && now - this.trail[0].t > 90) {
      this.trail.shift();
    }

    this.pos = this.dragStartPos - dx / Math.max(200, this.geom.step);
    this.syncActiveIndex();
    this.renderFrame();
  }

  onPointerUp(event: PointerEvent, cancelled = false): void {
    if (event.pointerId !== this.activePointerId) return;
    this.activePointerId = null;

    if (!this.dragActive) {
      if (this.interruptedTarget !== null) {
        this.startMove(this.pos, this.interruptedTarget);
      } else {
        this.scheduleAutoplay();
      }
      return;
    }

    this.dragActive = false;
    this.dragging.set(false);

    const now = performance.now();
    let speed = 0;
    if (this.trail.length >= 2) {
      const last = this.trail[this.trail.length - 1];
      const first = this.trail[0];
      const dt = last.t - first.t;
      if (now - last.t < 90 && dt > 0) {
        speed = (last.x - first.x) / dt; // px/ms
      }
    }

    let target = Math.round(this.pos);
    if (!cancelled && Math.abs(speed) > 0.45) {
      target = speed < 0 ? Math.ceil(this.pos) : Math.floor(this.pos);
    }

    if (this.prefersReducedMotion) {
      this.pos = target;
      this.syncActiveIndex();
      this.renderFrame();
      return;
    }

    const remaining = Math.min(1, Math.abs(target - this.pos));
    if (remaining < 0.001) {
      this.pos = target;
      this.syncActiveIndex();
      this.renderFrame();
      this.scheduleAutoplay();
      return;
    }

    const dir = Math.sign(target - this.pos);
    const alreadyDone = 1 - remaining;
    const tElapsed = this.inverseEase(alreadyDone) * MOVE_DURATION_MS;
    this.startMove(target - dir, target, performance.now() - tElapsed);
  }

  private startMove(from: number, to: number, startTime = performance.now()): void {
    this.clearAutoplay();
    this.moveFrom = from;
    this.moveTo = to;
    this.moveStart = startTime;
    this.moving = true;

    this.ngZone.runOutsideAngular(() => {
      const tick = (now: number) => {
        if (!this.moving) return;
        const x = Math.max(0, Math.min(1, (now - this.moveStart) / MOVE_DURATION_MS));
        this.pos = this.moveFrom + (this.moveTo - this.moveFrom) * this.evalEase(x);
        this.syncActiveIndex();
        this.renderFrame();

        if (x >= 1) {
          this.pos = this.moveTo;
          this.moving = false;
          this.rafId = undefined;
          this.syncActiveIndex();
          this.renderFrame();

          if (this.queuedStep !== 0) {
            const nextDir = this.queuedStep as -1 | 1;
            this.queuedStep = 0;
            this.startMove(this.pos, this.pos + nextDir);
          } else {
            this.scheduleAutoplay();
          }
          return;
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    });
  }

  private scheduleAutoplay(waitMs = AUTOPLAY_WAIT_MS): void {
    this.clearAutoplay();
    if (this.prefersReducedMotion || this.items.length <= 1 || document.hidden) return;
    this.autoplayTimer = setTimeout(() => {
      if (!this.moving && !this.dragActive && !document.hidden) {
        const from = Math.round(this.pos);
        this.startMove(from, from + 1);
      }
    }, waitMs);
  }

  private clearAutoplay(): void {
    if (this.autoplayTimer) {
      clearTimeout(this.autoplayTimer);
      this.autoplayTimer = undefined;
    }
  }

  private syncActiveIndex(): void {
    const n = this.items.length;
    if (!n) return;
    const nearest = ((Math.round(this.pos) % n) + n) % n;
    if (nearest !== this.activeIndex()) {
      this.ngZone.run(() => this.activeIndex.set(nearest));
    }
  }

  // Curva cubic-bezier(0.51, 0, 0, 0.98) por bisseção (24 iterações) — exata do HalvenMotos
  private sampleBezierX(t: number): number {
    const inv = 1 - t;
    return 3 * inv * inv * t * 0.51 + t * t * t;
  }

  private sampleBezierY(t: number): number {
    const inv = 1 - t;
    return 3 * inv * t * t * 0.98 + t * t * t;
  }

  private evalEase(x: number): number {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) * 0.5;
      if (this.sampleBezierX(mid) < x) lo = mid;
      else hi = mid;
    }
    return this.sampleBezierY((lo + hi) * 0.5);
  }

  private inverseEase(y: number): number {
    if (y <= 0) return 0;
    if (y >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) * 0.5;
      if (this.sampleBezierY(mid) < y) lo = mid;
      else hi = mid;
    }
    return this.sampleBezierX((lo + hi) * 0.5);
  }

  private computeGeometry(): void {
    const hero = this.heroEl?.nativeElement;
    const canvas = this.stageCanvas?.nativeElement;
    if (!hero || !canvas) return;

    const W = hero.clientWidth || 1440;
    const H = hero.clientHeight || 720;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    const isNarrow = W < 768;
    const itemWidth = isNarrow ? Math.min(W * 0.88, 460) : Math.min(W * 0.48, 660);
    const wordTop = isNarrow ? H * 0.1 : H * 0.12;
    const wordCap = isNarrow ? Math.min(W * 0.18, 92) : Math.min(W * 0.135, 195);
    const groundY = isNarrow ? H * 0.58 : H * 0.72;
    const itemCenterY = groundY - itemWidth * 0.25;
    const step = isNarrow ? W * 0.84 : Math.max(itemWidth * 1.05, W * 0.54);

    this.geom = {
      W,
      H,
      wordTop,
      wordCap,
      itemWidth,
      itemCenterX: W / 2,
      itemCenterY,
      groundY,
      step,
      arrowY: itemCenterY + itemWidth * 0.04
    };

    hero.style.setProperty('--word-top', `${Math.round(wordTop)}px`);
    hero.style.setProperty('--arrow-y', `${Math.round(this.geom.arrowY)}px`);
    hero.style.setProperty('--arrow-offset', `${Math.round(isNarrow ? W * 0.42 : Math.min(W * 0.34, 485))}px`);
  }

  private loadTextures(): void {
    this.textures = this.items.map(() => ({
      canvas: document.createElement('canvas'),
      loaded: false
    }));

    const tryLoadImage = (url: string, withCors: boolean, idx: number) => {
      const img = new Image();
      const isLocalPng = url.startsWith('/assets/showcase/') && url.includes('.png');
      if (withCors && !isLocalPng) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        this.textures[idx] = {
          canvas: this.composeProduct3DTexture(img, isLocalPng ? false : withCors, isLocalPng),
          loaded: true
        };
        this.ngZone.run(() => this.ready.set(true));
        this.renderFrame();
      };
      img.onerror = () => {
        if (withCors && !isLocalPng) {
          tryLoadImage(url, false, idx);
        } else {
          this.renderFrame();
        }
      };
      if (isLocalPng) {
        img.src = url;
      } else {
        const sep = url.includes('?') ? '&' : '?';
        img.src = withCors ? `${url}${sep}cw3d=1` : url;
      }
    };

    this.items.forEach((item, idx) => {
      tryLoadImage(item.imagemUrl, true, idx);
    });
  }

  /**
   * Remove automaticamente o fundo de estúdio via BFS a partir das 4 bordas (quando CORS permite)
   * ou aplica máscara orgânica suave (fallback sem CORS), e compõe o produto sobre 4 sombras elípticas 3D.
   */
  private composeProduct3DTexture(
    img: HTMLImageElement,
    allowPixelRead: boolean,
    alreadyTransparent = false
  ): HTMLCanvasElement {
    const outW = 1400;
    const outH = 740;
    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d');
    if (!ctx) return out;

    let cropX = 0;
    let cropY = 0;
    let cropW = img.naturalWidth || 640;
    let cropH = img.naturalHeight || 480;
    let sourceCanvas: CanvasImageSource = img;
    let fundoRecortado = alreadyTransparent;

    if (allowPixelRead) {
      const work = document.createElement('canvas');
      const maxDim = 640;
      const ratio = Math.min(1, maxDim / Math.max(cropW, cropH));
      const sw = Math.max(1, Math.round(cropW * ratio));
      const sh = Math.max(1, Math.round(cropH * ratio));
      work.width = sw;
      work.height = sh;
      const wctx = work.getContext('2d', { willReadFrequently: true });

      if (wctx) {
        wctx.drawImage(img, 0, 0, sw, sh);
        try {
          const imgData = wctx.getImageData(0, 0, sw, sh);
          const data = imgData.data;

          const samples: [number, number, number][] = [];
          const sampleCoords = [
            [2, 2],
            [sw - 3, 2],
            [2, sh - 3],
            [sw - 3, sh - 3],
            [Math.floor(sw / 2), 2],
            [2, Math.floor(sh / 2)],
            [sw - 3, Math.floor(sh / 2)]
          ];
          for (const [sx, sy] of sampleCoords) {
            const p = (sy * sw + sx) * 4;
            samples.push([data[p], data[p + 1], data[p + 2]]);
          }

          const visited = new Uint8Array(sw * sh);
          const bgMask = new Uint8Array(sw * sh);
          const queue = new Int32Array(sw * sh);
          let head = 0;
          let tail = 0;

          const isNearBg = (r: number, g: number, b: number, tol: number): boolean => {
            for (const [sr, sg, sb] of samples) {
              const dr = r - sr;
              const dg = g - sg;
              const db = b - sb;
              if (dr * dr + dg * dg + db * db <= tol * tol) return true;
            }
            return false;
          };

          const enqueue = (idx: number) => {
            if (visited[idx]) return;
            const p = idx * 4;
            if (data[p + 3] < 20 || isNearBg(data[p], data[p + 1], data[p + 2], 44)) {
              visited[idx] = 1;
              bgMask[idx] = 1;
              queue[tail++] = idx;
            }
          };

          for (let x = 0; x < sw; x++) {
            enqueue(x);
            enqueue((sh - 1) * sw + x);
          }
          for (let y = 0; y < sh; y++) {
            enqueue(y * sw);
            enqueue(y * sw + (sw - 1));
          }

          while (head < tail) {
            const cur = queue[head++];
            const cx = cur % sw;
            const cy = (cur - cx) / sw;
            const pCur = cur * 4;
            const cr = data[pCur];
            const cg = data[pCur + 1];
            const cb = data[pCur + 2];

            const neighbors = [
              cx > 0 ? cur - 1 : -1,
              cx < sw - 1 ? cur + 1 : -1,
              cy > 0 ? cur - sw : -1,
              cy < sh - 1 ? cur + sw : -1
            ];

            for (const nb of neighbors) {
              if (nb < 0 || visited[nb]) continue;
              const p = nb * 4;
              const nr = data[p];
              const ng = data[p + 1];
              const nbC = data[p + 2];
              const diffLocal =
                (nr - cr) * (nr - cr) + (ng - cg) * (ng - cg) + (nbC - cb) * (nbC - cb);
              if (
                data[p + 3] < 20 ||
                isNearBg(nr, ng, nbC, 42) ||
                (diffLocal <= 340 && isNearBg(nr, ng, nbC, 68))
              ) {
                visited[nb] = 1;
                bgMask[nb] = 1;
                queue[tail++] = nb;
              }
            }
          }

          let minX = sw;
          let minY = sh;
          let maxX = 0;
          let maxY = 0;

          for (let y = 0; y < sh; y++) {
            for (let x = 0; x < sw; x++) {
              const idx = y * sw + x;
              const p = idx * 4;
              if (bgMask[idx]) {
                data[p + 3] = 0;
              } else {
                const touchesBg =
                  (x > 0 && bgMask[idx - 1]) ||
                  (x < sw - 1 && bgMask[idx + 1]) ||
                  (y > 0 && bgMask[idx - sw]) ||
                  (y < sh - 1 && bgMask[idx + sw]);
                if (touchesBg) {
                  data[p + 3] = Math.round(data[p + 3] * 0.55);
                }
                if (data[p + 3] > 24) {
                  if (x < minX) minX = x;
                  if (x > maxX) maxX = x;
                  if (y < minY) minY = y;
                  if (y > maxY) maxY = y;
                }
              }
            }
          }

          wctx.putImageData(imgData, 0, 0);
          if (maxX > minX + 20 && maxY > minY + 20) {
            cropX = Math.max(0, minX - 2);
            cropY = Math.max(0, minY - 2);
            cropW = Math.min(sw - cropX, maxX - minX + 4);
            cropH = Math.min(sh - cropY, maxY - minY + 4);
            sourceCanvas = work;
            fundoRecortado = true;
          }
        } catch {
          fundoRecortado = false;
        }
      }
    }

    // 2. Desenha as 4 sombras elípticas realistas de solo (Broad, Core, Rear, Front) — estilo HalvenMotos
    const groundY = 665;
    const drawShadow = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      grad.addColorStop(0, `rgba(8, 12, 22, ${alpha})`);
      grad.addColorStop(0.45, `rgba(8, 12, 22, ${alpha * 0.55})`);
      grad.addColorStop(1, 'rgba(8, 12, 22, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // 3. Calcula o tamanho final do produto antes das sombras para alinhá-las exatamente à largura dos pneus/base
    const maxDrawW = outW * 0.88;
    const maxDrawH = groundY - 48;
    const scale = Math.min(maxDrawW / cropW, maxDrawH / cropH);
    const dw = cropW * scale;
    const dh = cropH * scale;
    const dx = (outW - dw) / 2;
    const dy = groundY - dh + 6;

    drawShadow(outW * 0.5, groundY - 2, dw * 0.54, 34, 0.32);
    drawShadow(outW * 0.5, groundY, dw * 0.42, 20, 0.28);
    drawShadow(dx + dw * 0.18, groundY + 1, Math.min(200, dw * 0.18), 16, 0.72);
    drawShadow(dx + dw * 0.82, groundY + 1, Math.min(200, dw * 0.18), 16, 0.72);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (fundoRecortado) {
      ctx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, dx, dy, dw, dh);
    } else {
      // Fallback elegante com moldura arredondada suave quando CORS impede leitura de pixels
      ctx.save();
      const r = 34;
      ctx.beginPath();
      ctx.roundRect(dx, dy, dw, dh, r);
      ctx.clip();
      ctx.drawImage(sourceCanvas, cropX, cropY, cropW, cropH, dx, dy, dw, dh);
      ctx.restore();
    }

    return out;
  }

  private renderFrame(): void {
    const hero = this.heroEl?.nativeElement;
    const canvas = this.stageCanvas?.nativeElement;
    if (!hero || !canvas || !this.items.length) return;

    this.updateDynamicBackground(hero);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.geom.W, this.geom.H);

    const n = this.items.length;
    const centerIdx = Math.round(this.pos);
    const reach = Math.ceil((this.geom.W / 2 + 0.45 * this.geom.itemWidth) / this.geom.step) + 1;

    const drawList: { i: number; o: number; absO: number }[] = [];
    for (let i = centerIdx - reach; i <= centerIdx + reach; i++) {
      const o = i - this.pos;
      drawList.push({ i, o, absO: Math.abs(o) });
    }
    // Desenha os mais distantes primeiro para o produto central ficar sempre por cima
    drawList.sort((a, b) => b.absO - a.absO);

    for (const entry of drawList) {
      const slideIdx = ((entry.i % n) + n) % n;
      const tex = this.textures[slideIdx];
      if (!tex || !tex.loaded) continue;

      const t = Math.min(1, entry.absO);
      const s = 1 + (SIDE_SCALE - 1) * t;
      const cx = this.geom.itemCenterX + entry.o * this.geom.step;
      const drawW = this.geom.itemWidth * 1.26 * s;
      const drawH = drawW * (740 / 1400);
      // Escala em torno da linha central compartilhada: encolher faz subir, crescer faz pousar no chão
      const left = cx - drawW / 2;
      const top = this.geom.itemCenterY - drawH * 0.48;

      if (left + drawW < -40 || left > this.geom.W + 40) continue;

      const blurPx = 4.5 * (this.geom.itemWidth / 660) * t;
      ctx.save();
      if (blurPx > 0.12) {
        ctx.filter = `blur(${blurPx.toFixed(2)}px)`;
      }
      ctx.drawImage(tex.canvas, left, top, drawW, drawH);
      ctx.restore();
    }
  }

  private updateDynamicBackground(hero: HTMLElement): void {
    const n = this.items.length;
    const i0 = ((Math.floor(this.pos) % n) + n) % n;
    const i1 = (i0 + 1) % n;
    const frac = this.pos - Math.floor(this.pos);

    const c0 = this.parseHex(this.items[i0].corHex);
    const c1 = this.parseHex(this.items[i1].corHex);
    const cur: [number, number, number] = [
      Math.round(c0[0] + (c1[0] - c0[0]) * frac),
      Math.round(c0[1] + (c1[1] - c0[1]) * frac),
      Math.round(c0[2] + (c1[2] - c0[2]) * frac)
    ];

    const mapRow = (row: number): number => {
      if (row <= 159) return (row / 159) * this.geom.wordTop;
      if (row <= 628) {
        return this.geom.wordTop + ((row - 159) / (628 - 159)) * (this.geom.groundY - this.geom.wordTop);
      }
      return this.geom.groundY + ((row - 628) / (810 - 628)) * (this.geom.H - this.geom.groundY);
    };

    const stops = GRADIENT_ROWS.map((row, idx) => {
      const amt = GRADIENT_AMOUNTS[idx];
      const rgb = cur.map((ch) =>
        amt < 0 ? Math.round(ch * (1 + amt)) : Math.round(ch + (255 - ch) * amt)
      );
      const px = Math.max(0, Math.min(this.geom.H, Math.round(mapRow(row))));
      return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]}) ${px}px`;
    });

    hero.style.background = `linear-gradient(180deg, ${stops.join(', ')})`;
  }

  private parseHex(hex: string): [number, number, number] {
    const clean = hex.replace('#', '');
    const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
}
