export interface PaymentItem {
  payment_id: number;
  transaction_id: string;
  account_name: string;
  account_no: string;
  supply_desc?: string | null;
  province_id: number;
  bill_id: number;
  bill_amount: number;
  paid_amount: number;
  bill_month: string | null;
  currency: number;
  terminal_id: string;
  description: string;
  mcid: string;
  mcc: string;
  bank_transaction_id: number;
  bank_ticket: string;
  bank_fccref: string;
  customer_paid: string;
  customer_phone: string;
  status: string;
  created_at: string;
  paid_at: string;
  provider_code: string;
  user_id: number;
  expired_at: string;
  retry_count: number;
  next_retry_at: string | null;
}

export interface PaymentApiResponse {
  items: PaymentItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  totalAmount?: number;
}

export interface DailySummaryItem {
  date: string;
  displayDate: string;
  day: number;
  month: number;
  year: number;
  totalAmount: number;
  transactionCount: number;
}

export interface DayChartPaymentResponse {
  branchId?: number | null;
  paymentDateFrom: string;
  paymentDateTo: string;
  totalAmount: number;
  totalTransactions: number;
  dailySummary: DailySummaryItem[];
  items?: DailySummaryItem[];
}

export interface MonthlySummaryItem {
  month: number;
  monthName: string;
  year: number;
  totalAmount: number;
  transactionCount: number;
}

export interface MonthChartPaymentResponse {
  branchId?: number | null;
  year: number;
  totalAmount: number;
  totalTransactions: number;
  monthlySummary: MonthlySummaryItem[];
}

export interface BranchSummaryItem {
  provinceId: number;
  branchId: number;
  branchName: string;
  branchCode: string | null;
  totalAmount: number;
  transactionCount: number;
}

export interface BranchChartPaymentResponse {
  date: string;
  totalAmount: number;
  totalTransactions: number;
  branchSummary: BranchSummaryItem[];
}
