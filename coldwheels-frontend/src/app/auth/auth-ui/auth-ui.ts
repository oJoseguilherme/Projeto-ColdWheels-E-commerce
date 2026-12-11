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

const SIGN_IN_CONTENT: AuthSlideContent = {
  imageSrc: '/assets/showcase/carro-porsche.png',
  imageAlt: 'Miniatura die-cast Porsche em destaque no showroom ColdWheels',
  quoteText: 'Bem-vindo de volta! Sua coleção de alta velocidade continua aqui.',
  quoteAuthor: 'ColdWheels Garage'
};

const SIGN_UP_CONTENT: AuthSlideContent = {
  imageSrc: '/assets/showcase/pista-loop.png',
  imageAlt: 'Pista com loop radical ColdWheels',
  quoteText: 'Crie sua conta. Uma nova pista de colecionáveis espera por você.',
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
  @Output() fechar = new EventEmitter<void>();
  @Output() autenticado = new EventEmitter<void>();

  readonly isSignIn = signal(true);
  readonly enviando = signal(false);
  readonly mensagemErro = signal('');
  readonly mostrarSenha = signal(false);
  readonly textoDigitado = signal('');

  nome = '';
  email = '';
  senha = '';

  readonly conteudoAtual = computed(() =>
    this.isSignIn() ? SIGN_IN_CONTENT : SIGN_UP_CONTENT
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
    this.mensagemErro.set('');
    this.mostrarSenha.set(false);
  }

  alternarVisibilidadeSenha(): void {
    this.mostrarSenha.update((v) => !v);
  }

  entrar(): void {
    const emailLimpo = this.email.trim();
    if (!emailLimpo || !this.senha.trim()) {
      this.mensagemErro.set('Informe seu e-mail e sua senha.');
      return;
    }

    this.mensagemErro.set('');
    this.enviando.set(true);

    this.auth.login(emailLimpo, this.senha).subscribe({
      next: (res) => {
        this.enviando.set(false);
        this.senha = '';
        this.autenticado.emit();
        if (!this.emModal) {
          const retorno = this.auth.consumirUrlRetorno();
          const destino = res.sessao.roles.includes('ADMIN') ? '/admin' : (retorno || '/');
          void this.router.navigateByUrl(destino);
        }
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensagemErro.set(err.error?.message || 'E-mail ou senha inválidos.');
      }
    });
  }

  registrar(): void {
    const nomeLimpo = this.nome.trim();
    const emailLimpo = this.email.trim();

    if (!nomeLimpo || !emailLimpo || !this.senha.trim()) {
      this.mensagemErro.set('Preencha nome completo, e-mail e senha.');
      return;
    }
    if (this.senha.length < 6) {
      this.mensagemErro.set('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    this.mensagemErro.set('');
    this.enviando.set(true);

    this.auth.registrar(nomeLimpo, emailLimpo, this.senha).subscribe({
      next: () => {
        this.enviando.set(false);
        this.senha = '';
        this.autenticado.emit();
        if (!this.emModal) {
          const retorno = this.auth.consumirUrlRetorno();
          void this.router.navigateByUrl(retorno || '/');
        }
      },
      error: (err: HttpErrorResponse) => {
        this.enviando.set(false);
        this.mensagemErro.set(err.error?.message || 'Não foi possível criar sua conta.');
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
