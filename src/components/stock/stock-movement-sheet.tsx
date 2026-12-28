import { useState } from "react";
import { Alert, View } from "react-native";

import { FieldError, FormInput, FormLabel } from "@/components/product/form-field";
import { OptionChips } from "@/components/product/option-chips";
import { QuantityStepper } from "@/components/product/quantity-stepper";
import { ThemedText } from "@/components/themed-text";
import { FormSheet } from "@/components/ui/form-sheet";
import type { StockProduct } from "@/interfaces/product.interface";
import { getApiErrorMessage } from "@/service/api.service";
import { CreateStockMovement } from "@/service/product.service";
import { formatNumber } from "@/utils/format";
import { haptics } from "@/utils/haptics";

type Operation = "entry" | "decrease" | "increase";
const OPERATIONS: { value: Operation; label: string }[] = [
  { value: "entry", label: "Entrada" },
  { value: "decrease", label: "Reduzir" },
  { value: "increase", label: "Aumentar" },
];

const HINTS: Record<Operation, string> = {
  entry: "Reposição ou compra de mercadoria.",
  decrease: "Correção de inventário, perda ou avaria.",
  increase: "Correção de inventário: há mais itens do que o sistema mostra.",
};

const REASONS = ["Contagem de estoque", "Perda", "Avaria", "Uso interno"];

type StockMovementSheetProps = { product: StockProduct; onClose: () => void; onDone: () => void };

export function StockMovementSheet({ product, onClose, onDone }: StockMovementSheetProps) {
  const [operation, setOperation] = useState<Operation>("entry");
  const [quantityText, setQuantityText] = useState("1");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const quantity = parseInt(quantityText, 10) || 0;
  const delta = operation === "decrease" ? -quantity : quantity;
  const result = product.quantity + delta;

  const submit = async () => {
    const problem =
      quantity <= 0
        ? "Informe a quantidade."
        : result < 0
          ? `Só há ${formatNumber(product.quantity)} em estoque.`
          : operation !== "entry" && !reason.trim()
            ? "Informe o motivo do ajuste."
            : undefined;
    setError(problem);
    if (problem) return haptics.warning();

    setSaving(true);
    try {
      await CreateStockMovement(product.id, {
        type: operation === "entry" ? "ENTRY" : "ADJUSTMENT",
        quantity: delta,
        reason: reason.trim() || undefined,
      });
      haptics.success();
      onDone();
    } catch (e) {
      haptics.error();
      Alert.alert("Erro ao movimentar", getApiErrorMessage(e, "Não foi possível registrar a movimentação."));
      setSaving(false);
    }
  };

  return (
    <FormSheet
      visible
      title="Movimentar estoque"
      subtitle={product.name}
      icon="swap-vertical"
      onClose={onClose}
      submit={{ label: saving ? "Salvando..." : "Registrar", icon: "checkmark", onPress: submit, loading: saving }}
    >
      <View className="gap-two">
        <OptionChips
          options={OPERATIONS}
          value={operation}
          onChange={(value) => {
            haptics.select();
            setOperation(value);
            setError(undefined);
          }}
        />
        <ThemedText type="small" themeColor="textSecondary" className="text-xs">
          {HINTS[operation]}
        </ThemedText>
      </View>

      <View className="gap-two">
        <FormLabel label="Quantidade" required />
        <QuantityStepper value={quantityText} onChangeText={setQuantityText} unit="un" />
      </View>

      <View className="flex-row items-center justify-between rounded-three bg-surface p-three">
        <ThemedText type="small" themeColor="textSecondary">
          Saldo: {formatNumber(product.quantity)} un
        </ThemedText>
        <ThemedText className={`font-bold ${result < 0 ? "text-danger" : ""}`}>Fica com {result} un</ThemedText>
      </View>

      <View className="gap-two">
        <FormLabel label="Motivo" required={operation !== "entry"} />
        {operation !== "entry" && (
          <OptionChips options={REASONS.map((r) => ({ value: r, label: r }))} value={reason} onChange={setReason} />
        )}
        <FormInput
          placeholder={operation === "entry" ? "Opcional" : "Escolha acima ou descreva"}
          value={reason}
          onChangeText={setReason}
          maxLength={200}
        />
      </View>
      <FieldError message={error} />
    </FormSheet>
  );
}
