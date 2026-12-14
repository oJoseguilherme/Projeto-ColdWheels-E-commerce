import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';

export interface PerfilUsuarioDto {
  nomeCompleto: string;
  cpf: string;
  nomePreferencia: string;
  enderecoFiscal: string;
  ocupacao: string;
  emailComunicacao: string;
  telefone: string;
  nomeUsuario: string;
  nomeVerificado: boolean;
  cpfVerificado: boolean;
  emailVerificado: boolean;
  telefoneVerificado: boolean;
  twoFactorAtivo: boolean;
}

export interface SolicitarOtpResponse {
  mensagem: string;
  destinoMascarado: string;
  canal: string;
  expiraMinutos: number;
}

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);
  private readonly base = `${API_BASE_URL}/perfil`;

  carregarMeuPerfil(): Observable<PerfilUsuarioDto> {
    return this.http.get<PerfilUsuarioDto>(`${this.base}/me`);
  }

  atualizarCampoSimples(
    campo: 'nomePreferencia' | 'enderecoFiscal' | 'ocupacao' | 'nomeUsuario' | 'twoFactorAtivo' | 'cpf',
    valor?: string,
    twoFactorAtivo?: boolean
  ): Observable<PerfilUsuarioDto> {
    return this.http.put<PerfilUsuarioDto>(`${this.base}/me/simples`, {
      campo,
      valor,
      twoFactorAtivo
    });
  }

  solicitarVerificacao(
    campo: 'nomeCompleto' | 'cpf' | 'emailComunicacao' | 'telefone',
    canal: 'EMAIL' | 'SMS' | 'WHATSAPP' | 'LIGACAO',
    novoValor?: string
  ): Observable<SolicitarOtpResponse> {
    return this.http.post<SolicitarOtpResponse>(`${this.base}/verificacao/solicitar`, {
      campo,
      canal,
      novoValor
    });
  }

  atualizarCampoProtegido(
    campo: 'nomeCompleto' | 'cpf' | 'emailComunicacao' | 'telefone',
    valor: string,
    codigo: string
  ): Observable<PerfilUsuarioDto> {
    return this.http.put<PerfilUsuarioDto>(`${this.base}/me/protegido`, {
      campo,
      valor,
      codigo
    });
  }
}
