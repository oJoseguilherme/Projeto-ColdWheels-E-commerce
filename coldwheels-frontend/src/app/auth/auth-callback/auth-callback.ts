import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService, GoogleRetorno, GoogleRevisao } from '../auth.service';

@Component({
  selector: 'app-auth-callback',
  imports: [FormsModule, RouterLink],
  template: `
    <main class="shell">
      <div class="painel">
        <p class="marca" aria-label="ColdWheels">COLDWHEELS</p>
        <section class="card" aria-labelledby="titulo-google">
          @if (erro()) {
            <h1 id="titulo-google">Não foi possível concluir com o Google</h1>
            <p role="alert">{{ erro() }}</p>
            <a [routerLink]="fluxo?.vincular ? '/minha-conta/seguranca' : '/entrar'">Voltar</a>
          } @else if (revisao(); as dados) {
            @if (dados.novoCadastro) {
              <h1 id="titulo-google">Crie sua conta ColdWheels</h1>
              <p>Confira como você quer aparecer na loja. Você poderá entrar com o Google nas próximas visitas.</p>
              <form class="cadastro" (ngSubmit)="criarConta()">
                <label for="google-email">E-mail da conta</label>
                <input id="google-email" type="email" [value]="dados.conta" readonly />
                <label for="google-nome">Seu nome</label>
                <input id="google-nome" type="text" name="nomeCadastro" [(ngModel)]="nomeCadastro"
                  autocomplete="name" required maxlength="120" />
                @if (dados.fotoGoogle) {
                  <label class="perfil escolha-foto">
                    <img [src]="dados.fotoGoogle" alt="" referrerpolicy="no-referrer" />
                    <span><strong>Usar minha foto do Google</strong><small>A foto aparecerá no seu perfil na loja.</small></span>
                    <input type="checkbox" name="usarFoto" [(ngModel)]="usarFoto" />
                  </label>
                }
                <div class="acoes">
                  <button type="submit" class="principal" [disabled]="enviando() || !nomeCadastro.trim()">Criar minha conta</button>
                  <button type="button" class="link" [disabled]="enviando()" (click)="cancelar()">Cancelar</button>
                </div>
              </form>
            } @else {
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
            }
          } @else {
            <h1 id="titulo-google">Conferindo sua conta</h1>
            <p role="status">Aguarde a confirmação do Keycloak.</p>
          }
        </section>
      </div>
    </main>
  `,
  styles: [`
    .shell { color-scheme: light; min-height: 100vh; display: grid; place-items: center; padding: 24px;
      background: radial-gradient(ellipse at 15% 5%, #c5e9ff, transparent 52%),
      radial-gradient(ellipse at 90% 100%, #d7e6fc, transparent 55%), #edf5fa; }
    .painel { width: min(100%, 520px); }
    .marca { width: max-content; margin: 0 auto 26px; padding: 9px 17px; color: #07558c; background: #fff;
      border: 1px solid #d6e7f4; border-radius: 50px; font-weight: 800; letter-spacing: .12em; }
    .cadastro { display: grid; gap: 8px; margin-top: 22px; }
    .cadastro label { font-weight: 650; }
    .cadastro input:not([type="checkbox"]) { box-sizing: border-box; width: 100%; min-height: 46px; margin-bottom: 9px;
      border: 1px solid #a9c3d7; border-radius: 10px; padding: 10px 12px; background: #f7fbfe; color: #16334b; font: inherit; }
    .cadastro input[readonly] { background: #edf4f8; }
    .escolha-foto { margin: 3px 0 12px; cursor: pointer; }
    .escolha-foto small { display: block; font-weight: 400; }
    .escolha-foto input { margin-left: auto; width: 20px; height: 20px; accent-color: #07558c; }
    input:focus-visible, button:focus-visible { outline: 2px solid #0874b7; outline-offset: 2px; }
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
  nomeCadastro = '';
  usarFoto = false;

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
      if ('id' in resposta) {
        this.nomeCadastro = resposta.nomeGoogle || resposta.nomeAtual;
        this.revisao.set(resposta);
      } else {
        await this.sair();
      }
    } catch (e) {
      this.mostrarErro(e);
    }
  }

  criarConta(): Promise<void> {
    return this.confirmar(this.usarFoto, this.nomeCadastro.trim());
  }

  async confirmar(usarDadosGoogle: boolean, nomeCadastro?: string): Promise<void> {
    const dados = this.revisao();
    if (!dados || !this.fluxo || this.enviando()) return;
    this.enviando.set(true);
    try {
      await firstValueFrom(this.auth.confirmarPerfilGoogle(dados.id, this.fluxo, usarDadosGoogle, nomeCadastro));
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
