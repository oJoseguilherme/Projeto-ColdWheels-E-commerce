import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { API } from './auth.service';
import { sessaoInterceptor } from './auth.interceptor';

describe('Credenciais da sessão', () => {
  it('envia o cookie e o cabeçalho de proteção somente para a API ColdWheels', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([sessaoInterceptor])),
        provideHttpClientTesting(), provideRouter([])]
    });
    const http = TestBed.inject(HttpClient);
    const controle = TestBed.inject(HttpTestingController);
    const chamadas = [
      {url: API + '/carrinhos', interna: true},
      {url: 'https://viacep.com.br/ws/77000000/json/', interna: false},
      {url: 'http://localhost:8080.exemplo.org/produtos', interna: false}
    ];
    for (const chamada of chamadas) {
      http.get(chamada.url).subscribe();
      const req = controle.expectOne(chamada.url);
      expect(req.request.withCredentials).toBe(chamada.interna);
      expect(req.request.headers.has('X-ColdWheels-Request')).toBe(chamada.interna);
      req.flush([]);
    }
    controle.verify();
  });
});
