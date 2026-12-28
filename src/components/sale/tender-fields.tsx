import { Pressable, View } from "react-native";

import { FieldLabel } from "@/components/sale/section-card";
import { ThemedText } from "@/components/themed-text";
import { MoneyInput } from "@/components/ui/money-input";
import { formatCurrency } from "@/utils/format";
import { haptics } from "@/utils/haptics";

type StoreCreditFieldProps = {
  available: number;
  /** Máximo que cabe nesta venda. */
  max: number;
  value: number;
  onChange: (value: number) => void;
  /** Vale-troca não paga venda no crediário. */
  blocked: boolean;
};

export function StoreCreditField({ available, max, value, onChange, blocked }: StoreCreditFieldProps) {
  if (blocked) {
    return (
      <ThemedText type="small" className="rounded-two bg-pink-50 p-three text-pink-900">
        O cliente tem {formatCurrency(available)} de vale-troca, mas ele não pode ser usado no crediário.
      </ThemedText>
    );
  }
  return (
    <View className="gap-two">
      <FieldLabel>Vale-troca (disponível {formatCurrency(available)})</FieldLabel>
      <MoneyInput value={value} onChange={onChange} />
      {value > max ? (
        <ThemedText type="small" className="text-xs text-danger">
          Use no máximo {formatCurrency(max)}.
        </ThemedText>
      ) : null}
      {max > 0 && value !== max && (
        <Chip label={`Usar ${formatCurrency(max)}`} onPress={() => onChange(max)} />
      )}
    </View>
  );
}

/** Notas que o cliente costuma entregar, acima do valor devido. */
function suggestions(due: number) {
  const values = [5, 10, 20, 50, 100].map((note) => Math.ceil(due / note) * note).filter((v) => v > due);
  return [...new Set(values)].slice(0, 4);
}

type CashChangeFieldProps = { label: string; due: number; value: number; onChange: (value: number) => void };

/** Quanto o cliente entregou em dinheiro e o troco. Zerado = valor exato. */
export function CashChangeField({ label, due, value, onChange }: CashChangeFieldProps) {
  const change = Math.round((value - due) * 100) / 100;
  return (
    <View className="gap-two">
      <FieldLabel>{label}</FieldLabel>
      <MoneyInput value={value} onChange={onChange} />
      <View className="flex-row flex-wrap gap-two">
        {suggestions(due).map((amount) => (
          <Chip key={amount} label={formatCurrency(amount)} onPress={() => onChange(amount)} />
        ))}
      </View>
      {value === 0 ? (
        <ThemedText type="small" themeColor="textSecondary" className="text-xs">
          Deixe zerado se ele pagou o valor exato de {formatCurrency(due)}.
        </ThemedText>
      ) : (
        <View
          className={`flex-row items-center justify-between rounded-two p-three ${change < 0 ? "bg-rose-50" : "bg-emerald-50"}`}
        >
          <ThemedText type="smallBold">{change < 0 ? "Faltam" : "Troco"}</ThemedText>
          <ThemedText className={`text-xl font-bold ${change < 0 ? "text-danger" : "text-emerald-700"}`}>
            {formatCurrency(Math.abs(change))}
          </ThemedText>
        </View>
      )}
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={() => {
        haptics.select();
        onPress();
      }}
      accessibilityRole="button"
      className="self-start rounded-full border border-brand-line bg-brand-soft px-three py-two active:opacity-70"
    >
      <ThemedText type="smallBold" className="text-xs text-brand">
        {label}
      </ThemedText>
    </Pressable>
  );
}
