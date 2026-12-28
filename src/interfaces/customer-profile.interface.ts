// Contratos de /customers/:id/profile e /customers/:id/payments.

export interface CustomerInstallment {
  id: string;
  sale_id: string;
  installment_number: number;
  total_installments: number;
  due_date: string;
  total_amount: number;
  balance: number;
  status: string;
  overdue: boolean;
}

export interface CustomerRecentSale {
  id: string;
  created_at: string;
  total_amount: number;
  payment_method: string;
  status: string;
  items_count: number;
  products: string;
  returned_total: number;
}

export interface CustomerCreditMovement {
  id: string;
  type: "return" | "sale" | "sale_cancel";
  amount: number;
  balance_after: number;
  sale_return_id: string | null;
  return_number: number | null;
  sale_id: string | null;
  created_at: string;
}

export type CustomerRhythm = "none" | "new" | "regular" | "late" | "away";
export type DayPeriod = "morning" | "afternoon" | "evening" | "night";

export interface CustomerInsights {
  top_products: { name: string; quantity: number; total: number; last_bought_at: string }[];
  top_categories: { name: string; total: number; share: number }[];
  favorite_size: { value: string; quantity: number; share: number } | null;
  favorite_color: { value: string; quantity: number; share: number } | null;
  /** 0 = domingo ... 6 = sábado */
  weekdays: { weekday: number; count: number; total: number }[];
  best_weekday: number | null;
  periods: { period: DayPeriod; count: number }[];
  best_period: DayPeriod | "";
  favorite_payment: { method: string; count: number; share: number } | null;
  average_interval_days: number | null;
  days_since_last: number | null;
  next_expected_at: string | null;
  rhythm: CustomerRhythm;
}

export interface CustomerProfile {
  id: string;
  full_name: string;
  cpf: string;
  rg: string;
  birth_date: string | null;
  gender: string;
  marital_status: string;
  email: string;
  whatsapp: string;
  mobile_phone: string;
  home_phone: string;
  address_street: string;
  address_number: string;
  address_complement: string;
  address_neighborhood: string;
  address_city: string;
  address_state: string;
  address_zipcode: string;
  created_at: string;
  active: boolean;
  balance_due: number;
  overdue_total: number;
  store_credit: number;
  purchases_count: number;
  purchases_total: number;
  returned_total: number;
  average_ticket: number;
  first_purchase_at: string | null;
  last_purchase_at: string | null;
  insights: CustomerInsights;
  open_installments: CustomerInstallment[];
  recent_sales: CustomerRecentSale[];
  credit_movements: CustomerCreditMovement[];
}

/** sale: venda paga na hora; down_payment: entrada de venda a prazo; installment: recebimento de crediário */
export type CustomerPaymentKind = "sale" | "down_payment" | "installment";

export interface CustomerPayment {
  id: string;
  kind: CustomerPaymentKind;
  paid_at: string;
  amount: number;
  /** Vazio na entrada, que não registra a forma de pagamento */
  payment_method: string;
  /** Nome cadastrado pela empresa, só nos recebimentos de crediário */
  payment_method_name: string;
  user_name: string;
  notes: string;
}

export interface CustomerPaymentsResponse {
  data: CustomerPayment[];
  page: number;
  per_page: number;
  total: number;
  /** Soma do histórico inteiro, não só da página */
  total_paid: number;
  last_payment_at: string | null;
}
