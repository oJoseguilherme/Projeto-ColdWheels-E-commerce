export const API_BASE_URL = '/api';

const PUBLIC_ORIGIN_STORAGE_KEY = 'coldwheels_public_origin';

export function normalizarOrigemPublica(origem: string): string {
  return origem.trim().replace(/\/+$/, '');
}

export function obterOrigemPublicaSalva(): string {
  if (typeof localStorage === 'undefined') return '';
  return normalizarOrigemPublica(localStorage.getItem(PUBLIC_ORIGIN_STORAGE_KEY) || '');
}

export function salvarOrigemPublica(origem: string): string {
  const limpa = normalizarOrigemPublica(origem);
  if (typeof localStorage !== 'undefined') {
    if (limpa) {
      localStorage.setItem(PUBLIC_ORIGIN_STORAGE_KEY, limpa);
    } else {
      localStorage.removeItem(PUBLIC_ORIGIN_STORAGE_KEY);
    }
  }
  return limpa;
}

export function resolverOrigemPublicaLink(): string {
  const salva = obterOrigemPublicaSalva();
  if (salva) return salva;
  if (typeof window !== 'undefined') {
    return window.location.origin;
  }
  return 'http://localhost:4200';
}
