// Contratos de /bills-payable (protrack-gerencial-api, internal/bills_payable/domain).

export type BillStatus = "pending" | "paid" | "overdue" | "scheduled" | "partial" | "canceled" | "cancelled";

/** Status que a API aceita como filtro da listagem. */
export type BillStatusFilter = "pending" | "overdue" | "paid";

export interface BillPayable {
  id: string;
  vendor_id: string;
  vendor_name: string;
  category_id: string;
  category_name: string;
  payment_method_id: string;
  payment_method_name: string;
  amount: number;
  amount_paid: number;
  description: string;
  notes: string;
  /** "yyyy-MM-dd" */
  due_date: string;
  /** "yyyy-MM-dd" ou vazio */
  scheduled_date: string;
  /** "yyyy-MM-dd" ou vazio */
  payment_date: string;
  status: BillStatus;
  days_overdue: number;
}

/** Os totais são da empresa inteira e ignoram os filtros. */
export interface BillListResponse {
  data: BillPayable[] | null;
  page: number;
  per_page: number;
  total_rows: number;
  total_pages: number;
  total_payable: number;
  total_overdue: number;
  total_scheduled: number;
}

export interface BillListParams {
  page: number;
  perPage: number;
  search: string;
  status?: BillStatusFilter;
}

/** Todos os ids são obrigatórios: sem forma de pagamento a API grava um id inválido e falha. */
export interface CreateBillParams {
  vendor_id: string;
  category_id: string;
  payment_method_id: string;
  amount: number;
  due_date: string;
  description: string;
  notes: string;
}

export interface PayBillParams {
  amount_paid: number;
  payment_date: string;
  payment_method_id: string;
}
