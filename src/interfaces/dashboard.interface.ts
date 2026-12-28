import type { Announcement } from "./announcement.interface";

// Formatos espelhados do protrack-api usados no dashboard inicial.

import type { PaymentMethod } from "./sale.interface";

/** GET /sales/total-amount */
export interface SalesSummary {
  current_month_st: number;
  last_month_st: number;
  growth_percentage: number;
}

/** GET /sales/top5-products */
export interface TopProduct {
  product_name: string;
  product_real_profit: number;
  total_sale: number;
}

/** GET /payment-methods/stats */
export interface PaymentMethodStat {
  payment_method: PaymentMethod;
  percentage_method: number;
}

/** GET /cash-flow */
export interface CashFlowPoint {
  date: string;
  total_inflow: number;
  total_outflow: number;
}

/** GET /bills-payable/dashboard, tudo em reais. */
export interface BillsPayableSummary {
  total_pending: number;
  total_overdue: number;
  total_due_today: number;
  total_next_7_days: number;
}

/** GET /announcements/today */
export type { Announcement } from "./announcement.interface";

export interface DashboardData {
  salesSummary: SalesSummary;
  totalReceivable: number;
  totalPayable: number;
  topProducts: TopProduct[];
  paymentMethods: PaymentMethodStat[];
  stockCost: number;
  inventoryTurnover: number;
  billsPayable: BillsPayableSummary;
  cashFlow: CashFlowPoint[];
  announcements: Announcement[];
}
