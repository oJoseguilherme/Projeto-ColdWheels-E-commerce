import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { API, AuthService } from '../../../auth/auth.service';
import { SidebarService } from '../../../services/sidebar.service';

export interface AdminKeycloak {
  id: string;
  nome: string;
  email: string;
  enabled: boolean;
  roles: string[];
}

@Component({
  selector: 'app-admin-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, MatIconModule, MatButtonModule],
  templateUrl: './admin-form.html',
  styleUrl: './admin-form.css'
})
export class AdminForm implements OnInit {
  private readonly http = inject(HttpClient);
  readonly auth = inject(AuthService);
  readonly sidebarService = inject(SidebarService);

  readonly admins = signal<AdminKeycloak[]>([]);
  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal('');
  readonly sucesso = signal('');

  nome = '';
  email = '';
  senha = '';

  ngOnInit(): void {
    this.carregarAdmins();
  }

  carregarAdmins(): void {
    this.carregando.set(true);
    this.erro.set('');
    this.http.get<AdminKeycloak[]>(API + '/administradores').subscribe({
      next: (lista) => {
        this.admins.set(lista);
        this.carregando.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erro.set(err.error?.message || 'Não foi possível carregar os administradores do Keycloak.');
      }
    });
  }

  criarAdmin(): void {
    if (!this.nome.trim() || !this.email.trim() || !this.senha.trim()) {
      this.erro.set('Preencha nome, e-mail e senha.');
      return;
    }
    if (this.senha.length < 6) {
      this.erro.set('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    this.salvando.set(true);
    this.erro.set('');
    this.sucesso.set('');

    this.http.post<AdminKeycloak>(API + '/administradores', {
      nome: this.nome.trim(),
      email: this.email.trim(),
      senha: this.senha
    }).subscribe({
      next: () => {
        this.salvando.set(false);
        this.sucesso.set(`Administrador "${this.nome.trim()}" criado no Keycloak com sucesso!`);
        this.nome = '';
        this.email = '';
        this.senha = '';
        this.carregarAdmins();
      },
      error: (err: HttpErrorResponse) => {
        this.salvando.set(false);
        this.erro.set(err.error?.message || 'Erro ao criar administrador no Keycloak.');
      }
    });
  }

  alternarStatus(admin: AdminKeycloak): void {
    this.erro.set('');
    this.sucesso.set('');
    this.http.patch(API + `/administradores/${admin.id}/status`, { enabled: !admin.enabled }).subscribe({
      next: () => {
        this.sucesso.set(`Status de ${admin.email} atualizado no Keycloak.`);
        this.carregarAdmins();
      },
      error: (err: HttpErrorResponse) => {
        this.erro.set(err.error?.message || 'Não foi possível alterar o status.');
      }
    });
  }

  excluirAdmin(admin: AdminKeycloak): void {
    if (!confirm(`Remover o administrador "${admin.email}" do Keycloak?`)) {
      return;
    }
    this.erro.set('');
    this.sucesso.set('');
    this.http.delete(API + `/administradores/${admin.id}`).subscribe({
      next: () => {
        this.sucesso.set(`Administrador ${admin.email} removido do Keycloak.`);
        this.carregarAdmins();
      },
      error: (err: HttpErrorResponse) => {
        this.erro.set(err.error?.message || 'Não foi possível remover o administrador.');
      }
    });
  }
}
