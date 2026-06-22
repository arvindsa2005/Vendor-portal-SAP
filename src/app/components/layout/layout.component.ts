import { Component, OnInit, signal, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { AuthService } from '../../services/auth.service';
import { ApiService } from '../../services/api.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet],
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss']
})
export class LayoutComponent implements OnInit {
  vendorId    = signal('');
  vendorName  = signal('Vendor');
  initials    = signal('V');
  pageTitle   = signal('Dashboard');
  breadcrumb  = signal('Home / Dashboard');
  isActive    = signal('dashboard');

  // Desktop: collapsed = icon-only sidebar
  // Mobile: open = sidebar slides in
  sidebarCollapsed = signal(false);
  sidebarOpen      = signal(false);
  isMobile         = signal(false);

  constructor(
    public auth: AuthService,
    private api: ApiService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.checkMobile();
    const vid = this.auth.getVendorId();
    this.vendorId.set(vid);
    this.setNameDisplay(this.auth.getVendorName() || vid);
    this.updateTitle(this.router.url);

    if (vid) {
      this.api.getProfile(vid).subscribe({
        next: (resp) => {
          const name = resp?.d?.EsProfile?.VendorName?.trim() || '';
          if (name) { this.setNameDisplay(name); this.auth.updateVendorName(name); }
        },
        error: () => {}
      });
    }

    this.router.events.pipe(
      filter(e => e instanceof NavigationEnd)
    ).subscribe((e: any) => {
      this.updateTitle(e.url);
      // Close mobile sidebar on navigation
      if (this.isMobile()) this.sidebarOpen.set(false);
    });
  }

  @HostListener('window:resize')
  checkMobile(): void {
    this.isMobile.set(window.innerWidth <= 900);
    if (!this.isMobile()) this.sidebarOpen.set(false);
  }

  private setNameDisplay(name: string): void {
    this.vendorName.set(name);
    const parts = name.trim().split(/\s+/);
    this.initials.set(
      parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : name.charAt(0).toUpperCase()
    );
  }

  private updateTitle(url: string): void {
    if (url.includes('profile')) {
      this.pageTitle.set('Vendor Profile');
      this.breadcrumb.set('Home / Profile');
      this.isActive.set('profile');
    } else if (url.includes('financial')) {
      this.pageTitle.set('Financial Sheet');
      this.breadcrumb.set('Home / Financial');
      this.isActive.set('financial');
    } else if (url.includes('section=rfq')) {
      this.pageTitle.set('Request for Quotation');
      this.breadcrumb.set('Home / Dashboard / RFQ');
      this.isActive.set('rfq');
    } else if (url.includes('section=po')) {
      this.pageTitle.set('Purchase Orders');
      this.breadcrumb.set('Home / Dashboard / Purchase Orders');
      this.isActive.set('po');
    } else if (url.includes('section=gr')) {
      this.pageTitle.set('Goods Receipt');
      this.breadcrumb.set('Home / Dashboard / Goods Receipt');
      this.isActive.set('gr');
    } else {
      this.pageTitle.set('Dashboard');
      this.breadcrumb.set('Home / Dashboard');
      this.isActive.set('dashboard');
    }
  }

  toggleSidebar(): void {
    if (this.isMobile()) {
      // Mobile: slide in/out
      this.sidebarOpen.set(!this.sidebarOpen());
    } else {
      // Desktop: collapse to icons / expand
      this.sidebarCollapsed.set(!this.sidebarCollapsed());
    }
  }

  navTo(path: string): void {
    this.router.navigate([path]);
    if (this.isMobile()) this.sidebarOpen.set(false);
  }

  navToSection(section: 'rfq' | 'po' | 'gr'): void {
    this.router.navigate(['/dashboard'], { queryParams: { section } });
    if (this.isMobile()) this.sidebarOpen.set(false);
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  closeMobileSidebar(): void {
    this.sidebarOpen.set(false);
  }
}
