import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { VendorProfile } from '../../models/vendor.models';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.scss']
})
export class ProfileComponent implements OnInit {
  loading  = signal(true);
  error    = signal('');
  profile  = signal<VendorProfile | null>(null);
  initials = signal('V');
  status   = signal<'active'|'inactive'>('active');

  constructor(private api: ApiService, private auth: AuthService) {}

  ngOnInit(): void {
    const vendorId = this.auth.getVendorId();
    this.api.getProfile(vendorId).subscribe({
      next: (resp) => {
        const p = resp?.d?.EsProfile;
        if (p) {
          const prof: VendorProfile = {
            VendorId:    resp.d.IvLifnr || vendorId,
            VendorName:  p.VendorName  || '—',
            City:        p.City        || '—',
            Country:     p.Country     || '—',
            CompanyCode: p.CompanyCode || '—',
          };
          this.profile.set(prof);
          this.auth.updateVendorName(prof.VendorName);
          // Compute initials
          const parts = prof.VendorName.trim().split(/\s+/);
          this.initials.set(
            parts.length >= 2
              ? (parts[0][0] + parts[parts.length-1][0]).toUpperCase()
              : prof.VendorName.charAt(0).toUpperCase()
          );
        }
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load vendor profile. Please try again.');
        this.loading.set(false);
      }
    });
  }

  get countryName(): string {
    const codes: Record<string, string> = {
      IN: 'India', US: 'United States', DE: 'Germany', GB: 'United Kingdom',
      AU: 'Australia', SG: 'Singapore', AE: 'UAE', CN: 'China', JP: 'Japan'
    };
    return codes[this.profile()?.Country ?? ''] ?? (this.profile()?.Country || '—');
  }

  stripLeadingZeros(value: string | null | undefined): string {
    if (!value) return '—';
    const cleaned = value.replace(/^0+(?=\d)/, '');
    return cleaned || '0';
  }

  get vendorIdDisplay(): string {
    return this.stripLeadingZeros(this.auth.getVendorId());
  }
}
