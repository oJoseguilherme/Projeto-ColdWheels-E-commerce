import { Component, computed, input } from '@angular/core';

interface BlurWord {
  key: string;
  chars: { key: string; value: string; index: number }[];
}

@Component({
  selector: 'app-blur-reveal',
  standalone: true,
  template: `
    <span class="cw-br-sr">{{ text() }}</span>
    <span class="cw-br-visual" aria-hidden="true">
      @for (word of palavras(); track word.key; let last = $last) {
        <span class="cw-br-word">
          @for (ch of word.chars; track ch.key) {
            <span
              class="cw-br-char"
              [style.animation-delay.s]="calcularDelay(ch.index)"
              [style.animation-duration.s]="duracaoSegmento()"
            >{{ ch.value }}</span>
          }
        </span>@if (!last) {<span class="cw-br-space">&nbsp;</span>}
      }
    </span>
  `,
  styles: `
    :host {
      display: inline;
      font: inherit;
      font-weight: inherit;
      letter-spacing: inherit;
      line-height: inherit;
      color: inherit;
    }

    .cw-br-sr {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }

    .cw-br-visual {
      font: inherit;
      font-weight: inherit;
      letter-spacing: inherit;
      line-height: inherit;
      color: inherit;
    }

    .cw-br-word {
      display: inline-block;
      white-space: nowrap;
      font: inherit;
      font-weight: inherit;
    }

    .cw-br-space {
      display: inline-block;
      width: 0.28em;
    }

    .cw-br-char {
      display: inline-block;
      font: inherit;
      font-weight: inherit;
      letter-spacing: inherit;
    }

    @media (prefers-reduced-motion: no-preference) {
      .cw-br-char {
        animation-name: cwBlurRevealChar;
        animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
        animation-fill-mode: both;
        will-change: filter, opacity, transform;
      }
    }

    @keyframes cwBlurRevealChar {
      from {
        opacity: 0;
        filter: blur(10px);
        transform: translateY(8px);
      }
      to {
        opacity: 1;
        filter: blur(0px);
        transform: translateY(0);
      }
    }
  `
})
export class BlurRevealComponent {
  readonly text = input.required<string>();
  readonly delay = input<number>(0);
  readonly speedReveal = input<number>(1.5);
  readonly speedSegment = input<number>(0.5);

  readonly duracaoSegmento = computed(() => {
    const speed = this.speedSegment();
    return speed > 0 ? speed : 0.5;
  });

  readonly palavras = computed<BlurWord[]>(() => {
    const conteudo = this.text() ?? '';
    const partes = conteudo.split(' ');
    let globalIndex = 0;

    return partes.map((palavra, wordIdx) => {
      const chars = Array.from(palavra).map((char, charIdx) => {
        const index = globalIndex++;
        return {
          key: `${conteudo}-${wordIdx}-${charIdx}`,
          value: char,
          index
        };
      });
      globalIndex++; // espaço entre palavras
      return {
        key: `${conteudo}-w-${wordIdx}`,
        chars
      };
    });
  });

  calcularDelay(index: number): number {
    const reveal = this.speedReveal() > 0 ? this.speedReveal() : 1.5;
    const step = 0.045 / reveal;
    return +(this.delay() + index * step).toFixed(4);
  }
}
