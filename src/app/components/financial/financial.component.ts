import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, fmtDate } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { FinanceItem, MemoItem } from '../../models/vendor.models';
import { forkJoin } from 'rxjs';

type SortDir = 'asc' | 'desc';

@Component({
  selector: 'app-financial',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './financial.component.html',
  styleUrls: ['./financial.component.scss']
})
export class FinancialComponent implements OnInit {
  loading  = signal(true);
  error    = signal('');
  fmt      = fmtDate;
  Math     = Math;

  finAll: FinanceItem[] = [];
  memoAll: MemoItem[] = [];

  // Active Tab
  currentTab: 'invoice' | 'aging' | 'memo' = 'invoice';

  // Filters - Invoices
  search   = '';
  sortCol  = 'Bldat';
  sortDir: SortDir = 'desc';
  page     = 1;
  pageSize = 10;
  dateFrom = '';
  dateTo   = '';

  // Filters - Memos
  memoSearch = '';
  memoSortCol = 'Bldat';
  memoSortDir: SortDir = 'desc';
  memoPage = 1;
  memoPageSize = 10;

  // PDF download loading state per row (key = Belnr-Gjahr)
  pdfLoading: Record<string, boolean> = {};
  pdfError:   Record<string, string>  = {};

  constructor(private api: ApiService, private auth: AuthService) {}

  ngOnInit(): void {
    const vid = this.auth.getVendorId();
    forkJoin({
      invoices: this.api.getFinanceList(vid),
      memos: this.api.getMemoList(vid)
    }).subscribe({
      next: (res) => {
        this.finAll = res.invoices;
        this.memoAll = res.memos;
        this.loading.set(false);
      },
      error: () => {
        this.error.set('Failed to load financial data.');
        this.loading.set(false);
      }
    });
  }

  // ── Summary cards ────────────────────────────────────────────
  get totalRecords()  { return this.finAll.length; }
  get totalAmount()   { return this.finAll.reduce((s, f) => s + (+f.Dmbtr || 0), 0); }
  get currency()      { return this.finAll[0]?.Waers ?? 'INR'; }
  get overdueCount()  { return this.finAll.filter(f => +(f.Aging ?? 0) > 30).length; }

  // ── Date range helper ────────────────────────────────────────
  private inRange(d: Date | undefined, from: string, to: string): boolean {
    if (!from && !to) return true;
    if (!d) return false;
    const ts = d.getTime();
    if (from && ts < new Date(from).getTime()) return false;
    if (to   && ts > new Date(to).getTime() + 86399999) return false;
    return true;
  }

  // ── Filtered & Sorted (Invoices) ─────────────────────────────
  get finFiltered(): FinanceItem[] {
    let data = this.finAll.filter(f => {
      if (!this.inRange(f.bldatParsed, this.dateFrom, this.dateTo)) return false;
      if (this.search) {
        const s = this.search.toLowerCase();
        return [f.Belnr, f.Gjahr, f.Lifnr, f.Waers].join(' ').toLowerCase().includes(s);
      }
      return true;
    });

    return [...data].sort((a, b) => {
      let va: any = (a as any)[this.sortCol] ?? '';
      let vb: any = (b as any)[this.sortCol] ?? '';
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      const c = va < vb ? -1 : va > vb ? 1 : 0;
      return this.sortDir === 'asc' ? c : -c;
    });
  }

  get finPaged(): FinanceItem[] {
    const s = (this.page - 1) * this.pageSize;
    return this.finFiltered.slice(s, s + this.pageSize);
  }
  get totalPages(): number { return Math.ceil(this.finFiltered.length / this.pageSize) || 1; }
  pageArr(): number[]      { return Array.from({ length: this.totalPages }, (_, i) => i + 1); }

  doSort(col: string): void {
    this.sortDir = this.sortCol === col && this.sortDir === 'asc' ? 'desc' : 'asc';
    this.sortCol = col; this.page = 1;
  }
  sortIcon(col: string): string {
    if (this.sortCol !== col) return 'fas fa-sort';
    return this.sortDir === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
  }

