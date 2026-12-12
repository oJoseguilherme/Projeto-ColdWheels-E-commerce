import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService, GoogleRetorno, GoogleRevisao } from '../auth.service';

@Component({
  selector: 'app-auth-callback',
  imports: [RouterLink],
  template: `
    <main class="shell">
      <section class="card" aria-labelledby="titulo-google">
        @if (erro()) {
          <h1 id="titulo-google">Não foi possível concluir com o Google</h1>
          <p role="alert">{{ erro() }}</p>
          <a [routerLink]="fluxo?.vincular ? '/minha-conta/seguranca' : '/entrar'">Voltar</a>
        } @else if (revisao(); as dados) {
          <h1 id="titulo-google">Quais dados quer usar?</h1>
          <p>Conta ColdWheels <strong>{{ dados.conta }}</strong></p>
          <p>Você pode manter seus dados atuais ou usar o nome e a foto do Google na loja. A escolha não altera seu e-mail, seus pedidos ou endereços.</p>
          <div class="perfis">
            <div class="perfil">
              @if (dados.fotoAtual) {
                <img [src]="dados.fotoAtual" alt="Foto atual" referrerpolicy="no-referrer" />
              }
              <div><strong>Dados atuais</strong><span>{{ dados.nomeAtual }}</span></div>
            </div>
            <div class="perfil">
              @if (dados.fotoGoogle) {
                <img [src]="dados.fotoGoogle" alt="Foto do Google" referrerpolicy="no-referrer" />
              }
              <div><strong>Google</strong><span>{{ dados.nomeGoogle || 'Sem nome disponível' }}</span></div>
            </div>
          </div>
          <div class="acoes">
            @if (dados.nomeGoogle || dados.fotoGoogle) {
              <button type="button" class="principal" [disabled]="enviando()" (click)="confirmar(true)">Usar dados do Google</button>
            }
            <button type="button" [disabled]="enviando()" (click)="confirmar(false)">Manter dados atuais</button>
            @if (!fluxo?.vincular) {
              <button type="button" class="link" [disabled]="enviando()" (click)="cancelar()">Voltar sem entrar</button>
            }
          </div>
        } @else {
          <h1 id="titulo-google">Conferindo sua conta</h1>
          <p role="status">Aguarde a confirmação do Keycloak.</p>
        }
      </section>
    </main>
  `,
  styles: [`
    .shell { min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #f4f7fa; }
    .card { width: min(100%, 520px); box-sizing: border-box; border-radius: 20px; border: 1px solid #d4e2ee;
      background: #fff; color: #152c42; padding: clamp(24px, 6vw, 40px); box-shadow: 0 16px 60px #122b4914; }
    h1 { font-size: 1.65rem; margin: 0 0 14px; }
    p { line-height: 1.5; overflow-wrap: anywhere; }
    .perfis { display: grid; gap: 10px; margin-block: 22px; }
    .perfil { padding: 12px; background: #f3f8fc; border-radius: 12px; display: flex; align-items: center; gap: 14px; }
    .perfil img { width: 46px; height: 46px; object-fit: cover; border-radius: 50%; }
    .perfil span { display: block; color: #41576a; margin-top: 3px; }
    .acoes { display: flex; flex-wrap: wrap; gap: 10px; }
    button { padding: 10px 14px; border: 1px solid #a9c1d6; border-radius: 9px; background: white; color: #143b5b;
      font: inherit; font-weight: 600; cursor: pointer; }
    .principal { background: #07558c; color: white; border-color: #07558c; }
    .link { border-color: transparent; }
    button:disabled { opacity: .6; cursor: wait; }
    [role="alert"] { color: #a12838; }
  `]
})
export class AuthCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  readonly revisao = signal<GoogleRevisao | null>(null);
  readonly erro = signal('');
  readonly enviando = signal(false);
  fluxo?: GoogleRetorno;

  async ngOnInit(): Promise<void> {
    const params = this.route.snapshot.queryParamMap;
    // Retira o código da URL antes de exibir o perfil.
    window.history.replaceState(window.history.state, '', window.location.pathname);
    try {
      this.fluxo = this.auth.receberRetornoGoogle(params.get('state'));
      const code = params.get('code');
      if (!code || params.has('error')
          || (this.fluxo.vincular && params.get('kc_action_status')?.toLowerCase() !== 'success')) {
        throw new Error('A autorização ou o vínculo foi cancelado. Você pode tentar novamente.');
      }
      if (this.fluxo.vincular) await firstValueFrom(this.auth.carregar());
      const resposta = await firstValueFrom(this.auth.concluirLoginGoogle(code, this.fluxo));
      if ('id' in resposta) this.revisao.set(resposta);
      else await this.sair();
    } catch (e) {
      this.mostrarErro(e);
    }
  }

  async confirmar(usarDadosGoogle: boolean): Promise<void> {
    const dados = this.revisao();
    if (!dados || !this.fluxo || this.enviando()) return;
    this.enviando.set(true);
    try {
      await firstValueFrom(this.auth.confirmarPerfilGoogle(dados.id, this.fluxo, usarDadosGoogle));
      await this.sair();
    } catch (e) {
      this.mostrarErro(e);
    } finally {
      this.enviando.set(false);
    }
  }

  async cancelar(): Promise<void> {
    const dados = this.revisao();
    if (!dados || !this.fluxo || this.enviando()) return;
    this.enviando.set(true);
    try {
      await firstValueFrom(this.auth.cancelarPerfilGoogle(dados.id, this.fluxo));
      await this.router.navigateByUrl('/entrar', { replaceUrl: true });
    } catch (e) {
      this.mostrarErro(e);
    } finally {
      this.enviando.set(false);
    }
  }

  private sair(): Promise<boolean> {
    this.auth.consumirUrlRetorno();
    const retorno = this.fluxo?.retorno;
    return this.router.navigateByUrl(retorno?.startsWith('/') && !retorno.startsWith('//') ? retorno : '/', { replaceUrl: true });
  }

  private mostrarErro(erro: unknown): void {
    const mensagem = erro instanceof HttpErrorResponse ? erro.error?.message : erro instanceof Error ? erro.message : null;
    this.erro.set(mensagem || 'Falha ao concluir a operação com o Google.');
  }
}
