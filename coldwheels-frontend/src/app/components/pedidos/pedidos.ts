import { ChangeDetectorRef, Component, OnInit, signal } from '@angular/core';
import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

// Angular Material
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

import {
  obterOrigemPublicaSalva,
  resolverOrigemPublicaLink,
  salvarOrigemPublica
} from '../../config/api.config';
import { PedidoService, Pedido, StatusPedido } from '../../services/pedido.service';
import {
  LinkEntregadorDTO,
  RastreamentoService
} from '../../services/rastreamento.service';
import { SidebarService } from '../../services/sidebar.service';
import { StoreTrackingMapComponent } from '../loja/shared/store-tracking-map/store-tracking-map';

@Component({
  selector: 'app-pedidos',
  imports: [
    CommonModule,
    CurrencyPipe,
    DatePipe,
    FormsModule,
    RouterLink,
    MatToolbarModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatSelectModule,
    MatMenuModule,
    MatSnackBarModule,
    StoreTrackingMapComponent
  ],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css'
})
export class Pedidos implements OnInit {
  pedidos: Pedido[] = [];
  termoBusca: string = '';
  statusFiltro: string = 'TODOS';
  carregando: boolean = false;

  // Origem pública HTTPS do Cloudflare Tunnel para gerar links de entregador
  origemPublicaTunnel: string = obterOrigemPublicaSalva();
  linksPorPedido: Record<number, LinkEntregadorDTO> = {};
  readonly pedidoMapaAberto = signal<Pedido | null>(null);

  readonly listaStatus: StatusPedido[] = ['PENDENTE', 'PAGO', 'ENVIADO', 'ENTREGUE', 'CANCELADO'];

  constructor(
    private pedidoService: PedidoService,
    private rastreamentoService: RastreamentoService,
    private snackBar: MatSnackBar,
    public sidebarService: SidebarService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.carregarPedidos();
  }

  salvarOrigemTunnel(): void {
    const limpa = salvarOrigemPublica(this.origemPublicaTunnel);
    this.origemPublicaTunnel = limpa;
    this.snackBar.open(
      limpa
        ? `Origem pública salva: ${limpa}`
        : 'Origem pública limpa (usando origem atual do navegador).',
      'Ok',
      { duration: 3000 }
    );
  }

  carregarPedidos(): void {
    this.carregando = true;
    this.cdr.markForCheck();
    this.pedidoService.getPedidos(this.termoBusca, this.statusFiltro).subscribe({
      next: (dados) => {
        this.pedidos = dados;
        this.carregando = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.pedidos = [];
        this.carregando = false;
        this.cdr.markForCheck();
        this.snackBar.open('Falha ao carregar lista de pedidos da API.', 'Tentar Novamente', {
          duration: 5000
        }).onAction().subscribe(() => this.carregarPedidos());
      }
    });
  }

  onFiltroChange(): void {
    this.carregarPedidos();
  }

  mudarStatus(pedido: Pedido, novoStatus: StatusPedido): void {
    this.pedidoService.atualizarStatus(pedido.id, novoStatus).subscribe({
      next: (atualizado) => {
        pedido.status = atualizado.status;
        if (novoStatus === 'ENTREGUE' || novoStatus === 'CANCELADO') {
          delete this.linksPorPedido[pedido.id];
        }
        this.snackBar.open(`Status do pedido ${pedido.numeroPedido} atualizado para ${novoStatus}.`, 'Ok', {
          duration: 2500
        });
        this.cdr.markForCheck();
      },
      error: () => {
        this.snackBar.open('Erro ao atualizar status do pedido.', 'Fechar', { duration: 3000 });
      }
    });
  }

  iniciarEntregaEGerarLink(pedido: Pedido): void {
    this.rastreamentoService.iniciarEntrega(pedido.id).subscribe({
      next: (res) => {
        pedido.status = res.statusPedido as StatusPedido;
        this.linksPorPedido[pedido.id] = res;
        this.copiarLinkEntregador(pedido, res.tokenEntregador);
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.snackBar.open(
          err?.error?.message || 'Não foi possível iniciar o rastreamento deste pedido.',
          'Fechar',
          { duration: 3500 }
        );
      }
    });
  }

  copiarLinkExistente(pedido: Pedido): void {
    const salvo = this.linksPorPedido[pedido.id];
    if (salvo?.ativo && salvo.tokenEntregador) {
      this.copiarLinkEntregador(pedido, salvo.tokenEntregador);
      return;
    }

    this.rastreamentoService.obterLinkAdmin(pedido.id).subscribe({
      next: (res) => {
        this.linksPorPedido[pedido.id] = res;
        if (res.ativo && res.tokenEntregador) {
          this.copiarLinkEntregador(pedido, res.tokenEntregador);
        } else {
          this.snackBar.open('Este pedido não possui link ativo. Clique em "Iniciar entrega / Gerar link".', 'Ok', {
            duration: 3500
          });
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.snackBar.open('Nenhum rastreamento iniciado ainda. Clique em "Iniciar entrega / Gerar link".', 'Ok', {
          duration: 3500
        });
      }
    });
  }

  montarUrlEntregador(token: string): string {
    const base = resolverOrigemPublicaLink();
    return `${base}/entrega/${token}`;
  }

  abrirMapaLocalizacao(pedido: Pedido): void {
    this.pedidoMapaAberto.set(pedido);
  }

  fecharMapaLocalizacao(): void {
    this.pedidoMapaAberto.set(null);
  }

  revogarRastreamento(pedido: Pedido): void {
    this.rastreamentoService.revogarEntrega(pedido.id).subscribe({
      next: () => {
        delete this.linksPorPedido[pedido.id];
        this.snackBar.open(`Rastreamento do pedido ${pedido.numeroPedido} revogado com sucesso.`, 'Ok', {
          duration: 3000
        });
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.snackBar.open(
          err?.error?.message || 'Não foi possível revogar o rastreamento deste pedido.',
          'Fechar',
          { duration: 3000 }
        );
      }
    });
  }

  private copiarLinkEntregador(pedido: Pedido, token: string | null): void {
    if (!token) return;
    const url = this.montarUrlEntregador(token);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(url).then(
        () => {
          this.snackBar.open(`Link do entregador copiado (${pedido.numeroPedido}): ${url}`, 'Ok', {
            duration: 5000
          });
        },
        () => {
          this.snackBar.open(`Link gerado: ${url}`, 'Ok', { duration: 6000 });
        }
      );
    } else {
      this.snackBar.open(`Link gerado: ${url}`, 'Ok', { duration: 6000 });
    }
  }
}
