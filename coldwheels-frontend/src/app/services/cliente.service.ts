import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import {
  Cliente,
  ClienteRequest,
  ClienteResumo
} from '../models/cliente.model';

export interface ContaPendente { id: string; nome: string; email: string; }

@Injectable({
  providedIn: 'root'
})
export class ClienteService {

  private readonly apiUrl = '/api/clientes';

  constructor(private readonly http: HttpClient) {}

  findAll(): Observable<ClienteResumo[]> {
    return this.http.get<ClienteResumo[]>(this.apiUrl);
  }

  contasPendentes(): Observable<ContaPendente[]> {
    return this.http.get<ContaPendente[]>(`${this.apiUrl}/contas-pendentes`);
  }

  findById(id: number): Observable<Cliente> {
    return this.http.get<Cliente>(`${this.apiUrl}/${id}`);
  }

  create(cliente: ClienteRequest): Observable<Cliente> {
    return this.http.post<Cliente>(this.apiUrl, cliente);
  }

  update(id: number, cliente: ClienteRequest): Observable<Cliente> {
    return this.http.put<Cliente>(`${this.apiUrl}/${id}`, cliente);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
