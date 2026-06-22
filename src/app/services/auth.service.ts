import { Injectable } from '@angular/core';
import { SessionData } from '../models/vendor.models';

const SESSION_KEY = 'vp_session';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private session: SessionData | null = null;

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (raw) this.session = JSON.parse(raw);
    } catch {
      this.session = null;
    }
  }

  isLoggedIn(): boolean {
    return !!this.session?.vendorId;
  }

  getVendorId(): string {
    return this.session?.vendorId ?? '';
  }

  getVendorName(): string {
    return this.session?.vendorName ?? '';
  }

  setSession(vendorId: string, vendorName?: string): void {
    this.session = { vendorId, vendorName, loggedInAt: Date.now() };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(this.session));
  }

  updateVendorName(name: string): void {
    if (this.session) {
      this.session.vendorName = name;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(this.session));
    }
  }

  logout(): void {
    this.session = null;
    sessionStorage.removeItem(SESSION_KEY);
  }

  /** Returns the vendor ID zero-padded to 10 digits */
  getPaddedVendorId(): string {
    return this.getVendorId().padStart(10, '0');
  }
}
