import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type StatusPedido = 'PENDENTE' | 'PAGO' | 'ENVIADO' | 'ENTREGUE' | 'CANCELADO';

export const ROTULOS_STATUS_PEDIDO: Record<StatusPedido, string> = {
  PENDENTE: 'Aguardando pagamento', PAGO: 'Pagamento confirmado',
  ENVIADO: 'Enviado', ENTREGUE: 'Entregue', CANCELADO: 'Cancelado'
};

export const NOMES_PAGAMENTO = {
  PIX: 'Pix',
  CARTAO: 'Cartão de crédito',
  BOLETO: 'Boleto bancário'
};

export type FormaPagamento = keyof typeof NOMES_PAGAMENTO;

export interface ItemPedidoDTO {
  id: number;
  tipoProduto: 'CARRINHO' | 'PISTA' | string;
  idProduto: number;
  nomeProduto: string;
  quantidade: number;
  precoUnitario: number;
}

export interface Pedido {
  id: number;
  numeroPedido: string;
  nomeCliente: string;
  emailCliente: string;
  dataCompra: string;
  itensTotais: number;
  quantiaTotal: number;
  status: StatusPedido;
  pagamento?: FormaPagamento | null;
  pixReal?: boolean;
  itens?: ItemPedidoDTO[];
}

export interface CriarPedidoClientePayload {
  tentativa: string;
  enderecoId: string;
  pagamento: FormaPagamento;
  modalidade: string;
  cupom?: string;
  totalEsperado: number;
  itens: {
    tipoProduto: 'CARRINHO' | 'PISTA';
    idProduto: number;
    quantidade: number;
  }[];
}

@Injectable({
  providedIn: 'root'
})
export class PedidoService {

  private readonly apiUrl = '/api/pedidos';

  constructor(private readonly http: HttpClient) {}

  getPedidos(termo?: string, status?: string): Observable<Pedido[]> {
    let params = new HttpParams();
    if (termo && termo.trim()) {
      params = params.set('termo', termo.trim());
    }
    if (status && status.trim()) {
      params = params.set('status', status.trim());
    }

    return this.http.get<Pedido[]>(this.apiUrl, { params });
  }

  getMeusPedidos(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>(`${this.apiUrl}/meus`);
  }

  getMeuPedidoById(id: number): Observable<Pedido> {
    return this.http.get<Pedido>(`${this.apiUrl}/meus/${id}`);
  }

  criarMeuPedido(payload: CriarPedidoClientePayload): Observable<Pedido> {
    return this.http.post<Pedido>(`${this.apiUrl}/meus`, payload);
  }

  atualizarStatus(id: number, novoStatus: StatusPedido): Observable<Pedido> {
    return this.http.patch<Pedido>(`${this.apiUrl}/${id}/status`, { status: novoStatus });
  }
}
