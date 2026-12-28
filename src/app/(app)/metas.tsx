import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoalProgress } from "@/components/goals/goal-progress";
import { GoalSheet } from "@/components/goals/goal-sheet";
import { SectionCard } from "@/components/sale/section-card";
import { ThemedText } from "@/components/themed-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Fab } from "@/components/ui/fab";
import { CardListSkeleton } from "@/components/ui/list-skeletons";
import { ScreenHeader } from "@/components/ui/screen-header";
import { BrandColor } from "@/constants/theme";
import { useAuth } from "@/contexts/auth-context";
import { useSideMenu } from "@/contexts/side-menu-context";
import { useFocusReload } from "@/hooks/use-focus-reload";
import { useResource } from "@/hooks/use-resource";
import type { Goal, GoalSalesTotals } from "@/interfaces/goals.interface";
import { GetGoalsUsersProgress, GetMyGoals } from "@/service/goals.service";
import { formatCurrency } from "@/utils/format";
import { formatGoalValue, formatMonth, shiftMonth, toMonth } from "@/utils/goals";
import { haptics } from "@/utils/haptics";

type Person = { user_id: string; name: string; goals: Goal[]; totals?: GoalSalesTotals };
type GoalsData = { company: Goal[]; companyTotals?: GoalSalesTotals; people: Person[] };

/** ADMIN acompanha e define as metas de todos; os demais veem as suas e as da empresa. */
export default function GoalsScreen() {
  const insets = useSafeAreaInsets();
  const sideMenu = useSideMenu();
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const [month, setMonth] = useState(() => toMonth());
  const [sheet, setSheet] = useState<{ goal?: Goal } | null>(null);

  const { data, loading, refreshing, error, refresh, reload } = useResource<GoalsData>(
    async (signal) => {
      if (isAdmin) {
        const response = await GetGoalsUsersProgress(month, signal);
        return {
          company: response.company_goals ?? [],
          companyTotals: response.company_totals,
          people: (response.users ?? []).map((u) => ({ ...u, goals: u.goals ?? [] })),
        };
      }
      const response = await GetMyGoals(month, signal);
      const mine = response.mine ?? [];
      return {
        company: response.company ?? [],
        people: mine.length > 0 ? [{ user_id: user?.id ?? "me", name: "Suas metas", goals: mine }] : [],
      };
    },
    [month, isAdmin, user?.id],
    { errorMessage: "Não foi possível carregar as metas." },
  );
  useFocusReload(reload);

  const move = (delta: number) => {
    haptics.select();
    setMonth((m) => shiftMonth(m, delta));
  };
  const edit = isAdmin ? (goal: Goal) => () => setSheet({ goal }) : () => undefined;

  return (
    <View className="flex-1 bg-surface">
      <ScreenHeader
        title="Metas"
        subtitle="O realizado é calculado pelas vendas do mês."
        leading={{ type: "menu", onPress: sideMenu.open }}
      />

      <View className="flex-row items-center justify-between border-b-hairline border-line px-three py-two">
        <MonthButton icon="chevron-back" label="Mês anterior" onPress={() => move(-1)} />
        <ThemedText className="font-bold">{formatMonth(month)}</ThemedText>
        <MonthButton icon="chevron-forward" label="Próximo mês" onPress={() => move(1)} />
      </View>

      <ScrollView
        contentContainerClassName="w-full max-w-content self-center gap-three p-three"
        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={BrandColor} />}
      >
        {loading ? (
          <CardListSkeleton values={2} />
        ) : error || !data ? (
          <EmptyState icon="trophy-outline" message={error ?? "Nenhuma meta."} error onRetry={refresh} />
        ) : data.company.length === 0 && data.people.length === 0 ? (
          <EmptyState icon="trophy-outline" message="Nenhuma meta definida para este mês." />
        ) : (
          <>
            {(isAdmin || data.company.length > 0) && (
              <SectionCard title="Empresa" icon="business-outline">
                <Totals totals={data.companyTotals} />
                <GoalList goals={data.company} onEdit={edit} />
              </SectionCard>
            )}
            {data.people.map((person) => (
              <SectionCard key={person.user_id} title={person.name} icon="person-outline">
                <Totals totals={person.totals} />
                <GoalList goals={person.goals} onEdit={edit} />
              </SectionCard>
            ))}
          </>
        )}
      </ScrollView>

      {isAdmin && data && <Fab label="Nova meta" onPress={() => setSheet({})} />}
      {sheet && (
        <GoalSheet
          month={month}
          users={data?.people ?? []}
          goal={sheet.goal}
          onClose={() => setSheet(null)}
          onDone={reload}
        />
      )}
    </View>
  );
}

function Totals({ totals }: { totals?: GoalSalesTotals }) {
  if (!totals) return null;
  return (
    <ThemedText type="small" themeColor="textSecondary">
      {formatCurrency(totals.net_revenue)} em {formatGoalValue("sales_count", totals.sales_count)}
    </ThemedText>
  );
}

function GoalList({ goals, onEdit }: { goals: Goal[]; onEdit: (goal: Goal) => (() => void) | undefined }) {
  if (goals.length === 0) {
    return (
      <ThemedText type="small" className="text-xs text-placeholder">
        Sem meta neste mês.
      </ThemedText>
    );
  }
  return (
    <View className="gap-four">
      {goals.map((goal) => (
        <GoalProgress key={goal.id} goal={goal} onPress={onEdit(goal)} />
      ))}
    </View>
  );
}

function MonthButton({ icon, label, onPress }: { icon: "chevron-back" | "chevron-forward"; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-two active:bg-surface-selected"
    >
      <Ionicons name={icon} size={20} color="#192134" />
    </Pressable>
  );
}
