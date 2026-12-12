import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, firstValueFrom, map, Observable, of, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { Cliente, ClienteRequest } from '../models/cliente.model';
import { API_BASE_URL } from '../config/api.config';

export const API = API_BASE_URL;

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

export interface Desafio2FAResponse {
  requer2fa: true;
  emailMascarado: string;
  mensagem: string;
}

export type AuthResultado = AuthResponse | Desafio2FAResponse;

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
  private refreshEmAndamento$: Observable<AuthResponse | null> | null = null;

  private readonly _modalAberto = signal<boolean>(false);
  private readonly _mensagemModal = signal<string>('');

  readonly sessao = signal<Sessao>(this.carregarSessaoLocal());
  readonly indisponivel = signal(false);

  readonly autenticado = computed(() => this.sessao().autenticado);
  readonly admin = computed(() => this.sessao().roles.includes('ADMIN'));
  readonly usuarioAtual = computed(() => (this.sessao().autenticado ? this.sessao() : null));
  readonly modalAberto = this._modalAberto.asReadonly();
  readonly mensagemModal = this._mensagemModal.asReadonly();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', event => {
        if (event.storageArea !== localStorage || (event.key !== STORAGE_KEY && event.key !== null)) return;
        const atual = this.carregarSessaoLocal();
        const trocouConta = atual.subject !== this.sessao().subject;
        this.sessao.set(atual);
        if (trocouConta) void this.router.navigateByUrl('/');
      });
    }
  }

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

  login(email: string, senha: string, codigo2fa?: string) {
    return this.http.post<AuthResultado>(API + '/auth/login', { email, senha, codigo2fa }).pipe(
      tap((res) => {
        if ('accessToken' in res) {
          this.aplicarAutenticacao(res);
        }
      })
    );
  }

  registrar(nome: string, email: string, senha: string, codigo2fa?: string) {
    return this.http.post<AuthResultado>(API + '/auth/registrar', { nome, email, senha, codigo2fa }).pipe(
      tap((res) => {
        if ('accessToken' in res) {
          this.aplicarAutenticacao(res);
        }
      })
    );
  }

  async iniciarLoginGoogle(): Promise<void> {
    if (typeof window === 'undefined' || !window.crypto?.subtle) {
      throw new Error('Seu navegador não suporta PKCE/WebCrypto em contexto seguro.');
    }
    const codeVerifier = this.gerarStringAleatoria(48);
    const state = this.gerarStringAleatoria(24);
    const codeChallenge = await this.gerarCodeChallenge(codeVerifier);
    const redirectUri = `${window.location.origin}/auth/callback`;

    sessionStorage.setItem('cw_google_pkce_verifier', codeVerifier);
    sessionStorage.setItem('cw_google_pkce_state', state);
    sessionStorage.setItem('cw_google_pkce_redirect', redirectUri);
    if (this.urlRetorno) {
      sessionStorage.setItem('cw_google_return_url', this.urlRetorno);
    }

    const params = new HttpParams()
      .set('codeChallenge', codeChallenge)
      .set('state', state)
      .set('redirectUri', redirectUri);

    const res = await firstValueFrom(
      this.http.get<{ url: string; configurado: boolean }>(API + '/auth/google/url', { params })
    );
    window.location.href = res.url;
  }

  concluirLoginGoogle(code: string, state: string) {
    if (typeof sessionStorage === 'undefined') {
      return throwError(() => new Error('Sessão de navegador indisponível.'));
    }
    const expectedState = sessionStorage.getItem('cw_google_pkce_state');
    const codeVerifier = sessionStorage.getItem('cw_google_pkce_verifier');
    const redirectUri = sessionStorage.getItem('cw_google_pkce_redirect') || `${window.location.origin}/auth/callback`;

    sessionStorage.removeItem('cw_google_pkce_state');
    sessionStorage.removeItem('cw_google_pkce_verifier');
    sessionStorage.removeItem('cw_google_pkce_redirect');

    if (!expectedState || !codeVerifier || expectedState !== state) {
      return throwError(() => new Error('Validação de segurança (state/PKCE) inválida. Tente entrar novamente.'));
    }

    const retornoSalvo = sessionStorage.getItem('cw_google_return_url');
    if (retornoSalvo) {
      this.urlRetorno = retornoSalvo;
      sessionStorage.removeItem('cw_google_return_url');
    }

    return this.http
      .post<AuthResponse>(API + '/auth/google/callback', { code, codeVerifier, redirectUri })
      .pipe(tap((res) => this.aplicarAutenticacao(res)));
  }

  private gerarStringAleatoria(bytesLen: number): string {
    const bytes = new Uint8Array(bytesLen);
    window.crypto.getRandomValues(bytes);
    return this.base64Url(bytes);
  }

  private async gerarCodeChallenge(verifier: string): Promise<string> {
    const data = new TextEncoder().encode(verifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return this.base64Url(new Uint8Array(digest));
  }

  private base64Url(bytes: Uint8Array): string {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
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

  renovarSessao(): Observable<AuthResponse | null> {
    if (this.refreshEmAndamento$) {
      return this.refreshEmAndamento$;
    }
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this.limparSessaoLocal();
      return of(null);
    }

    this.refreshEmAndamento$ = this.http
      .post<AuthResponse>(API + '/auth/refresh', { refreshToken })
      .pipe(
        map(res => {
          if (this.getRefreshToken() !== refreshToken) return null;
          this.aplicarAutenticacao(res);
          return res;
        }),
        catchError(() => {
          if (this.getRefreshToken() === refreshToken) this.limparSessaoLocal();
          return of(null);
        }),
        finalize(() => {
          this.refreshEmAndamento$ = null;
        }),
        shareReplay(1)
      );

    return this.refreshEmAndamento$;
  }

  carregar() {
    if (!this.getAccessToken()) {
      if (this.getRefreshToken()) {
        return this.renovarSessao().pipe(
          map((res) => res?.sessao ?? visitante)
        );
      }
      this.sessao.set(visitante);
      this.indisponivel.set(false);
      return of(visitante);
    }
    return this.http.get<Sessao>(API + '/auth/me').pipe(
      switchMap((s) => {
        if (s.autenticado) {
          this.sessao.set(s);
          this.atualizarSessaoStorage(s);
          this.indisponivel.set(false);
          return of(s);
        }
        return this.renovarSessao().pipe(
          map((res) => {
            this.indisponivel.set(false);
            return res?.sessao ?? visitante;
          })
        );
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) {
          return this.renovarSessao().pipe(
            map((res) => {
              this.indisponivel.set(false);
              return res?.sessao ?? visitante;
            })
          );
        }
        this.indisponivel.set(true);
        return of(this.sessao());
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
