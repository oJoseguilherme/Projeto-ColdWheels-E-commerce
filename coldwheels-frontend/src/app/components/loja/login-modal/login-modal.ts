import { Component, HostListener, inject } from '@angular/core';
import { AuthUiComponent } from '../../../auth/auth-ui/auth-ui';
import { AuthService } from '../../../auth/auth.service';

@Component({
  selector: 'app-login-modal',
  standalone: true,
  imports: [AuthUiComponent],
  templateUrl: './login-modal.html',
  styleUrl: './login-modal.css'
})
export class LoginModalComponent {
  readonly auth = inject(AuthService);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.auth.modalAberto()) {
      this.auth.fecharModalLogin();
    }
  }
}
