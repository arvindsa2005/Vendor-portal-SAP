import {
  Component, OnInit, AfterViewInit,
  ViewChild, ElementRef, signal, OnDestroy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { ApiService, fmtDate } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { RfqItem, PoItem, GrItem, FilterMode } from '../../models/vendor.models';

Chart.register(...registerables);

type SortDir = 'asc' | 'desc';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild('barChartRef')  barChartRef!:  ElementRef<HTMLCanvasElement>;
  @ViewChild('doughnutRef')  doughnutRef!:  ElementRef<HTMLCanvasElement>;
  @ViewChild('lineChartRef') lineChartRef!: ElementRef<HTMLCanvasElement>;

  loading = signal(true);
  error   = signal('');
  activeSection = signal<'overview' | 'rfq' | 'po' | 'gr'>('overview');

  rfqAll: RfqItem[] = [];
  poAll:  PoItem[]  = [];
  grAll:  GrItem[]  = [];

  fmt = fmtDate;

  // ── RFQ Table ────────────────────────────────────────────────
  rfqFilter: FilterMode = 'all';
  rfqSearch  = '';
  rfqSortCol = 'Aedat'; rfqSortDir: SortDir = 'desc';
  rfqPage = 1; rfqPageSize = 10;
  rfqYear = new Date().getFullYear(); rfqMonth = new Date().getMonth() + 1;
  rfqDateFrom = ''; rfqDateTo = '';

  // ── PO Table ─────────────────────────────────────────────────
  poFilter: FilterMode = 'all';
  poSearch  = '';
  poSortCol = 'Aedat'; poSortDir: SortDir = 'desc';
  poPage = 1; poPageSize = 10;
  poYear = new Date().getFullYear(); poMonth = new Date().getMonth() + 1;
  poDateFrom = ''; poDateTo = '';

  // ── GR Table ─────────────────────────────────────────────────
  grFilter: FilterMode = 'all';
  grSearch  = '';
  grSortCol = 'Budat'; grSortDir: SortDir = 'desc';
  grPage = 1; grPageSize = 10;
  grYear = new Date().getFullYear(); grMonth = new Date().getMonth() + 1;
  grDateFrom = ''; grDateTo = '';

  years: number[] = [];
  months = [
    { v: 1, l: 'Jan' }, { v: 2, l: 'Feb' }, { v: 3, l: 'Mar' },
    { v: 4, l: 'Apr' }, { v: 5, l: 'May' }, { v: 6, l: 'Jun' },
    { v: 7, l: 'Jul' }, { v: 8, l: 'Aug' }, { v: 9, l: 'Sep' },
    { v: 10, l: 'Oct' }, { v: 11, l: 'Nov' }, { v: 12, l: 'Dec' }
  ];

  private barChart!:  Chart;
  private doughnut!:  Chart;
  private lineChart!: Chart;
  private chartsInit = false;

  constructor(
    private api: ApiService,
    private auth: AuthService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    const yr = new Date().getFullYear();
    this.years = Array.from({ length: 5 }, (_, i) => yr - i);
  }

  ngOnInit(): void {
    this.loadAll();
    // Listen for query param changes to switch section
    this.route.queryParams.subscribe(params => {
      const section = params['section'];
      if (section === 'rfq' || section === 'po' || section === 'gr') {
        this.activeSection.set(section);
      } else {
        this.activeSection.set('overview');
      }
    });
  }

  ngAfterViewInit(): void {
    if (!this.loading()) this.initCharts();
  }

  ngOnDestroy(): void {
    this.barChart?.destroy();
    this.doughnut?.destroy();
    this.lineChart?.destroy();
  }

  navigateToSection(section: 'rfq' | 'po' | 'gr'): void {
    this.router.navigate(['/dashboard'], { queryParams: { section } });
  }

  // ── DATA LOADING ─────────────────────────────────────────────
  private loadAll(): void {
    this.loading.set(true);
    this.api.getDashboardData(this.auth.getVendorId()).subscribe({
      next: ({ rfq, po, gr }) => {
        this.rfqAll = rfq;
        this.poAll  = po;
        this.grAll  = gr;
        this.loading.set(false);
        setTimeout(() => this.initCharts(), 100);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set('Failed to load dashboard data. Please refresh.');
        console.error(err);
      }
    });
  }

  // ── STATS ─────────────────────────────────────────────────────
  get rfqCount() { return this.rfqAll.length; }
  get poCount()  { return this.poAll.length; }
  get grCount()  { return this.grAll.length; }
  get poValue()  {
    return this.poAll.reduce((s, p) => s + parseFloat(p.Netwr || '0'), 0);
  }

  // ── FILTER helpers ────────────────────────────────────────────
  private matchDate(d: Date | undefined, mode: FilterMode, year: number, month: number): boolean {
    if (!d) return mode === 'all';
    if (mode === 'all')   return true;
    if (mode === 'year')  return d.getFullYear() === year;
    if (mode === 'month') return d.getFullYear() === year && (d.getMonth() + 1) === month;
    return false;
  }

  private inDateRange(d: Date | undefined, from: string, to: string): boolean {
    if (!from && !to) return true;
    if (!d) return false;
    const ts = d.getTime();
    if (from && ts < new Date(from).getTime()) return false;
    if (to   && ts > new Date(to).getTime() + 86399999) return false;
    return true;
  }

  // ── RFQ ──────────────────────────────────────────────────────
  get rfqFiltered(): RfqItem[] {
    let data = this.rfqAll.filter(r =>
      this.matchDate(r.aedatParsed, this.rfqFilter, this.rfqYear, this.rfqMonth) &&
      this.inDateRange(r.aedatParsed, this.rfqDateFrom, this.rfqDateTo) &&
      (!this.rfqSearch || [r.Ebeln, r.Matnr, r.Txz01, r.Lifnr]
        .join(' ').toLowerCase().includes(this.rfqSearch.toLowerCase()))
    );
    data = this.sort(data, this.rfqSortCol, this.rfqSortDir) as RfqItem[];
    return data;
  }
  get rfqPaged(): RfqItem[] {
    const s = (this.rfqPage - 1) * this.rfqPageSize;
    return this.rfqFiltered.slice(s, s + this.rfqPageSize);
  }
  get rfqTotalPages(): number { return Math.ceil(this.rfqFiltered.length / this.rfqPageSize) || 1; }
  rfqSort(col: string) { this.toggleSort('rfq', col); }

  // ── PO ───────────────────────────────────────────────────────
  get poFiltered(): PoItem[] {
    let data = this.poAll.filter(p =>
      this.matchDate(p.aedatParsed, this.poFilter, this.poYear, this.poMonth) &&
      this.inDateRange(p.aedatParsed, this.poDateFrom, this.poDateTo) &&
      (!this.poSearch || [p.Ebeln, p.Matnr, p.Txz01, p.Lifnr]
        .join(' ').toLowerCase().includes(this.poSearch.toLowerCase()))
    );
    data = this.sort(data, this.poSortCol, this.poSortDir) as PoItem[];
    return data;
  }
  get poPaged(): PoItem[] {
    const s = (this.poPage - 1) * this.poPageSize;
    return this.poFiltered.slice(s, s + this.poPageSize);
  }
  get poTotalPages(): number { return Math.ceil(this.poFiltered.length / this.poPageSize) || 1; }
  poSort(col: string) { this.toggleSort('po', col); }

  // ── GR ───────────────────────────────────────────────────────
  get grFiltered(): GrItem[] {
    let data = this.grAll.filter(g =>
      this.matchDate(g.budatParsed, this.grFilter, this.grYear, this.grMonth) &&
      this.inDateRange(g.budatParsed, this.grDateFrom, this.grDateTo) &&
      (!this.grSearch || [g.Mblnr, g.Ebeln, g.Mjahr, g.Zeile]
        .join(' ').toLowerCase().includes(this.grSearch.toLowerCase()))
    );
    data = this.sort(data, this.grSortCol, this.grSortDir) as GrItem[];
    return data;
  }
  get grPaged(): GrItem[] {
    const s = (this.grPage - 1) * this.grPageSize;
    return this.grFiltered.slice(s, s + this.grPageSize);
  }
  get grTotalPages(): number { return Math.ceil(this.grFiltered.length / this.grPageSize) || 1; }
  grSort(col: string) { this.toggleSort('gr', col); }

  private toggleSort(tbl: 'rfq'|'po'|'gr', col: string) {
    if (tbl === 'rfq') {
      this.rfqSortDir = this.rfqSortCol === col && this.rfqSortDir === 'asc' ? 'desc' : 'asc';
      this.rfqSortCol = col; this.rfqPage = 1;
    } else if (tbl === 'po') {
      this.poSortDir = this.poSortCol === col && this.poSortDir === 'asc' ? 'desc' : 'asc';
      this.poSortCol = col; this.poPage = 1;
    } else {
      this.grSortDir = this.grSortCol === col && this.grSortDir === 'asc' ? 'desc' : 'asc';
      this.grSortCol = col; this.grPage = 1;
    }
  }

  private sort(arr: any[], col: string, dir: SortDir): any[] {
    return [...arr].sort((a, b) => {
      let va = a[col] ?? '', vb = b[col] ?? '';
      if (typeof va === 'string') va = va.toLowerCase();
      if (typeof vb === 'string') vb = vb.toLowerCase();
      const cmp = va < vb ? -1 : va > vb ? 1 : 0;
      return dir === 'asc' ? cmp : -cmp;
    });
  }

  setFilter(tbl: 'rfq'|'po'|'gr', mode: FilterMode) {
    if (tbl === 'rfq') { this.rfqFilter = mode; this.rfqPage = 1; }
    if (tbl === 'po')  { this.poFilter  = mode; this.poPage  = 1; }
    if (tbl === 'gr')  { this.grFilter  = mode; this.grPage  = 1; }
  }

  pageArr(total: number): number[] { return Array.from({ length: total }, (_, i) => i + 1); }
  setPage(tbl: 'rfq'|'po'|'gr', p: number) {
    if (tbl === 'rfq') this.rfqPage = p;
    if (tbl === 'po')  this.poPage  = p;
    if (tbl === 'gr')  this.grPage  = p;
  }

  sortIcon(tbl: 'rfq'|'po'|'gr', col: string): string {
    const sc = tbl === 'rfq' ? this.rfqSortCol : tbl === 'po' ? this.poSortCol : this.grSortCol;
    const sd = tbl === 'rfq' ? this.rfqSortDir : tbl === 'po' ? this.poSortDir : this.grSortDir;
    if (sc !== col) return 'fas fa-sort';
    return sd === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
  }

  // ── CHARTS ───────────────────────────────────────────────────
  private initCharts(): void {
    if (this.chartsInit) return;
    this.chartsInit = true;
    this.buildBarChart();
    this.buildDoughnut();
    this.buildLineChart();
  }

  private buildBarChart(): void {
    if (!this.barChartRef?.nativeElement) return;
    const labels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const rfqByMonth = this.countByMonth(this.rfqAll, 'aedatParsed');
    const poByMonth  = this.countByMonth(this.poAll,  'aedatParsed');
    const grByMonth  = this.countByMonth(this.grAll,  'budatParsed');

    this.barChart = new Chart(this.barChartRef.nativeElement, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'RFQ',  data: rfqByMonth, backgroundColor: 'rgba(26,58,107,.75)',  borderRadius: 5, borderSkipped: false },
          { label: 'PO',   data: poByMonth,  backgroundColor: 'rgba(232,130,26,.75)', borderRadius: 5, borderSkipped: false },
          { label: 'GR',   data: grByMonth,  backgroundColor: 'rgba(16,185,129,.75)', borderRadius: 5, borderSkipped: false },
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { font: { family: 'Inter', size: 12 } } } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 11 } } },
          y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,.05)' }, ticks: { font: { family: 'Inter', size: 11 } } }
        }
      }
    });
  }

  private buildDoughnut(): void {
    if (!this.doughnutRef?.nativeElement) return;
    const rfq = this.rfqAll.length;
    const po  = this.poAll.length;
    const gr  = this.grAll.length;

    this.doughnut = new Chart(this.doughnutRef.nativeElement, {
      type: 'doughnut',
      data: {
        labels: ['RFQ', 'Purchase Orders', 'Goods Receipts'],
        datasets: [{
          data: [rfq || 1, po || 1, gr || 1],
          backgroundColor: ['rgba(26,58,107,.82)', 'rgba(232,130,26,.82)', 'rgba(16,185,129,.82)'],
          borderWidth: 3, borderColor: '#fff',
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '65%',
        plugins: { legend: { position: 'bottom', labels: { font: { family: 'Inter', size: 11 }, padding: 14 } } }
      }
    });
  }

  private buildLineChart(): void {
    if (!this.lineChartRef?.nativeElement) return;
    const labels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const rfqM = this.countByMonth(this.rfqAll, 'aedatParsed');
    const poM  = this.countByMonth(this.poAll,  'aedatParsed');
    const grM  = this.countByMonth(this.grAll,  'budatParsed');

    this.lineChart = new Chart(this.lineChartRef.nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: [
          { label: 'RFQ', data: rfqM, borderColor: '#1a3a6b', backgroundColor: 'rgba(26,58,107,.07)', tension: 0.4, fill: true, pointRadius: 4 },
          { label: 'PO',  data: poM,  borderColor: '#e8821a', backgroundColor: 'rgba(232,130,26,.07)', tension: 0.4, fill: true, pointRadius: 4 },
          { label: 'GR',  data: grM,  borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,.07)', tension: 0.4, fill: true, pointRadius: 4 },
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { font: { family: 'Inter', size: 11 } } } },
        scales: {
          x: { grid: { display: false }, ticks: { font: { family: 'Inter', size: 11 } } },
          y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,.05)' }, ticks: { font: { family: 'Inter', size: 11 } } }
        }
      }
    });
  }

  private countByMonth(arr: any[], field: string): number[] {
    const counts = new Array(12).fill(0);
    arr.forEach(item => {
      const d: Date | undefined = item[field];
      if (d) counts[d.getMonth()]++;
    });
    return counts;
  }

  fmtNum(n: number): string {
    return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
}
