import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { sessaoInterceptor } from './auth.interceptor';
import { API, AuthService } from './auth.service';

describe('Envio de credenciais para a API', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('envia Bearer token somente para a API ColdWheels', () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([sessaoInterceptor])),
        provideHttpClientTesting()
      ]
    });
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpClient);
    const backend = TestBed.inject(HttpTestingController);

    localStorage.setItem('coldwheels_keycloak_session', JSON.stringify({
      accessToken: 'jwt-teste-123',
      refreshToken: 'ref-123',
      sessao: { autenticado: true, nome: 'Admin', email: 'admin@coldwheels.local', roles: ['ADMIN'], cadastroCompleto: true }
    }));
    expect(auth.getAccessToken()).toBe('jwt-teste-123');

    http.get(API + '/carrinhos').subscribe();
    const apiReq = backend.expectOne(API + '/carrinhos');
    expect(apiReq.request.headers.get('Authorization')).toBe('Bearer jwt-teste-123');
    expect(apiReq.request.headers.get('X-ColdWheels-Request')).toBe('1');
    apiReq.flush([]);

    http.get('https://viacep.com.br/ws/77001002/json/').subscribe();
    const cepReq = backend.expectOne('https://viacep.com.br/ws/77001002/json/');
    expect(cepReq.request.headers.has('Authorization')).toBe(false);
    expect(cepReq.request.headers.has('X-ColdWheels-Request')).toBe(false);
    cepReq.flush({});

    backend.verify();
  });
});
