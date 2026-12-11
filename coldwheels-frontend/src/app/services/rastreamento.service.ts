import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';

export interface RastreamentoEntregaDTO {
  pedidoId: number;
  numeroPedido: string;
  statusPedido: string;
  statusCompartilhamento: 'NAO_INICIADO' | 'ATIVO' | 'CONCLUIDO' | 'REVOGADO' | 'EXPIRADO' | string;
  ativo: boolean;
  latitude: number | null;
  longitude: number | null;
  precisaoMetros: number | null;
  ultimaAtualizacao: string | null;
  concluidoEm: string | null;
  expiraEm: string | null;
}

export interface LinkEntregadorDTO {
  pedidoId: number;
  numeroPedido: string;
  statusPedido: string;
  statusCompartilhamento: string;
  tokenEntregador: string | null;
  expiraEm: string | null;
  ativo: boolean;
}

export interface AtualizarLocalizacaoPayload {
  latitude: number;
  longitude: number;
  precisaoMetros: number | null;
}

@Injectable({
  providedIn: 'root'
})
export class RastreamentoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${API_BASE_URL}/rastreamento`;

  // Admin
  iniciarEntrega(pedidoId: number): Observable<LinkEntregadorDTO> {
    return this.http.post<LinkEntregadorDTO>(`${this.apiUrl}/pedido/${pedidoId}/iniciar`, {});
  }

  obterLinkAdmin(pedidoId: number): Observable<LinkEntregadorDTO> {
    return this.http.get<LinkEntregadorDTO>(`${this.apiUrl}/pedido/${pedidoId}/admin`);
  }

  revogarEntrega(pedidoId: number): Observable<RastreamentoEntregaDTO> {
    return this.http.post<RastreamentoEntregaDTO>(`${this.apiUrl}/pedido/${pedidoId}/revogar`, {});
  }

  // Cliente proprietário ou Admin
  consultarLocalizacaoPedido(pedidoId: number): Observable<RastreamentoEntregaDTO> {
    return this.http.get<RastreamentoEntregaDTO>(`${this.apiUrl}/pedido/${pedidoId}`);
  }

  // Entregador (público via token exclusivo)
  validarTokenEntregador(token: string): Observable<RastreamentoEntregaDTO> {
    return this.http.get<RastreamentoEntregaDTO>(
      `${this.apiUrl}/entregador/${encodeURIComponent(token)}`
    );
  }

  enviarLocalizacaoEntregador(
    token: string,
    payload: AtualizarLocalizacaoPayload
  ): Observable<RastreamentoEntregaDTO> {
    return this.http.put<RastreamentoEntregaDTO>(
      `${this.apiUrl}/entregador/${encodeURIComponent(token)}/localizacao`,
      payload
    );
  }

  concluirEntregaEntregador(token: string): Observable<RastreamentoEntregaDTO> {
    return this.http.post<RastreamentoEntregaDTO>(
      `${this.apiUrl}/entregador/${encodeURIComponent(token)}/concluir`,
      {}
    );
  }
}
