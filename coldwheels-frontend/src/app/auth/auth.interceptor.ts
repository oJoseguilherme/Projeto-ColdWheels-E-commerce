import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API, AuthService, visitante } from './auth.service';

export const sessaoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API + '/')) return next(req);
  const auth = inject(AuthService);
  const router = inject(Router);
  const apiRequest = req.clone({
    withCredentials: true,
    setHeaders: { 'X-ColdWheels-Request': '1', 'X-Requested-With': 'XMLHttpRequest' }
  });
  return next(apiRequest).pipe(catchError((error: HttpErrorResponse) => {
    if (req.url !== API + '/auth/me') {
      if (error.status === 401) {
        auth.sessao.set(visitante);
        void router.navigateByUrl('/entrar');
      } else if (error.status === 403) {
        void router.navigateByUrl('/sem-acesso');
      }
    }
    return throwError(() => error);
  }));
};
