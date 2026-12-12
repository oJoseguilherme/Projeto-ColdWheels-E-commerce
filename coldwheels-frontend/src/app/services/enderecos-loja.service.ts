import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import type { EnderecoCliente } from './store-consumer.service';

type Dados = Omit<EnderecoCliente, 'id' | 'padrao'>;
interface Registro { id: string; dados: Dados; padrao: boolean }

@Injectable()
export class EnderecosLojaService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly url = '/api/minha-conta/enderecos';
  private readonly lista = signal<{ titular?: string; itens: EnderecoCliente[] }>({ itens: [] });
  readonly itens = computed(() => this.auth.sessao().subject === this.lista().titular ? this.lista().itens : []);

  async carregar(): Promise<void> {
    const titular = this.auth.sessao().subject;
    const registros = await firstValueFrom(this.http.get<Registro[]>(this.url));
    if (titular !== this.auth.sessao().subject) return;
    this.lista.set({ titular, itens: registros.map(r => ({ ...r.dados, id: r.id, padrao: r.padrao })) });
  }

  async salvar(endereco: Omit<EnderecoCliente, 'id'>, id?: string): Promise<EnderecoCliente> {
    const titular = this.auth.sessao().subject;
    const { padrao, ...dados } = endereco;
    const body = { dados, padrao };
    const r = await firstValueFrom(id ? this.http.put<Registro>(this.url + '/' + id, body)
                                     : this.http.post<Registro>(this.url, body));
    if (titular !== this.auth.sessao().subject) throw new Error('A conta ativa mudou.');
    await this.carregar();
    if (titular !== this.auth.sessao().subject) throw new Error('A conta ativa mudou.');
    return { ...r.dados, padrao: r.padrao, id: r.id };
  }

  async definirPadrao(id: string): Promise<void> {
    await firstValueFrom(this.http.put(this.url + '/' + id + '/padrao', {}));
    await this.carregar();
  }

  async remover(id: string): Promise<void> {
    await firstValueFrom(this.http.delete(this.url + '/' + id));
    await this.carregar();
  }
}
