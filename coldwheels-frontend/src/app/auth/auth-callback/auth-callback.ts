import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-auth-callback',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="cw-cb-shell">
      <div class="cw-cb-card">
        @if (!erro()) {
          <div class="cw-cb-spinner"></div>
          <h1>Concluindo acesso com o Google...</h1>
          <p>Validando sua conta ColdWheels com segurança.</p>
        } @else {
          <h1>Não foi possível entrar com o Google</h1>
          <p class="cw-cb-err">{{ erro() }}</p>
          <a routerLink="/entrar" class="cw-cb-btn">Voltar para o login</a>
        }
      </div>
    </div>
  `,
  styles: [`
    .cw-cb-shell {
      min-height: 100vh;
      background: #0b1220;
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      font-family: var(--cw-font-body, 'Archivo', sans-serif);
    }
    .cw-cb-card {
      width: 100%;
      max-width: 420px;
      background: #111b2e;
      border: 1px solid rgba(140, 218, 255, 0.22);
      border-radius: 18px;
      padding: 36px 28px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .cw-cb-spinner {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 4px solid rgba(140, 218, 255, 0.2);
      border-top-color: #8cdaff;
      animation: cwSpin 0.8s linear infinite;
    }
    @keyframes cwSpin { to { transform: rotate(360deg); } }
    h1 { margin: 0; font-size: 1.35rem; }
    p { margin: 0; color: #94a3b8; font-size: 0.9rem; line-height: 1.5; }
    .cw-cb-err { color: #fca5a5; }
    .cw-cb-btn {
      margin-top: 6px;
      padding: 11px 22px;
      border-radius: 10px;
      background: linear-gradient(135deg, #8cdaff 0%, #38bdf8 100%);
      color: #0b1220;
      font-weight: 700;
      text-decoration: none;
    }
  `]
})
export class AuthCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly erro = signal('');

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const errorParam = params.get('error');
    const code = params.get('code');
    const state = params.get('state');

    if (errorParam) {
      this.erro.set('Autenticação cancelada ou recusada pelo Google.');
      return;
    }
    if (!code || !state) {
      this.erro.set('Parâmetros de retorno ausentes na URL.');
      return;
    }

    this.auth.concluirLoginGoogle(code, state).subscribe({
      next: (res) => {
        const retorno = this.auth.consumirUrlRetorno();
        const destino = res.sessao.roles.includes('ADMIN') ? '/admin' : (retorno || '/');
        void this.router.navigateByUrl(destino);
      },
      error: (err: unknown) => {
        const httpErr = err as HttpErrorResponse;
        this.erro.set(
          httpErr?.error?.message ||
            (err instanceof Error ? err.message : 'Falha ao concluir autenticação com o Google.')
        );
      }
    });
  }
}
