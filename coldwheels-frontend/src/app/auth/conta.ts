import { CurrencyPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CarrinhoFotoService } from '../services/carrinho-foto.service';
import { PistaFotoService } from '../services/pista-foto.service';
import { AuthUiComponent } from './auth-ui/auth-ui';
import { API, AuthService, inicioDaSessao } from './auth.service';

interface Produto { id: number; tipo: string; nome: string; preco: number; imagemUrl: string | null; }

@Component({
  selector: 'app-conta',
  imports: [CurrencyPipe, RouterLink, AuthUiComponent],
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

  ngOnInit() {
    if (this.modo === 'catalogo') this.listar();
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
