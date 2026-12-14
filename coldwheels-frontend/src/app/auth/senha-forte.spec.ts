import { describe, expect, it } from 'vitest';
import { gerarSenhaForte } from './senha-forte';

describe('Sugestão de senha', () => {
  it('gera senhas longas que atendem à política do cadastro', () => {
    const senhas = Array.from({ length: 10 }, gerarSenhaForte);
    expect(new Set(senhas).size).toBe(senhas.length);
    for (const senha of senhas) {
      expect(senha).toMatch(/^(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!@])[A-Za-z0-9!@]{20}$/);
    }
  });
});
