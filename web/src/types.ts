// nex_dealerships - shared types between the React UI and the Lua backend.

export interface Vehicle {
  name: string;
  brand: string;
  model: string;
  price: number;
  category: string;
  hash?: number;
  /** Minimum sv_enforceGameBuild this model needs. 0 = base game / always available. */
  minBuild?: number;
  /** Whether this server's enforced build can actually spawn the model. */
  supported?: boolean;
}

/** Game-build gating context sent with the openMenu payload. */
export interface BuildInfo {
  enabled: boolean;
  /** 'block' = grey + disable buy/test; 'badge' = label only; 'hide' = filtered out server-side. */
  mode: 'block' | 'badge' | 'hide';
  showBadge: boolean;
  /** The build this server actually runs (for display, e.g. "server runs b2802"). */
  serverBuild: number;
}

export interface VehicleStats {
  speed: number;
  acceleration: number;
  handling: number;
  braking: number;
  traction: number;
}

export interface Locales {
  main_title?: string;
  main_subtitle?: string;
  search?: string;
  car_name?: string;
  total_price?: string;
  pay_card?: string;
  pay_cash?: string;
  test_drive?: string;
  test_drive_air?: string;
  test_drive_water?: string;
  test_drive_bike?: string;
  specification?: string;
  specification_desc?: string;
  colors?: string;
  colors_desc?: string;
  speed?: string;
  acceleration?: string;
  handling?: string;
  braking?: string;
  traction?: string;
  [key: string]: string | undefined;
}

export type PaymentType = 'cash' | 'bank';

export type PurchaseKind = 'full' | 'finance';

export interface FinanceConfig {
  enabled: boolean;
  allowFullPay?: boolean;
  allowFinance?: boolean;
  downPaymentPercent?: number;
  interestPercent?: number;
  terms?: number[];
  defaultTerm?: number;
  payMethods?: PaymentType[];
  defaultPayMethod?: PaymentType;
  intervalLabel?: string;
}

export interface Loan {
  id: number;
  identifier: string;
  dealership_key: string;
  vehicle_model: string;
  vehicle_name: string;
  plate: string;
  total_price: number;
  down_payment: number;
  financed_amount: number;
  interest_percent: number;
  total_with_interest: number;
  term: number;
  payments_made: number;
  payment_amount: number;
  remaining: number;
  interval_seconds: number;
  next_due_at: number;
  late_count: number;
  status: 'active' | 'paid' | 'repossessed';
  created_at: number;
  updated_at: number;
}

export interface FinanceListResponse {
  enabled: boolean;
  loans: Loan[];
  defaultPayMethod?: PaymentType;
  payMethods?: PaymentType[];
  serverNow?: number;
}

// ─────────────────────────── Management dashboard ─────────────────────────
export interface MgmtTabsConfig {
  Dashboard?: boolean;
  Vehicles?: boolean;
  DisplayVehicles?: boolean;
  Orders?: boolean;
  Sales?: boolean;
  Settings?: boolean;
}

export interface MgmtDealershipListItem {
  key: string;
  name: string;
  ownerJob?: string;
}

export interface MgmtOwnership {
  type: 'self_service' | 'owned';
  ownerJob: string;
  ownerGrade: number;
  ownerIdentifier?: string;   // DB-assigned specific player
  ownerName?: string;
}

export interface MgmtBootPayload {
  keys: string[];
  tabs: MgmtTabsConfig;
  selectedKey?: string;
  items?: MgmtDealershipListItem[];   // pre-supplied picker items (admin Manage flow)
  fromAdmin?: boolean;                // opened via the admin "Manage" button → back returns to admin
}

export interface MgmtDealershipSnapshot {
  key: string;
  name: string;
  job: string | string[];
  grade: number;
  society: string;
  requiredItem: string;
  coordinates?: { x: number; y: number; z: number };
  categories: string[];
  hiddenModels: string[];
  displayVehicles: MgmtDisplayEntry[];
  ownership: MgmtOwnership;
}

