import { Pressable, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { StatusPill } from "@/components/ui/status-pill";
import type { Goal } from "@/interfaces/goals.interface";
import { formatGoalValue, GOAL_METRIC_LABEL, goalStatus } from "@/utils/goals";

/** Barra de uma meta. Com `onPress`, toca para editar. */
export function GoalProgress({ goal, onPress }: { goal: Goal; onPress?: () => void }) {
  const status = goalStatus(goal);
  const { progress: p, metric } = goal;
  const percent = Math.round(p.percent);

  const hint = p.reached
    ? "Meta batida!"
    : p.status === "in_progress"
      ? `Faltam ${formatGoalValue(metric, p.remaining)}` +
        (p.days_remaining > 0
          ? ` · ${formatGoalValue(metric, metric === "sales_count" ? Math.ceil(p.daily_needed) : p.daily_needed)} por dia`
          : "")
      : null;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={`${GOAL_METRIC_LABEL[metric]}: ${percent}% da meta, ${status.label}`}
      className="gap-two active:opacity-70"
    >
      <View className="flex-row items-center justify-between gap-two">
        <ThemedText type="smallBold" className="flex-1">
          {GOAL_METRIC_LABEL[metric]}
        </ThemedText>
        <StatusPill label={status.label} tone={status.tone} />
      </View>
      <View className="h-2.5 overflow-hidden rounded-full bg-surface-selected">
        <View
          className="h-full rounded-full"
          style={{ width: `${Math.min(Math.max(percent, 0), 100)}%`, backgroundColor: status.color }}
        />
      </View>
      <View className="flex-row justify-between gap-two">
        <ThemedText type="small" themeColor="textSecondary" className="flex-1 text-xs">
          {formatGoalValue(metric, p.achieved)} de {formatGoalValue(metric, goal.target_value)}
        </ThemedText>
        <ThemedText type="smallBold" className="text-xs">
          {percent}%
        </ThemedText>
      </View>
      {hint && (
        <ThemedText type="small" className={`text-xs ${p.reached ? "text-emerald-700" : "text-ink"}`}>
          {hint}
        </ThemedText>
      )}
    </Pressable>
  );
}
