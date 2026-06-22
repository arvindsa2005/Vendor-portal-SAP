import { Component, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit {
  form: FormGroup;
  loading      = signal(false);
  transitioning = signal(false);
  showConfirm  = signal(false);
  showPw1      = signal(false);
  showPw2      = signal(false);
  alertKind    = signal<'error'|'success'|'info'|'warning'|null>(null);
  alertText    = signal('');

  constructor(
    private fb: FormBuilder,
    private api: ApiService,
    private auth: AuthService,
    private router: Router
  ) {
    this.form = this.fb.group({
      vendorId:  ['', Validators.required],
      password:  ['', Validators.required],
      confirmPw: ['']
    });
  }

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) this.router.navigate(['/dashboard']);
  }

  togglePw1() { this.showPw1.set(!this.showPw1()); }
  togglePw2() { this.showPw2.set(!this.showPw2()); }

  private setAlert(kind: 'error'|'success'|'info'|'warning', text: string) {
    this.alertKind.set(kind); this.alertText.set(text);
  }

  onSubmit(): void {
    if (this.form.invalid || this.loading() || this.transitioning()) return;
    const { vendorId, password, confirmPw } = this.form.value;
    this.alertKind.set(null);
    this.loading.set(true);

    this.api.login({
      IvLifnr:    vendorId.trim(),
      IvPassword: password,
      IvConfirmPw: this.showConfirm() ? (confirmPw ?? '') : ''
    }).subscribe({
      next: (resp) => {
        this.loading.set(false);
        const status  = resp?.d?.EvStatus ?? '';
        const message = resp?.d?.EvMessage ?? '';
        switch (status) {
          case 'S':
            this.setAlert('success', message || 'Login successful!');
            this.auth.setSession(vendorId.trim());
            // Show transition animation then navigate
            this.transitioning.set(true);
            setTimeout(() => this.router.navigate(['/dashboard']), 900);
            break;
          case 'E':
            this.showConfirm.set(true);
            this.form.get('confirmPw')?.setValidators([Validators.required]);
            this.form.get('confirmPw')?.updateValueAndValidity();
            this.setAlert('info', 'First-time login detected. Please set a password for your account.');
            break;
          case 'N':
            this.setAlert('error', 'Vendor ID not found in the system. Please verify your ID.');
            break;
          case 'M':
            this.setAlert('warning', 'Passwords do not match. Please re-enter and confirm.');
            break;
          case 'W':
            this.setAlert('error', 'Incorrect password. Please try again.');
            break;
          default:
            this.setAlert('error', message || 'An unexpected error occurred. Please try again.');
        }
      },
      error: (err) => {
        this.loading.set(false);
        this.setAlert('error', 'Connection error. Check your network and try again.');
        console.error('Login error:', err);
      }
    });
  }
}
