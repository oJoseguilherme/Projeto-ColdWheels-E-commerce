import { CurrencyPipe } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CarrinhoFotoService } from '../services/carrinho-foto.service';
import { PistaFotoService } from '../services/pista-foto.service';
import { API, AuthService, inicioDaSessao } from './auth.service';

interface Produto { id: number; tipo: string; nome: string; preco: number; imagemUrl: string | null; }

@Component({
  selector: 'app-conta',
  imports: [CurrencyPipe, FormsModule, RouterLink],
  styleUrl: './conta.css',
  templateUrl: './conta.html'
})
export class Conta implements OnInit {
  readonly auth = inject(AuthService);
  readonly modo = inject(ActivatedRoute).snapshot.data['acesso'] as string;
  private readonly fotosCarrinhos = inject(CarrinhoFotoService);
  private readonly fotosPistas = inject(PistaFotoService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly produtos = signal<Produto[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal(false);

  // Estado do formulário próprio de Login / Cadastro em /entrar
  readonly aba = signal<'login' | 'registro'>('login');
  readonly enviando = signal(false);
  readonly mensagemErro = signal('');
  nome = '';
  email = '';
  senha = '';
  confirmarSenha = '';

  ngOnInit() {
    if (this.modo === 'catalogo') this.listar();
  }

  trocarAba(nova: 'login' | 'registro') {
    this.aba.set(nova);
    this.mensagemErro.set('');
  }

  entrar() {
    if (!this.email.trim() || !this.senha.trim()) {
      this.mensagemErro.set('Informe seu e-mail e sua senha.');
      return;
    }
    this.mensagemErro.set('');
    this.enviando.set(true);
    this.auth.login(this.email.trim(), this.senha).subscribe({
      next: (res) => {
        this.enviando.set(false);
        this.senha = '';
        const destino = res.sessao.roles.includes('ADMIN') ? '/admin' : '/';
        void this.router.navigateByUrl(destino);
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensagemErro.set(err.error?.message || 'E-mail ou senha inválidos.');
      }
    });
  }

  registrar() {
    if (!this.nome.trim() || !this.email.trim() || !this.senha.trim()) {
      this.mensagemErro.set('Preencha nome, e-mail e senha.');
      return;
    }
    if (this.senha.length < 6) {
      this.mensagemErro.set('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (this.senha !== this.confirmarSenha) {
      this.mensagemErro.set('As senhas não conferem.');
      return;
    }
    this.mensagemErro.set('');
    this.enviando.set(true);
    this.auth.registrar(this.nome.trim(), this.email.trim(), this.senha).subscribe({
      next: () => {
        this.enviando.set(false);
        this.senha = '';
        this.confirmarSenha = '';
        void this.router.navigateByUrl('/');
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensagemErro.set(err.error?.message || 'Não foi possível criar sua conta.');
      }
    });
  }

  listar() {
    this.erro.set(false);
    this.carregando.set(true);
    this.http.get<Produto[]>(API + '/catalogo').subscribe({
      next: itens => {
        this.produtos.set(itens.map(item => {
          const fotos = item.tipo === 'Pista' ? this.fotosPistas : this.fotosCarrinhos;
          const url = fotos.getFotoPrincipal(item);
          return { ...item, imagemUrl: url?.startsWith(API + '/arquivos/') ? url : null };
        }));
        this.carregando.set(false);
      },
      error: () => { this.erro.set(true); this.carregando.set(false); }
    });
  }

  recarregar() {
    this.auth.carregar().subscribe(s => void this.router.navigateByUrl(inicioDaSessao(s)));
  }
}
