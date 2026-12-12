import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService, inicioDaSessao, Sessao } from './auth.service';

export function destinoPermitido(acesso: string | undefined, sessao: Sessao): true | string {
  const inicio = inicioDaSessao(sessao);
  switch (acesso) {
    case 'conta': return sessao.roles.some(r => r === 'CLIENTE' || r === 'ADMIN') || inicio;
    case 'entrada': return inicio === '/entrar' || inicio;
    case 'cadastro': return inicio === '/completar-cadastro' || inicio;
    case 'catalogo': return inicio === '/catalogo' || inicio === '/admin' || inicio;
    case 'autenticado': return sessao.autenticado || '/entrar';
    case 'negado': return sessao.autenticado || '/entrar';
    default: return inicio === '/admin' || inicio;
  }
}

export const acesso: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.carregar().pipe(map(sessao => {
    const destino = destinoPermitido(route.data['acesso'], sessao);
    return destino === true ? true : router.parseUrl(destino);
  }));
};
