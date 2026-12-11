import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { API, AuthService } from './auth.service';

export const sessaoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API + '/')) return next(req);

  const ehRotaEntregador = req.url.startsWith(API + '/rastreamento/entregador/');
  const ehRefreshOuLogout = req.url === API + '/auth/refresh' || req.url === API + '/auth/logout';
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = ehRotaEntregador || ehRefreshOuLogout ? null : auth.getAccessToken();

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
        ehRefreshOuLogout ||
        req.url === API + '/auth/me' ||
        req.url === API + '/auth/login' ||
        req.url === API + '/auth/registrar' ||
        req.url.startsWith(API + '/auth/google/');

      if (!ehAuthPublico) {
        if (error.status === 401) {
          const jaRetentou = req.headers.has('X-ColdWheels-Retry');
          if (!jaRetentou && auth.getRefreshToken()) {
            return auth.renovarSessao().pipe(
              switchMap((res) => {
                if (res?.accessToken) {
                  const retryReq = req.clone({
                    setHeaders: {
                      ...headers,
                      Authorization: `Bearer ${res.accessToken}`,
                      'X-ColdWheels-Retry': '1'
                    }
                  });
                  return next(retryReq);
                }
                const urlAtual = router.url.split('?')[0];
                if (urlAtual !== '/' && urlAtual !== '') {
                  void router.navigateByUrl('/entrar');
                }
                return throwError(() => error);
              })
            );
          }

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
