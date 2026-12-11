import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../auth/auth.service';
import { I18nService } from '../../../services/i18n.service';

@Component({
  selector: 'app-login-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  templateUrl: './login-modal.html',
  styleUrl: './login-modal.css'
})
export class LoginModalComponent {
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);

  readonly modo = signal<'login' | 'registro'>('login');
  readonly carregando = signal(false);
  readonly erro = signal('');

  nome = '';
  email = '';
  senha = '';
  confirmarSenha = '';

  trocarModo(novoModo: 'login' | 'registro'): void {
    this.modo.set(novoModo);
    this.erro.set('');
  }

  entrar(): void {
    if (!this.email.trim() || !this.senha.trim()) {
      this.erro.set('Informe seu e-mail e sua senha para continuar.');
      return;
    }
    this.erro.set('');
    this.carregando.set(true);

    this.auth.login(this.email.trim(), this.senha).subscribe({
      next: () => {
        this.carregando.set(false);
        this.senha = '';
      },
      error: (err: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erro.set(err.error?.message || 'E-mail ou senha inválidos.');
      }
    });
  }

  criarConta(): void {
    if (!this.nome.trim() || !this.email.trim() || !this.senha.trim()) {
      this.erro.set('Preencha nome, e-mail e senha para criar sua conta.');
      return;
    }
    if (this.senha.length < 6) {
      this.erro.set('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (this.senha !== this.confirmarSenha) {
      this.erro.set('As senhas informadas não conferem.');
      return;
    }

    this.erro.set('');
    this.carregando.set(true);

    this.auth.registrar(this.nome.trim(), this.email.trim(), this.senha).subscribe({
      next: () => {
        this.carregando.set(false);
        this.senha = '';
        this.confirmarSenha = '';
        this.modo.set('login');
      },
      error: (err: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erro.set(err.error?.message || 'Não foi possível criar sua conta agora.');
      }
    });
  }
}
