import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { StoreUiService } from '../../../../services/store-ui.service';

@Component({
  selector: 'app-store-global-ui',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <!-- Stack global de toasts -->
    <div class="cw-toast-stack" aria-live="polite" aria-atomic="true">
      @for (toast of ui.toasts(); track toast.id) {
        <div class="cw-toast-item" [class]="'cw-toast-' + toast.tipo" role="status">
          <mat-icon aria-hidden="true">
            @switch (toast.tipo) {
              @case ('sucesso') { check_circle }
              @case ('erro') { error }
              @case ('aviso') { warning }
              @default { info }
            }
          </mat-icon>
          <span>{{ toast.mensagem }}</span>
          <button type="button" (click)="ui.removerToast(toast.id)" aria-label="Fechar aviso">
            <mat-icon>close</mat-icon>
          </button>
        </div>
      }
    </div>

    <!-- Modal global de confirmação -->
    @if (ui.confirmDialog(); as dlg) {
      <div class="cw-confirm-backdrop" (click)="ui.responderConfirmacao(false)">
        <div
          class="cw-confirm-card"
          (click)="$event.stopPropagation()"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cwConfirmTitle"
        >
          <div class="cw-confirm-head">
            <mat-icon [class.danger]="dlg.perigoso">
              {{ dlg.perigoso ? 'warning_amber' : 'help_outline' }}
            </mat-icon>
            <h2 id="cwConfirmTitle">{{ dlg.titulo }}</h2>
          </div>
          <p class="cw-confirm-msg">{{ dlg.mensagem }}</p>
          <div class="cw-confirm-actions">
            <button type="button" class="cw-btn-cancel" (click)="ui.responderConfirmacao(false)">
              {{ dlg.cancelarTexto }}
            </button>
            <button
              type="button"
              class="cw-btn-ok"
              [class.danger]="dlg.perigoso"
              (click)="ui.responderConfirmacao(true)"
            >
              {{ dlg.confirmarTexto }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .cw-toast-stack {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 1400;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: 380px;
      pointer-events: none;
    }
    .cw-toast-item {
      pointer-events: auto;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 12px;
      color: #fff;
      font-size: 0.88rem;
      font-weight: 600;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.28);
      animation: cwToastIn 0.2s ease;
    }
    .cw-toast-sucesso { background: #0f766e; }
    .cw-toast-erro { background: #b91c1c; }
    .cw-toast-aviso { background: #b45309; }
    .cw-toast-info { background: #0369a1; }
    .cw-toast-item mat-icon { font-size: 20px; width: 20px; height: 20px; flex-shrink: 0; }
    .cw-toast-item span { flex: 1; line-height: 1.35; }
    .cw-toast-item button {
      border: none; background: transparent; color: rgba(255,255,255,0.8);
      cursor: pointer; padding: 2px; display: inline-flex;
    }
    .cw-confirm-backdrop {
      position: fixed; inset: 0; z-index: 1500;
      background: rgba(15, 23, 42, 0.58);
      backdrop-filter: blur(4px);
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .cw-confirm-card {
      width: 100%; max-width: 440px;
      background: #fff; color: #0f172a;
      border-radius: 16px; padding: 24px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.3);
      border: 1px solid #e2e8f0;
    }
    .cw-confirm-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
    .cw-confirm-head mat-icon { color: #0284c7; font-size: 26px; width: 26px; height: 26px; }
    .cw-confirm-head mat-icon.danger { color: #dc2626; }
    .cw-confirm-head h2 { margin: 0; font-size: 1.15rem; font-weight: 700; }
    .cw-confirm-msg { margin: 0 0 20px; color: #475569; font-size: 0.92rem; line-height: 1.5; }
    .cw-confirm-actions { display: flex; justify-content: flex-end; gap: 10px; }
    .cw-btn-cancel, .cw-btn-ok {
      padding: 10px 18px; border-radius: 8px; font-weight: 700; font-size: 0.88rem; cursor: pointer;
    }
    .cw-btn-cancel { background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; }
    .cw-btn-ok { background: #0284c7; border: none; color: #fff; }
    .cw-btn-ok.danger { background: #dc2626; }
    @keyframes cwToastIn {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `]
})
export class StoreGlobalUiComponent {
  readonly ui = inject(StoreUiService);
}
