// 64 caracteres. Cada índice recebe exatamente a mesma quantidade de valores possíveis.
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@';

export function gerarSenhaForte(): string {
  let senha: string;
  do {
    const bytes = crypto.getRandomValues(new Uint8Array(20));
    senha = Array.from(bytes, byte => ALFABETO[byte % ALFABETO.length]).join('');
  } while (!/[A-Z]/.test(senha) || !/[a-z]/.test(senha) || !/[0-9]/.test(senha) || !/[!@]/.test(senha));
  return senha;
}
