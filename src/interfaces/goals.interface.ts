// Contratos de /goals (protrack-gerencial-api, internal/goals/domain).

export type GoalMetric = "revenue" | "sales_count";
export type GoalScope = "company" | "user";

export interface GoalSalesTotals {
  sales_count: number;
  net_revenue: number;
}

export interface GoalProgress {
  achieved: number;
  /** Pode passar de 100. */
  percent: number;
  remaining: number;
  reached: boolean;
  projected: number;
  projected_percent: number;
  daily_needed: number;
  days_remaining: number;
  status: "upcoming" | "in_progress" | "finished";
}

export interface Goal {
  id: string;
  metric: GoalMetric;
  scope: GoalScope;
  user_id: string | null;
  user_name?: string;
  /** "yyyy-MM" */
  month: string;
  target_value: number;
  notes: string | null;
  progress: GoalProgress;
}

export interface MyGoalsResponse {
  month: string;
  company: Goal[] | null;
  mine: Goal[] | null;
}

export interface GoalUserProgress {
  user_id: string;
  name: string;
  totals: GoalSalesTotals;
  goals: Goal[] | null;
}

export interface GoalsUsersProgressResponse {
  month: string;
  company_totals: GoalSalesTotals;
  company_goals: Goal[] | null;
  users: GoalUserProgress[] | null;
}

export interface CreateGoalParams {
  metric: GoalMetric;
  scope: GoalScope;
  user_id: string | null;
  month: string;
  target_value: number;
  notes: string | null;
}

/** Tipo, escopo e mês não mudam: exigem excluir e criar outra. */
export interface UpdateGoalParams {
  target_value: number;
  notes: string | null;
}
