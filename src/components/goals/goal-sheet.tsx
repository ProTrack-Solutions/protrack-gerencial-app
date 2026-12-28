import { useState } from "react";
import { Alert, Pressable, View } from "react-native";

import { SelectField } from "@/components/customer/select-field";
import { FieldError, FormInput, FormLabel } from "@/components/product/form-field";
import { OptionChips } from "@/components/product/option-chips";
import { ThemedText } from "@/components/themed-text";
import { FormSheet } from "@/components/ui/form-sheet";
import { MoneyInput } from "@/components/ui/money-input";
import type { Goal, GoalMetric, GoalScope } from "@/interfaces/goals.interface";
import { CreateGoal, DeleteGoal, UpdateGoal } from "@/service/goals.service";
import { formatMonth, getGoalErrorMessage, GOAL_METRIC_LABEL } from "@/utils/goals";
import { haptics } from "@/utils/haptics";

type GoalSheetProps = {
  month: string;
  users: { user_id: string; name: string }[];
  /** Meta em edição; sem ela, cria uma nova. */
  goal?: Goal;
  onClose: () => void;
  onDone: () => void;
};

const METRICS = (["revenue", "sales_count"] as const).map((value) => ({ value, label: GOAL_METRIC_LABEL[value] }));
const SCOPES: { value: GoalScope; label: string }[] = [
  { value: "company", label: "Empresa" },
  { value: "user", label: "Um usuário" },
];

export function GoalSheet({ month, users, goal, onClose, onDone }: GoalSheetProps) {
  const [metric, setMetric] = useState<GoalMetric>(goal?.metric ?? "revenue");
  const [scope, setScope] = useState<GoalScope>(goal?.scope ?? "company");
  const [userId, setUserId] = useState(goal?.user_id ?? "");
  const [target, setTarget] = useState(goal?.target_value ?? 0);
  const [notes, setNotes] = useState(goal?.notes ?? "");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const run = async (request: () => Promise<void>, title: string) => {
    setSaving(true);
    try {
      await request();
      haptics.success();
      onDone();
      onClose();
    } catch (e) {
      haptics.error();
      Alert.alert(title, getGoalErrorMessage(e, "Tente novamente."));
      setSaving(false);
    }
  };

  const submit = () => {
    const problem =
      !goal && scope === "user" && !userId
        ? "Selecione o usuário."
        : target <= 0
          ? "Informe uma meta maior que zero."
          : undefined;
    setError(problem);
    if (problem) return haptics.warning();

    const values = { target_value: target, notes: notes.trim() || null };
    run(
      () =>
        goal
          ? UpdateGoal(goal.id, values)
          : CreateGoal({ ...values, metric, scope, month, user_id: scope === "user" ? userId : null }),
      "Erro ao salvar a meta",
    );
  };

  const confirmDelete = () => {
    if (!goal) return;
    Alert.alert("Excluir meta?", "As vendas não são alteradas.", [
      { text: "Cancelar", style: "cancel" },
      { text: "Excluir", style: "destructive", onPress: () => run(() => DeleteGoal(goal.id), "Erro ao excluir a meta") },
    ]);
  };

  const owner = goal?.scope === "user" ? (goal.user_name ?? users.find((u) => u.user_id === goal.user_id)?.name) : "Empresa";

  return (
    <FormSheet
      visible
      title={goal ? "Editar meta" : "Nova meta"}
      subtitle={goal ? `${GOAL_METRIC_LABEL[goal.metric]} · ${owner ?? "Usuário"} · ${formatMonth(goal.month)}` : formatMonth(month)}
      icon="trophy-outline"
      onClose={onClose}
      submit={{ label: saving ? "Salvando..." : goal ? "Salvar" : "Criar meta", icon: "checkmark", onPress: submit, loading: saving }}
    >
      {!goal && (
        <>
          <View className="gap-two">
            <FormLabel label="Tipo" />
            <OptionChips
              options={METRICS}
              value={metric}
              onChange={(value) => {
                if (value === metric) return;
                setMetric(value);
                setTarget(0);
              }}
            />
          </View>
          <View className="gap-two">
            <FormLabel label="Para quem" />
            <OptionChips options={SCOPES} value={scope} onChange={setScope} />
          </View>
          {scope === "user" && (
            <View className="gap-two">
              <FormLabel label="Usuário" required />
              <SelectField
                title="Usuário"
                placeholder="Selecione"
                options={users.map((u) => ({ value: u.user_id, label: u.name }))}
                value={userId}
                onChange={setUserId}
              />
            </View>
          )}
        </>
      )}

      <View className="gap-two">
        <FormLabel label={metric === "revenue" ? "Meta de faturamento" : "Meta de vendas"} required />
        {metric === "revenue" ? (
          <MoneyInput value={target} onChange={setTarget} />
        ) : (
          <FormInput
            keyboardType="number-pad"
            placeholder="0"
            value={target ? String(Math.round(target)) : ""}
            onChangeText={(text) => setTarget(Number(text.replace(/\D/g, "").slice(0, 9)))}
            suffix={
              <ThemedText type="small" themeColor="textSecondary">
                vendas
              </ThemedText>
            }
          />
        )}
        <FieldError message={error} />
      </View>

      <View className="gap-two">
        <FormLabel label="Observação" />
        <FormInput placeholder="Ex.: campanha de inverno" value={notes} onChangeText={setNotes} multiline maxLength={500} />
      </View>

      {goal && (
        <Pressable onPress={confirmDelete} disabled={saving} accessibilityRole="button" className="items-center py-two active:opacity-70">
          <ThemedText type="smallBold" className="text-danger">
            Excluir meta
          </ThemedText>
        </Pressable>
      )}
    </FormSheet>
  );
}