  // ── Filtered & Sorted (Memos) ────────────────────────────────
  get memoFiltered(): MemoItem[] {
    let data = this.memoAll.filter(m => {
      if (!this.inRange(m.bldatParsed, this.dateFrom, this.dateTo)) return false;
      if (this.memoSearch) {
        const s = this.memoSearch.toLowerCase();
        return [m.BelnrD, m.MemoType, m.Waers].join(' ').toLowerCase().includes(s);
      }
      return true;
    });

    return [...data].sort((a, b) => {
      let va: any = (a as any)[this.memoSortCol] ?? '';
      let vb: any = (b as any)[this.memoSortCol] ?? '';
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      const c = va < vb ? -1 : va > vb ? 1 : 0;
      return this.memoSortDir === 'asc' ? c : -c;
    });
  }

  get memoPaged(): MemoItem[] {
    const s = (this.memoPage - 1) * this.memoPageSize;
    return this.memoFiltered.slice(s, s + this.memoPageSize);
  }
  get memoTotalPages(): number { return Math.ceil(this.memoFiltered.length / this.memoPageSize) || 1; }
  memoPageArr(): number[]      { return Array.from({ length: this.memoTotalPages }, (_, i) => i + 1); }

  doMemoSort(col: string): void {
    this.memoSortDir = this.memoSortCol === col && this.memoSortDir === 'asc' ? 'desc' : 'asc';
    this.memoSortCol = col; this.memoPage = 1;
  }
  memoSortIcon(col: string): string {
    if (this.memoSortCol !== col) return 'fas fa-sort';
    return this.memoSortDir === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
  }

  // ── Aging Stats (Visuals) ────────────────────────────────────
  get agingStats() {
    const stats = {
      current: { count: 0, amount: 0, pct: 0 },
      days30:  { count: 0, amount: 0, pct: 0 },
      days60:  { count: 0, amount: 0, pct: 0 },
      over90:  { count: 0, amount: 0, pct: 0 },
      total: 0
    };
    const data = this.finFiltered;
    stats.total = data.length || 1;
    for (const f of data) {
      const days = +(f.Aging ?? 0);
      const amt = +(f.Dmbtr ?? 0);
      let cat = 'current';
      if (days > 60) cat = 'over90';
      else if (days > 30) cat = 'days60';
      else if (days > 0) cat = 'days30';
      
      (stats as any)[cat].count++;
      (stats as any)[cat].amount += amt;
    }
    stats.current.pct = (stats.current.count / stats.total) * 100;
    stats.days30.pct  = (stats.days30.count / stats.total) * 100;
    stats.days60.pct  = (stats.days60.count / stats.total) * 100;
    stats.over90.pct  = (stats.over90.count / stats.total) * 100;
    
    return stats;
  }

  // ── Aging helpers ────────────────────────────────────────────
  agingClass(days: number): string {
    if (days <= 0)  return 'a-current';
    if (days <= 30) return 'a-30';
    if (days <= 60) return 'a-60';
    return 'a-90';
  }
  agingLabel(days: number): string {
    if (days <= 0)  return 'Current';
    if (days <= 30) return '1–30 days';
    if (days <= 60) return '31–60 days';
    return '60+ days';
  }

  fmtNum(n: number): string {
    return n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // ── PDF Download ─────────────────────────────────────────────
  downloadPdf(f: FinanceItem): void {
    const key = `${f.Belnr}-${f.Gjahr}`;
    this.pdfLoading[key] = true;
    this.pdfError[key]   = '';

    this.api.downloadInvoicePdf(f.Belnr, f.Gjahr).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        this.pdfLoading[key] = false;
      },
      error: (err) => {
        this.pdfLoading[key] = false;
        this.pdfError[key]   = 'PDF unavailable';
      }
    });
  }

  isPdfLoading(f: FinanceItem): boolean { return !!this.pdfLoading[`${f.Belnr}-${f.Gjahr}`]; }
  pdfErrMsg(f: FinanceItem):   string   { return this.pdfError[`${f.Belnr}-${f.Gjahr}`] ?? ''; }
}
