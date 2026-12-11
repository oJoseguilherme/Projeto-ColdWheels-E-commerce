import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API, AuthService } from './auth.service';

export const sessaoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API + '/')) return next(req);

  const ehRotaEntregador = req.url.startsWith(API + '/rastreamento/entregador/');
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = ehRotaEntregador ? null : auth.getAccessToken();

  const headers: Record<string, string> = {
    'X-ColdWheels-Request': '1',
    'X-Requested-With': 'XMLHttpRequest'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const apiRequest = req.clone({ setHeaders: headers });

  return next(apiRequest).pipe(
    catchError((error: HttpErrorResponse) => {
      const ehAuthPublico =
        ehRotaEntregador ||
        req.url === API + '/auth/me' ||
        req.url === API + '/auth/login' ||
        req.url === API + '/auth/registrar' ||
        req.url.startsWith(API + '/auth/google/');

      if (!ehAuthPublico) {
        if (error.status === 401) {
          auth.limparSessaoLocal();
          const urlAtual = router.url.split('?')[0];
          if (urlAtual !== '/' && urlAtual !== '') {
            void router.navigateByUrl('/entrar');
          }
        } else if (error.status === 403) {
          void router.navigateByUrl('/sem-acesso');
        }
      }
      return throwError(() => error);
    })
  );
};
