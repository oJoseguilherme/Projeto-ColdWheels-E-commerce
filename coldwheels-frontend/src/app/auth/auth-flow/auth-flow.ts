import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { StoreUiService } from '../../services/store-ui.service';

type ModoAuthFlow = 'recuperar' | 'redefinir' | 'verificar' | 'confirmado';

@Component({
  selector: 'app-auth-flow',
  standalone: true,
  imports: [FormsModule, RouterLink, MatIconModule],
  template: `
    <div class="cw-af-shell">
      <div class="cw-af-card">
        <a routerLink="/" class="cw-af-brand">COLDWHEELS</a>

        @switch (modo()) {
          @case ('recuperar') {
            @if (!enviado()) {
              <div class="cw-af-icon"><mat-icon>lock_reset</mat-icon></div>
              <h1>Recuperar senha</h1>
              <p>Informe o e-mail cadastrado na sua conta. Enviaremos um link seguro para redefinir sua senha.</p>
              <form class="cw-af-form" (ngSubmit)="enviarRecuperacao()">
                <label>
                  <span>E-mail cadastrado</span>
                  <input type="email" name="email" [(ngModel)]="email" placeholder="voce@exemplo.com" autocomplete="username" required />
                </label>
                <button type="submit" class="cw-af-btn">Enviar instruções</button>
              </form>
              <a routerLink="/entrar" class="cw-af-link">Voltar para o login</a>
            } @else {
              <div class="cw-af-icon ok"><mat-icon>mark_email_read</mat-icon></div>
              <h1>Verifique seu e-mail</h1>
              <p>Enviamos as instruções de redefinição para <strong>{{ email }}</strong>.</p>
              <a routerLink="/redefinir-senha" class="cw-af-btn">Simular abertura do link de redefinição</a>
              <a routerLink="/entrar" class="cw-af-link">Voltar para o login</a>
            }
          }

          @case ('redefinir') {
            @if (!concluido()) {
              <div class="cw-af-icon"><mat-icon>password</mat-icon></div>
              <h1>Redefinir senha</h1>
              <p>Crie uma nova senha forte com pelo menos 6 caracteres.</p>
              <form class="cw-af-form" (ngSubmit)="salvarNovaSenha()">
                <label>
                  <span>Nova senha</span>
                  <input type="password" name="novaSenha" [(ngModel)]="novaSenha" minlength="6" autocomplete="new-password" placeholder="Mínimo 6 caracteres" required />
                </label>
                <label>
                  <span>Confirmar nova senha</span>
                  <input type="password" name="confirmaSenha" [(ngModel)]="confirmaSenha" minlength="6" autocomplete="new-password" placeholder="Repita a nova senha" required />
                </label>
                @if (erro()) {
                  <p class="cw-af-err" role="alert">{{ erro() }}</p>
                }
                <button type="submit" class="cw-af-btn">Salvar nova senha</button>
              </form>
            } @else {
              <div class="cw-af-icon ok"><mat-icon>check_circle</mat-icon></div>
              <h1>Senha redefinida!</h1>
              <p>Sua senha foi atualizada com sucesso. Agora você já pode acessar sua conta ColdWheels.</p>
              <a routerLink="/entrar" class="cw-af-btn">Ir para o login</a>
            }
          }

          @case ('verificar') {
            <div class="cw-af-icon"><mat-icon>verified_user</mat-icon></div>
            <h1>Verificação de e-mail</h1>
            <p>Digite o código de 6 dígitos enviado para o seu e-mail para ativar todos os recursos da conta.</p>
            <form class="cw-af-form" (ngSubmit)="confirmarCodigo()">
              <label>
                <span>Código de verificação</span>
                <input type="text" name="codigo" [(ngModel)]="codigo" maxlength="6" placeholder="000000" inputmode="numeric" required />
              </label>
              @if (erro()) {
                <p class="cw-af-err" role="alert">{{ erro() }}</p>
              }
              <button type="submit" class="cw-af-btn">Confirmar e-mail</button>
            </form>
            <button type="button" class="cw-af-link-btn" (click)="reenviarCodigo()">Reenviar código</button>
          }

          @case ('confirmado') {
            <div class="cw-af-icon ok"><mat-icon>celebration</mat-icon></div>
            <h1>Cadastro confirmado!</h1>
            <p>Bem-vindo à ColdWheels! Sua conta está pronta para salvar favoritos, acompanhar entregas e aproveitar ofertas 12/12.</p>
            <div class="cw-af-actions">
              <a routerLink="/" class="cw-af-btn">Explorar a loja</a>
              <a routerLink="/minha-conta" class="cw-af-btn-sec">Ir para minha conta</a>
            </div>
          }
        }
      </div>
    </div>
  `,
  styles: [`
    .cw-af-shell {
      min-height: 100vh; background: #0b1220; color: #f8fafc;
      display: flex; align-items: center; justify-content: center; padding: 24px 16px;
      font-family: var(--cw-font-body, 'Archivo', sans-serif);
    }
    .cw-af-card {
      width: 100%; max-width: 440px; background: #111b2e;
      border: 1px solid rgba(140, 218, 255, 0.22); border-radius: 18px;
      padding: 32px 28px; text-align: center; display: flex; flex-direction: column; gap: 14px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
    }
    .cw-af-brand {
      font-family: var(--cw-font-brand, 'Heavy Heap', Impact, sans-serif);
      font-size: 1.25rem; letter-spacing: 0.08em; color: #8cdaff; text-decoration: none;
    }
    .cw-af-icon {
      width: 56px; height: 56px; margin: 4px auto 0; border-radius: 50%;
      background: rgba(140, 218, 255, 0.14); color: #8cdaff;
      display: flex; align-items: center; justify-content: center;
    }
    .cw-af-icon.ok { background: rgba(16, 185, 129, 0.16); color: #34d399; }
    .cw-af-icon mat-icon { font-size: 30px; width: 30px; height: 30px; }
    h1 { margin: 0; font-size: 1.45rem; }
    p { margin: 0; color: #94a3b8; font-size: 0.9rem; line-height: 1.5; }
    .cw-af-form { display: grid; gap: 14px; text-align: left; margin-top: 6px; }
    .cw-af-form label { display: grid; gap: 6px; font-size: 0.85rem; font-weight: 600; }
    .cw-af-form input {
      height: 44px; padding: 0 12px; border-radius: 10px;
      border: 1px solid rgba(140, 218, 255, 0.22); background: #0b1220; color: #f8fafc; font-size: 0.92rem;
    }
    .cw-af-err { color: #fca5a5; font-size: 0.84rem; }
    .cw-af-btn, .cw-af-btn-sec {
      display: inline-flex; align-items: center; justify-content: center;
      height: 44px; border-radius: 10px; font-weight: 700; font-size: 0.92rem;
      text-decoration: none; cursor: pointer; width: 100%; border: none;
    }
    .cw-af-btn { background: linear-gradient(135deg, #8cdaff 0%, #38bdf8 100%); color: #0b1220; }
    .cw-af-btn-sec { background: rgba(140, 218, 255, 0.12); color: #c2eeff; border: 1px solid rgba(140, 218, 255, 0.25); }
    .cw-af-actions { display: grid; gap: 10px; margin-top: 6px; }
    .cw-af-link, .cw-af-link-btn {
      color: #8cdaff; font-size: 0.86rem; font-weight: 600; text-decoration: none;
      background: transparent; border: none; cursor: pointer; margin-top: 4px;
    }
  `]
})
export class AuthFlowComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly ui = inject(StoreUiService);

  readonly modo = signal<ModoAuthFlow>('recuperar');
  readonly enviado = signal(false);
  readonly concluido = signal(false);
  readonly erro = signal('');

  email = '';
  novaSenha = '';
  confirmaSenha = '';
  codigo = '';

  ngOnInit(): void {
    this.route.data.subscribe((d) => {
      this.modo.set((d['authModo'] as ModoAuthFlow) || 'recuperar');
      this.enviado.set(false);
      this.concluido.set(false);
      this.erro.set('');
    });
  }

  enviarRecuperacao(): void {
    if (!this.email.trim()) return;
    this.enviado.set(true);
    this.ui.mostrarToast('E-mail de recuperação enviado!', 'sucesso');
  }

  salvarNovaSenha(): void {
    if (this.novaSenha.length < 6) {
      this.erro.set('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (this.novaSenha !== this.confirmaSenha) {
      this.erro.set('As senhas não conferem.');
      return;
    }
    this.erro.set('');
    this.concluido.set(true);
    this.ui.mostrarToast('Senha redefinida com sucesso!', 'sucesso');
  }

  confirmarCodigo(): void {
    if (this.codigo.trim().length < 6) {
      this.erro.set('Informe os 6 dígitos do código enviado.');
      return;
    }
    this.erro.set('');
    this.ui.mostrarToast('E-mail verificado com sucesso!', 'sucesso');
    void this.router.navigate(['/cadastro-confirmado']);
  }

  reenviarCodigo(): void {
    this.ui.mostrarToast('Novo código enviado para o seu e-mail!', 'info');
  }
}
