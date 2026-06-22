import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpResponse } from '@angular/common/http';
import { Observable, switchMap, map, catchError } from 'rxjs';
import { forkJoin } from 'rxjs';
import {
  LoginRequest, LoginResponse, ProfileResponse,
  RfqItem, PoItem, GrItem, FinanceItem, MemoItem, ODataListResponse
} from '../models/vendor.models';

// Login, profile & data calls
const BASE = '/sap/opu/odata/sap/ZVEN_PORTAL_SAR_SRV';

// CSRF token must be fetched from this service (different from BASE)
const BASE_CSRF = '/sap/opu/odata/sap/ZVENDOR_PORTAL_SAR_SRV';

// New finance service (proxied to port 44300)
const BASE_FIN = '/sap/opu/odata/sap/ZVEN_PORTAL_SRV_SRV';

/** Parse SAP /Date(ms)/ → JS Date */
export function parseODataDate(val: string | null | undefined): Date | null {
  if (!val) return null;
  const m = val.match(/\/Date\((-?\d+)\)\//);
  if (m) return new Date(parseInt(m[1], 10));
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

/** Format Date for display */
export function fmtDate(d: Date | null | undefined): string {
  if (!d) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Pad vendor ID to 10 digits */
export function padId(id: string): string {
  return id.padStart(10, '0');
}



@Injectable({ providedIn: 'root' })
export class ApiService {
  constructor(private http: HttpClient) { }

  // ── STEP 1: Fetch CSRF Token ─────────────────────────────────
  // GET BASE_CSRF/ with x-csrf-token: Fetch
  //   → proxy.conf.js injects Basic Auth automatically
  //   → SAP returns token + sets SAP_SESSIONID cookie
  //   → cookieDomainRewrite stores cookie under localhost
  //   → withCredentials: true on the POST auto-sends that cookie
  // ─────────────────────────────────────────────────────────────
  private fetchCsrfToken(): Observable<string> {
    return this.http.get(`${BASE_CSRF}/`, {
      headers: new HttpHeaders({
        'x-csrf-token': 'Fetch',
        'Accept': 'application/json'
      }),
      observe: 'response',
      withCredentials: true
    }).pipe(
      map((resp: HttpResponse<any>) => {
        const token = resp.headers.get('x-csrf-token') ?? '';
        console.log('[CSRF] token fetched:', token || '(empty – check proxy auth)');
        return token;
      })
    );
  }

  // ── LOGIN ────────────────────────────────────────────────────
  login(payload: LoginRequest): Observable<LoginResponse> {
    return this.fetchCsrfToken().pipe(
      switchMap((token) => {
        return this.http.post<LoginResponse>(
          `${BASE}/Vendor_Login_SARSet`,
          payload,
          {
            headers: new HttpHeaders({
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'x-csrf-token': token
            }),
            withCredentials: true   // sends SAP_SESSIONID cookie stored from CSRF step
          }
        );
      })
    );
  }

  // ── PROFILE ──────────────────────────────────────────────────
  getProfile(vendorId: string): Observable<ProfileResponse> {
    const vid = padId(vendorId);
    return this.http.get<ProfileResponse>(
      `${BASE}/vendor_Profile_sarSet(IvLifnr='${vid}')?$format=json`,
      {
        headers: new HttpHeaders({ 'Accept': 'application/json' }),
        withCredentials: true
      }
    );
  }

  // ── RFQ ──────────────────────────────────────────────────────
  getRfqList(vendorId: string): Observable<RfqItem[]> {
    const vid = padId(vendorId);
    return this.http.get<ODataListResponse<RfqItem>>(
      `${BASE}/EtRfqListSet?$filter=Lifnr eq '${vid}'&$format=json`,
      { headers: new HttpHeaders({ 'Accept': 'application/json' }), withCredentials: true }
    ).pipe(map(r => (r.d?.results ?? []).map(item => ({
      ...item,
      aedatParsed: parseODataDate(item.Aedat) ?? undefined,
      angdtParsed: parseODataDate(item.Angdt) ?? undefined,
    }))));
  }

  // ── PURCHASE ORDER ───────────────────────────────────────────
  getPoList(vendorId: string): Observable<PoItem[]> {
    const vid = padId(vendorId);
    return this.http.get<ODataListResponse<PoItem>>(
      `${BASE}/EtPoListSet?$filter=Lifnr eq '${vid}'&$format=json`,
      { headers: new HttpHeaders({ 'Accept': 'application/json' }), withCredentials: true }
    ).pipe(map(r => (r.d?.results ?? []).map(item => ({
      ...item,
      aedatParsed: parseODataDate(item.Aedat) ?? undefined,
    }))));
  }

  // ── GOODS RECEIPT ────────────────────────────────────────────
  getGrList(vendorId: string): Observable<GrItem[]> {
    const vid = padId(vendorId);
    return this.http.get<ODataListResponse<GrItem>>(
      `${BASE}/EtGrListSet?$filter=Lifnr eq '${vid}'&$format=json`,
      { headers: new HttpHeaders({ 'Accept': 'application/json' }), withCredentials: true }
    ).pipe(map(r => (r.d?.results ?? []).map(item => ({
      ...item,
      budatParsed: parseODataDate(item.Budat) ?? undefined,
    }))));
  }

  // ── FINANCE (new service at port 44300) ─────────────────────
  getFinanceList(vendorId: string): Observable<FinanceItem[]> {
    const vid = padId(vendorId);
    return this.http.get<ODataListResponse<FinanceItem>>(
      `${BASE_FIN}/EtFinListSet?$filter=Lifnr eq '${vid}'&$format=json`,
      { headers: new HttpHeaders({ 'Accept': 'application/json' }), withCredentials: true }
    ).pipe(map(r => (r.d?.results ?? []).map((item: any) => {
      const bldat = parseODataDate(item.Bldat || item.bldat);
      const budat = parseODataDate(item.Budat || item.budat);
      const waers = item.Waers || item.waers || 'INR';
      return { ...item, Waers: waers, bldatParsed: bldat ?? undefined, budatParsed: budat ?? undefined };
    })));
  }

  // ── CREDIT/DEBIT MEMOS ───────────────────────────────────────
  getMemoList(vendorId: string): Observable<MemoItem[]> {
    const vid = padId(vendorId);
    return this.http.get<ODataListResponse<MemoItem>>(
      `${BASE}/EtMemoSet?$filter=Lifnr eq '${vid}'&$format=json`,
      { headers: new HttpHeaders({ 'Accept': 'application/json' }), withCredentials: true }
    ).pipe(map(r => (r.d?.results ?? []).map((item: any) => {
      const bldat = parseODataDate(item.Bldat || item.bldat);
      const budat = parseODataDate(item.Budat || item.budat);
      const waers = item.Waers || item.waers || 'INR';
      return { ...item, Waers: waers, bldatParsed: bldat ?? undefined, budatParsed: budat ?? undefined };
    })));
  }

  // ── ALL DASHBOARD DATA ───────────────────────────────────────
  getDashboardData(vendorId: string) {
    return forkJoin({
      rfq: this.getRfqList(vendorId),
      po: this.getPoList(vendorId),
      gr: this.getGrList(vendorId),
    });
  }

  // ── INVOICE PDF DOWNLOAD (OData) ─────────────────────────────
  downloadInvoicePdf(belnr: string, gjahr: string): Observable<Blob> {
    return this.http.get<any>(
      `${BASE}/vendorFormSet(IvGjahr='${gjahr.trim()}',IvBelnr='${belnr.trim()}')`,
      {
        headers: new HttpHeaders({ 'Accept': 'application/json' }),
        withCredentials: true
      }
    ).pipe(
      map((response: any) => {
        const base64 = response?.d?.EvPdf;
        if (!base64) throw new Error('No PDF data in response');

        // Clean base64: remove entities like &#xA; and spaces
        const cleanBase64 = base64
          .replace(/&#xA;/g, '')
          .replace(/&#xD;/g, '')
          .replace(/\s/g, '');

        const binary = atob(cleanBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return new Blob([bytes], { type: 'application/pdf' });
      }),
      catchError(err => {
        console.error('[PDF API Error]', err);
        throw err;
      })
    );
  }
}

