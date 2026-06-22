// Vendor data models matching SAP OData response structures

export interface LoginRequest {
  IvLifnr: string;
  IvPassword: string;
  IvConfirmPw: string;
}

export interface LoginResponse {
  d: {
    IvLifnr: string;
    IvPassword: string;
    IvConfirmPw: string;
    EvStatus: string; // S=success, E=new user needs confirm pw, N=not found, M=mismatch, W=wrong pw
    EvMessage: string;
  };
}

export interface VendorProfile {
  VendorId: string;
  VendorName: string;
  City: string;
  Country: string;
  CompanyCode: string;
}

export interface ProfileResponse {
  d: {
    IvLifnr: string;
    EsProfile: {
      __metadata?: any;
      VendorId: string;
      VendorName: string;
      City: string;
      Country: string;
      CompanyCode: string;
    };
  };
}

export interface RfqItem {
  Lifnr: string;
  Ebeln: string;
  Aedat: string; // /Date(ms)/
  Angdt: string; // /Date(ms)/
  Matnr: string;
  Txz01: string;
  Menge: string;
  // computed
  aedatParsed?: Date;
  angdtParsed?: Date;
}

export interface PoItem {
  Ebeln: string;
  Aedat: string; // /Date(ms)/
  Lifnr: string;
  Matnr: string;
  Txz01: string;
  Menge: string;
  Netwr: string;
  // computed
  aedatParsed?: Date;
}

export interface GrItem {
  Mblnr: string;
  Mjahr: string;
  Zeile: string;
  Ebeln: string;
  Budat: string; // /Date(ms)/
  Menge: string;
  Lifnr: string;
  // computed
  budatParsed?: Date;
}

export interface FinanceItem {
  Lifnr: string;
  Belnr: string;
  Gjahr: string;
  Bldat: string; // ISO date e.g. 2025-06-03T00:00:00
  Budat: string; // ISO date – Posting Date
  Waers: string; // Currency
  Dmbtr: string; // Amount
  Aging: string; // Aging days (from SAP)
  // computed
  bldatParsed?: Date;
  budatParsed?: Date;
}

export interface MemoItem {
  Lifnr: string;
  BelnrD: string;
  Bldat: string;
  Budat: string;
  Wrbtr: string;
  Waers: string;
  MemoType: string;
  Shkzg: string;
  // computed
  bldatParsed?: Date;
  budatParsed?: Date;
}

export interface ODataListResponse<T> {
  d: {
    results: T[];
  };
}

export interface SessionData {
  vendorId: string;
  vendorName?: string;
  loggedInAt: number;
}

export type FilterMode = 'all' | 'year' | 'month' | 'date';

export interface FilterState {
  mode: FilterMode;
  year?: number;
  month?: number;
  date?: string;
  search?: string;
  sortField?: string;
  sortDir?: 'asc' | 'desc';
}
