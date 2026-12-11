import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, of, tap } from 'rxjs';
import { Cliente, ClienteRequest } from '../models/cliente.model';

export const API = 'http://localhost:8080';

export interface Sessao {
  autenticado: boolean;
  subject?: string;
  nome: string;
  email: string;
  roles: string[];
  cadastroCompleto: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  sessao: Sessao;
}

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  sessao: Sessao;
}

const STORAGE_KEY = 'coldwheels_keycloak_session';

export const visitante: Sessao = {
  autenticado: false,
  subject: '',
  nome: '',
  email: '',
  roles: [],
  cadastroCompleto: false
};

export function inicioDaSessao(s: Sessao): string {
  if (!s.autenticado) return '/entrar';
  if (s.roles.includes('ADMIN')) return '/admin';
  if (s.roles.includes('CLIENTE')) return s.cadastroCompleto ? '/catalogo' : '/completar-cadastro';
  return '/sem-acesso';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private acaoPendente: (() => void) | null = null;
  private urlRetorno: string | null = null;

  private readonly _modalAberto = signal<boolean>(false);
  private readonly _mensagemModal = signal<string>('');

  readonly sessao = signal<Sessao>(this.carregarSessaoLocal());
  readonly indisponivel = signal(false);

  readonly autenticado = computed(() => this.sessao().autenticado);
  readonly admin = computed(() => this.sessao().roles.includes('ADMIN'));
  readonly usuarioAtual = computed(() => (this.sessao().autenticado ? this.sessao() : null));
  readonly modalAberto = this._modalAberto.asReadonly();
  readonly mensagemModal = this._mensagemModal.asReadonly();

  getAccessToken(): string | null {
    return this.lerStorage()?.accessToken ?? null;
  }

  getRefreshToken(): string | null {
    return this.lerStorage()?.refreshToken ?? null;
  }

  exigirLogin(mensagem: string, aoAutenticar?: () => void): void {
    if (this.autenticado()) {
      aoAutenticar?.();
      return;
    }
    this._mensagemModal.set(mensagem);
    this.acaoPendente = aoAutenticar ?? null;
    this.urlRetorno = this.router.url && !this.router.url.startsWith('/entrar') ? this.router.url : null;
    this._modalAberto.set(false);
    void this.router.navigate(['/entrar']);
  }

  abrirModalLogin(mensagem = 'Entre na sua conta ColdWheels ou crie uma agora para comprar e acompanhar pedidos.'): void {
    this._mensagemModal.set(mensagem);
    this.acaoPendente = null;
    this.urlRetorno = this.router.url && !this.router.url.startsWith('/entrar') ? this.router.url : null;
    this._modalAberto.set(false);
    void this.router.navigate(['/entrar']);
  }

  consumirUrlRetorno(): string | null {
    const url = this.urlRetorno;
    this.urlRetorno = null;
    this._mensagemModal.set('');
    return url;
  }

  fecharModalLogin(): void {
    this._modalAberto.set(false);
    this.acaoPendente = null;
  }

  login(email: string, senha: string) {
    return this.http.post<AuthResponse>(API + '/auth/login', { email, senha }).pipe(
      tap((res) => this.aplicarAutenticacao(res))
    );
  }

  registrar(nome: string, email: string, senha: string) {
    return this.http.post<AuthResponse>(API + '/auth/registrar', { nome, email, senha }).pipe(
      tap((res) => this.aplicarAutenticacao(res))
    );
  }

  logout(): void {
    const refreshToken = this.getRefreshToken();
    this.limparSessaoLocal();
    if (refreshToken) {
      this.http.post(API + '/auth/logout', { refreshToken }).subscribe({
        error: () => { /* ignora erro ao invalidar token já expirado */ }
      });
    }
  }

  carregar() {
    if (!this.getAccessToken()) {
      this.sessao.set(visitante);
      this.indisponivel.set(false);
      return of(visitante);
    }
    return this.http.get<Sessao>(API + '/auth/me').pipe(
      tap((s) => {
        if (s.autenticado) {
          this.sessao.set(s);
          this.atualizarSessaoStorage(s);
        } else {
          this.limparSessaoLocal();
        }
        this.indisponivel.set(false);
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          this.limparSessaoLocal();
          this.indisponivel.set(false);
        } else {
          this.indisponivel.set(true);
        }
        return of(visitante);
      })
    );
  }

  completar(dados: ClienteRequest) {
    return this.http.post<Cliente>(API + '/auth/perfil', dados).pipe(
      tap(() => {
        this.sessao.update((s) => ({ ...s, cadastroCompleto: true }));
        this.atualizarSessaoStorage(this.sessao());
      })
    );
  }

  limparSessaoLocal(): void {
    this.sessao.set(visitante);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  private aplicarAutenticacao(res: AuthResponse): void {
    this.sessao.set(res.sessao);
    this.indisponivel.set(false);
    if (typeof localStorage !== 'undefined') {
      try {
        const stored: StoredTokens = {
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          sessao: res.sessao
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
      } catch {
        // ignora erro de quota
      }
    }
    this._modalAberto.set(false);
    if (this.acaoPendente) {
      const cb = this.acaoPendente;
      this.acaoPendente = null;
      cb();
    }
  }

  private carregarSessaoLocal(): Sessao {
    return this.lerStorage()?.sessao ?? visitante;
  }

  private atualizarSessaoStorage(sessao: Sessao): void {
    const atual = this.lerStorage();
    if (!atual || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...atual, sessao }));
    } catch {
      // ignora
    }
  }

  private lerStorage(): StoredTokens | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as StoredTokens) : null;
    } catch {
      return null;
    }
  }
}
