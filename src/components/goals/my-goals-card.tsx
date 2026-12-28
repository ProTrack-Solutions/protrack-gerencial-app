import { router } from "expo-router";
import { Pressable, View } from "react-native";

import { SectionCard } from "@/components/sale/section-card";
import { ThemedText } from "@/components/themed-text";
import { useFocusReload } from "@/hooks/use-focus-reload";
import { useResource } from "@/hooks/use-resource";
import type { Goal } from "@/interfaces/goals.interface";
import { GetMyGoals } from "@/service/goals.service";

import { GoalProgress } from "./goal-progress";

/** Metas do mês do usuário e da empresa. Some quando não há meta ou a busca falha. */
export function MyGoalsCard() {
  const { data, reload } = useResource((signal) => GetMyGoals(undefined, signal), [], {
    errorMessage: "Não foi possível carregar as metas.",
  });
  useFocusReload(reload);

  const mine = data?.mine ?? [];
  const company = data?.company ?? [];
  if (mine.length + company.length === 0) return null;

  return (
    <SectionCard
      title="Minhas metas"
      icon="trophy-outline"
      right={
        <Pressable onPress={() => router.push("/metas")} hitSlop={8} accessibilityRole="button">
          <ThemedText type="smallBold" className="text-brand">
            Ver metas
          </ThemedText>
        </Pressable>
      }
    >
      <GoalGroup label="Suas" goals={mine} />
      <GoalGroup label="Da empresa" goals={company} />
    </SectionCard>
  );
}

function GoalGroup({ label, goals }: { label: string; goals: Goal[] }) {
  if (goals.length === 0) return null;
  return (
    <View className="gap-three">
      <ThemedText type="small" themeColor="textSecondary" className="text-xs">
        {label}
      </ThemedText>
      {goals.map((goal) => (
        <GoalProgress key={goal.id} goal={goal} />
      ))}
    </View>
  );
}
