import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-form',
  imports: [RouterLink],
  template: `
    <main style="max-width:48rem;margin:3rem auto;padding:1rem">
      <h1>Acesso de administrador</h1>
      <p>Para liberar o painel a uma conta existente, um administrador de identidade deve
        atribuir o papel ADMIN ao usuário no realm coldwheels do Keycloak.</p>
      <a routerLink="/clientes">Voltar para clientes</a>
    </main>`
})
export class AdminForm {}