export interface MgmtDisplayEntry {
  model: string;
  coords: { x: number; y: number; z: number; w: number };
  colour?: [number, number];
  rgb?: [number, number, number];
}

export interface MgmtVehicleRow {
  model: string;
  name: string;
  brand: string;
  price: number;
  category: string;
  hidden: boolean;
}

export interface MgmtDashboardMetrics {
  totalSales: number;
  totalRevenue: number;
  salesToday: number;
  revenueToday: number;
  activeLoans: number;
  outstandingDebt: number;
  repossessed: number;
  recentSales: MgmtRecentSale[];
}

export interface MgmtRecentSale {
  id: number;
  player_name: string;
  vehicle_name: string;
  vehicle_model: string;
  plate: string;
  final_price: number;
  payment_kind: string;
  created_at: number;
}

export interface MgmtOrder {
  id: number;
  identifier: string;
  vehicle_name: string;
  vehicle_model: string;
  plate: string;
  total_with_interest: number;
  remaining: number;
  payments_made: number;
  term: number;
  payment_amount: number;
  next_due_at: number;
  late_count: number;
  created_at: number;
  status: string;
}

// ─────────────────────────────── Admin panel ──────────────────────────────
export interface AdminDealershipRow {
  key: string;
  type: 'self-service' | 'owned';
  name: string;
  ownerIdentifier: string;
  ownerName: string;
  bankBalance: number;
  society?: string;
  status: 'active' | 'removed';
}

export interface AdminOnlinePlayer {
  identifier: string;
  name: string;
  source: number;
}

export interface AdminDealershipsResponse {
  rows: AdminDealershipRow[];
  online: AdminOnlinePlayer[];
  framework: string;
}

export interface AdminVehicleRow {
  model: string;
  name: string;
  brand: string;
  price: number;
  category: string;
  /** Computed: lots that actually sell this vehicle (category match,
   *  minus per-lot hidden models, intersected with allowlist if any). */
  dealerships: string[];
  /** Lots whose Categories include this vehicle's category. The Edit
   *  modal uses this to decide which chips can be toggled vs. greyed out
   *  (only category-matching lots can ever sell the model). */
  eligible?: string[];
  /** Raw per-vehicle allowlist persisted in the catalog (only set when
   *  the admin restricted this model to a subset of lots). Empty array
   *  means "any lot whose Categories include this vehicle's category". */
  allowlist?: string[];
  /** Effective minimum build (override if set, else the built-in map, else 0). */
  minBuild?: number;
  /** Raw per-vehicle build override (0 = "use the built-in map"). */
  minBuildOverride?: number;
  /** Whether this server's enforced build can run the model. */
  supported?: boolean;
  origin: 'static' | 'override';
}

export interface AdminListResponse {
  rows: AdminVehicleRow[];
  categories: string[];
  dealerships: string[];
  /** key -> categories the lot is configured to sell. Add modal uses
   *  this to compute eligibility live as the user picks a category. */
  dealershipCategories?: Record<string, string[]>;
  framework: string;
  /** The server's enforced game build (sv_enforceGameBuild or Config override). */
  serverBuild?: number;
  /** Reference list of known builds → DLC label, for the build picker. */
  knownBuilds?: Array<{ build: number; label: string }>;
}

export interface AdminImportPreview {
  available: boolean;
  source?: string;
  framework?: string;
  reason?: string;
  total?: number;
  existing?: number;
  newCount?: number;
  sample?: Array<{
    model: string;
    name: string;
    brand: string;
    price: number;
    category: string;
  }>;
}

export interface MgmtSalesPage {
  rows: Array<{
    id: number;
    player_name: string;
    identifier: string;
    vehicle_name: string;
    vehicle_model: string;
    plate: string;
    final_price: number;
    payment_kind: string;
    account: string;
    created_at: number;
  }>;
  total: number;
  page: number;
  pageSize: number;
}
