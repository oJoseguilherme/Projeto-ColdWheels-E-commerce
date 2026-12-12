import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { StatusPedido } from './pedido.service';

export interface CobrancaPix {
  status: string | null;
  statusPedido: StatusPedido;
  qrCode: string | null;
  qrCodeBase64: string | null;
}

@Injectable({ providedIn: 'root' })
export class PagamentoPixService {
  private readonly http = inject(HttpClient);

  disponibilidade() {
    return this.http.get<{ ativo: boolean }>('/api/pix/disponibilidade');
  }

  emitir(pedidoId: number) {
    return this.http.post<CobrancaPix>(`/api/pix/pedido/${pedidoId}`, {});
  }

  consultar(pedidoId: number) {
    return this.http.get<CobrancaPix>(`/api/pix/pedido/${pedidoId}`);
  }
}
