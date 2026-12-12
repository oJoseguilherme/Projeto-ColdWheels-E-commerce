import { gerarSenhaForte } from '../senha-forte';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  Output,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../auth.service';

interface AuthSlideContent {
  imageSrc: string;
  imageAlt: string;
  quoteText: string;
  quoteAuthor: string;
}

interface FlocoNeveAuth {
  id: number;
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  opacity: number;
  blur: number;
}

const SIGN_IN_CONTENT: AuthSlideContent = {
  imageSrc: '/assets/auth-cabin-snow.jpg',
  imageAlt: 'Cabana isométrica coberta de neve com nevasca forte ColdWheels',
  quoteText: 'Bem-vindo de volta, corredor!',
  quoteAuthor: 'ColdWheels Garage'
};

const SIGN_UP_CONTENT: AuthSlideContent = {
  imageSrc: '/assets/auth-cabin-snow.jpg',
  imageAlt: 'Cabana isométrica coberta de neve com nevasca forte ColdWheels',
  quoteText: 'Crie sua conta na ColdWheels',
  quoteAuthor: 'ColdWheels Garage'
};

@Component({
  selector: 'app-auth-ui',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './auth-ui.html',
  styleUrl: './auth-ui.css'
})
export class AuthUiComponent implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  @Input() emModal = false;
  @Input() subtituloCustom = '';
  @Input() set modoInicial(valor: 'login' | 'registro') {
    this.isSignIn.set(valor !== 'registro');
  }
  @Output() fechar = new EventEmitter<void>();
  @Output() autenticado = new EventEmitter<void>();

  readonly isSignIn = signal(true);
  readonly enviando = signal(false);
  readonly entrandoGoogle = signal(false);
  readonly mensagemErro = signal('');
  readonly mensagemInfo = signal('');
  readonly etapa2fa = signal<'login' | 'registro' | null>(null);
  readonly emailMascarado2fa = signal('');
  readonly mostrarSenha = signal(false);
  readonly mostrarConfirmarSenha = signal(false);
  readonly textoDigitado = signal('');

  nome = '';
  email = '';
  senha = '';
  confirmarSenha = '';
  codigo2fa = '';
  emailTocado = false;
  senhaTocada = false;
  confirmarTocado = false;

  readonly conteudoAtual = computed(() =>
    this.isSignIn() ? SIGN_IN_CONTENT : SIGN_UP_CONTENT
  );

  // Flocos do modo Login (mais aparentes, velocidade atual)
  readonly flocosLogin: FlocoNeveAuth[] = Array.from({ length: 70 }, (_, i) => {
    const seed = (i * 37 + 13) % 100;
    const camada = i % 3;
    return {
      id: i,
      left: (i * 19.7 + (seed % 11)) % 100,
      size: camada === 2 ? 9 + (i % 6) : camada === 1 ? 6 + (i % 4) : 4 + (i % 3),
      duration: camada === 2 ? 2.8 + ((i * 7) % 16) * 0.1 : camada === 1 ? 4.0 + ((i * 5) % 18) * 0.12 : 5.6 + ((i * 3) % 20) * 0.15,
      delay: -(((i * 23) % 60) * 0.12),
      drift: (camada === 2 ? 42 : 24) + ((i * 11) % 34) * (i % 2 === 0 ? 1 : -0.65),
      opacity: camada === 2 ? 1 : camada === 1 ? 0.9 : 0.72,
      blur: camada === 0 ? 0.8 : 0
    };
  });

  // Flocos extras para o modo Criar Conta (nevoada bem mais forte e rápida)
  readonly flocosNevoada: FlocoNeveAuth[] = Array.from({ length: 135 }, (_, i) => {
    const seed = (i * 41 + 17) % 100;
    const camada = i % 3;
    return {
      id: 1000 + i,
      left: (i * 13.3 + (seed % 17)) % 100,
      size: camada === 2 ? 10 + (i % 7) : camada === 1 ? 6.5 + (i % 4) : 4 + (i % 3),
      duration: camada === 2 ? 1.35 + ((i * 7) % 10) * 0.08 : camada === 1 ? 1.9 + ((i * 5) % 12) * 0.09 : 2.7 + ((i * 3) % 14) * 0.1,
      delay: -(((i * 19) % 50) * 0.09),
      drift: (camada === 2 ? 115 : 80) + ((i * 13) % 45),
      opacity: camada === 2 ? 1 : camada === 1 ? 0.92 : 0.76,
      blur: camada === 0 ? 1.1 : camada === 1 ? 0.3 : 0
    };
  });

  readonly flocosAtivos = computed(() =>
    this.isSignIn() ? this.flocosLogin : this.flocosNevoada
  );

  private typewriterTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const alvo = this.conteudoAtual().quoteText;
      this.iniciarTypewriter(alvo);
    });
  }

  ngOnDestroy(): void {
    this.limparTimer();
  }

  alternarModo(): void {
    this.isSignIn.update((v) => !v);
    this.etapa2fa.set(null);
    this.codigo2fa = '';
    this.mensagemErro.set('');
    this.mensagemInfo.set('');
    this.mostrarSenha.set(false);
    this.mostrarConfirmarSenha.set(false);
    this.confirmarSenha = '';
    this.emailTocado = false;
    this.senhaTocada = false;
    this.confirmarTocado = false;
  }

  voltarDo2fa(): void {
    this.etapa2fa.set(null);
    this.codigo2fa = '';
    this.mensagemErro.set('');
    this.mensagemInfo.set('');
  }

  reenviarCodigo2fa(): void {
    this.codigo2fa = '';
    this.mensagemErro.set('');
    if (this.etapa2fa() === 'registro') {
      this.registrar();
    } else {
      this.entrar();
    }
  }

  confirmarCodigo2fa(): void {
    const cod = this.codigo2fa.replace(/\D/g, '');
    if (cod.length !== 6) {
      this.mensagemErro.set('Informe o código de 6 dígitos enviado para o seu e-mail.');
      return;
    }
    this.codigo2fa = cod;
    if (this.etapa2fa() === 'registro') {
      this.registrar(cod);
    } else {
      this.entrar(cod);
    }
  }

  sugerirSenha(): void {
    this.senha = gerarSenhaForte();
    this.confirmarSenha = this.senha;
    this.senhaTocada = true;
    this.confirmarTocado = true;
    this.mostrarSenha.set(false);
    this.mostrarConfirmarSenha.set(false);
    this.mensagemErro.set('');
    this.mensagemInfo.set('Senha forte preenchida nos dois campos.');
  }

  alternarVisibilidadeSenha(): void {
    this.mostrarSenha.update((v) => !v);
  }

  alternarVisibilidadeConfirmar(): void {
    this.mostrarConfirmarSenha.update((v) => !v);
  }

  emailValido(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(this.email.trim());
  }

  reqMin8(): boolean {
    return this.senha.length >= 8;
  }

  reqMaiuscula(): boolean {
    return /[A-Z]/.test(this.senha);
  }

  reqMinuscula(): boolean {
    return /[a-z]/.test(this.senha);
  }

  reqNumero(): boolean {
    return /\d/.test(this.senha);
  }

  senhaForteValida(): boolean {
    return this.reqMin8() && this.reqMaiuscula() && this.reqMinuscula() && this.reqNumero();
  }

  forcaSenha(): { nivel: number; label: string; classe: string } {
    let pontos = 0;
    if (this.reqMin8()) pontos++;
    if (this.reqMaiuscula()) pontos++;
    if (this.reqMinuscula()) pontos++;
    if (this.reqNumero()) pontos++;
    if (pontos <= 2) return { nivel: pontos, label: 'Fraca', classe: 'weak' };
    if (pontos === 3) return { nivel: pontos, label: 'Média', classe: 'medium' };
    return { nivel: pontos, label: 'Forte', classe: 'strong' };
  }

  senhasConferem(): boolean {
    return this.confirmarSenha.length > 0 && this.senha === this.confirmarSenha;
  }

  async entrarComGoogle(): Promise<void> {
    this.mensagemErro.set('');
    this.entrandoGoogle.set(true);
    try {
      await this.auth.iniciarLoginGoogle();
    } catch (err: unknown) {
      this.entrandoGoogle.set(false);
      const httpErr = err as HttpErrorResponse;
      this.mensagemErro.set(
        httpErr?.error?.message ||
          (err instanceof Error ? err.message : 'Não foi possível iniciar o login com o Google.')
      );
    }
  }

  entrar(codigo?: string): void {
    const emailLimpo = this.email.trim();
    if (!emailLimpo || !this.senha.trim()) {
      this.mensagemErro.set('Informe seu e-mail e sua senha.');
      return;
    }

    this.mensagemErro.set('');
    this.mensagemInfo.set('');
    this.enviando.set(true);

    this.auth.login(emailLimpo, this.senha, codigo).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if ('requer2fa' in res && res.requer2fa) {
          this.etapa2fa.set('login');
          this.emailMascarado2fa.set(res.emailMascarado);
          this.mensagemInfo.set(res.mensagem);
          return;
        }
        if ('accessToken' in res) {
          this.senha = '';
          this.codigo2fa = '';
          this.etapa2fa.set(null);
          this.autenticado.emit();
          if (!this.emModal) {
            const retorno = this.auth.consumirUrlRetorno();
            const destino = res.sessao.roles.includes('ADMIN') ? '/admin' : (retorno || '/');
            void this.router.navigateByUrl(destino);
          }
        }
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensagemErro.set(err.error?.erro || err.error?.message || 'E-mail ou senha inválidos.');
      }
    });
  }

  registrar(codigo?: string): void {
    const nomeLimpo = this.nome.trim();
    const emailLimpo = this.email.trim();
    this.emailTocado = true;
    this.senhaTocada = true;
    this.confirmarTocado = true;

    if (!nomeLimpo || !emailLimpo || !this.senha.trim()) {
      this.mensagemErro.set('Preencha nome completo, e-mail e senha.');
      return;
    }
    if (!this.emailValido()) {
      this.mensagemErro.set('Informe um endereço de e-mail válido (ex.: nome@dominio.com).');
      return;
    }
    if (!this.senhaForteValida()) {
      this.mensagemErro.set('Sua senha precisa ter no mínimo 8 caracteres, letra maiúscula, minúscula e número.');
      return;
    }
    if (this.senha !== this.confirmarSenha) {
      this.mensagemErro.set('As senhas informadas não conferem.');
      return;
    }

    this.mensagemErro.set('');
    this.mensagemInfo.set('');
    this.enviando.set(true);

    this.auth.registrar(nomeLimpo, emailLimpo, this.senha, codigo).subscribe({
      next: (res) => {
        this.enviando.set(false);
        if ('requer2fa' in res && res.requer2fa) {
          this.etapa2fa.set('registro');
          this.emailMascarado2fa.set(res.emailMascarado);
          this.mensagemInfo.set(res.mensagem);
          return;
        }
        this.senha = '';
        this.confirmarSenha = '';
        this.codigo2fa = '';
        this.etapa2fa.set(null);
        this.autenticado.emit();
        if (!this.emModal) {
          const retorno = this.auth.consumirUrlRetorno();
          void this.router.navigateByUrl(retorno || '/');
        }
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensagemErro.set(err.error?.erro || err.error?.message || 'Não foi possível criar sua conta.');
      }
    });
  }

  private iniciarTypewriter(texto: string): void {
    this.limparTimer();
    this.textoDigitado.set('');
    let indice = 0;

    const digitarProximo = () => {
      if (indice < texto.length) {
        indice += 1;
        this.textoDigitado.set(texto.slice(0, indice));
        this.typewriterTimer = setTimeout(digitarProximo, 50);
      }
    };

    this.typewriterTimer = setTimeout(digitarProximo, 80);
  }

  private limparTimer(): void {
    if (this.typewriterTimer !== null) {
      clearTimeout(this.typewriterTimer);
      this.typewriterTimer = null;
    }
  }
}
