import { Injectable, signal } from '@angular/core';

export type ToastTipo = 'sucesso' | 'erro' | 'info' | 'aviso';

export interface ToastItem {
  id: number;
  mensagem: string;
  tipo: ToastTipo;
}

export interface ConfirmDialogOptions {
  titulo: string;
  mensagem: string;
  confirmarTexto?: string;
  cancelarTexto?: string;
  perigoso?: boolean;
}

interface ConfirmDialogState extends ConfirmDialogOptions {
  resolver: (valor: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class StoreUiService {
  private nextId = 1;
  readonly toasts = signal<ToastItem[]>([]);
  readonly confirmDialog = signal<ConfirmDialogState | null>(null);

  mostrarToast(mensagem: string, tipo: ToastTipo = 'sucesso', duracaoMs = 3400): void {
    const id = this.nextId++;
    this.toasts.update((lista) => [...lista, { id, mensagem, tipo }]);
    setTimeout(() => this.removerToast(id), duracaoMs);
  }

  removerToast(id: number): void {
    this.toasts.update((lista) => lista.filter((t) => t.id !== id));
  }

  confirmar(options: ConfirmDialogOptions): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.confirmDialog.set({
        confirmarTexto: 'Confirmar',
        cancelarTexto: 'Cancelar',
        perigoso: false,
        ...options,
        resolver: resolve
      });
    });
  }

  responderConfirmacao(aceito: boolean): void {
    const atual = this.confirmDialog();
    if (!atual) return;
    this.confirmDialog.set(null);
    atual.resolver(aceito);
  }
}
