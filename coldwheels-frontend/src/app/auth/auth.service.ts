import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, of, tap } from 'rxjs';
import { Cliente, ClienteRequest } from '../models/cliente.model';

export const API = 'http://localhost:8080';
export interface Sessao {
  autenticado: boolean;
  nome: string;
  email: string;
  roles: string[];
  cadastroCompleto: boolean;
}

export const visitante: Sessao = {
  autenticado: false, nome: '', email: '', roles: [], cadastroCompleto: false
};

export function inicioDaSessao(s: Sessao): string {
  if (!s.autenticado) return '/entrar';
  if (s.roles.includes('ADMIN')) return '/';
  if (s.roles.includes('CLIENTE')) return s.cadastroCompleto ? '/catalogo' : '/completar-cadastro';
  return '/sem-acesso';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly sessao = signal<Sessao>(visitante);
  readonly indisponivel = signal(false);
  readonly admin = computed(() => this.sessao().roles.includes('ADMIN'));
  readonly loginUrl = API + '/auth/login';
  readonly logoutUrl = API + '/auth/logout';

  carregar() {
    return this.http.get<Sessao>(API + '/auth/me').pipe(
      tap(s => { this.sessao.set(s); this.indisponivel.set(false); }),
      catchError((error: HttpErrorResponse) => {
        this.sessao.set(visitante);
        this.indisponivel.set(error.status !== 401);
        return of(visitante);
      })
    );
  }

  completar(dados: ClienteRequest) {
    return this.http.post<Cliente>(API + '/auth/perfil', dados).pipe(
      tap(() => this.sessao.update(s => ({ ...s, cadastroCompleto: true })))
    );
  }
}
