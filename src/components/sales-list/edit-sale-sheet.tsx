import { useState } from "react";
import { Alert, View } from "react-native";

import { SelectField } from "@/components/customer/select-field";
import { FieldError, FormLabel } from "@/components/product/form-field";
import { ThemedText } from "@/components/themed-text";
import { FormSheet } from "@/components/ui/form-sheet";
import { MoneyInput } from "@/components/ui/money-input";
import type { SaleListItem } from "@/interfaces/sale.interface";
import { getApiErrorMessage } from "@/service/api.service";
import { UpdateSale } from "@/service/sale.service";
import { formatCurrency } from "@/utils/format";
import { haptics } from "@/utils/haptics";

const range = (count: number, label: (n: number) => string) =>
  Array.from({ length: count }, (_, i) => ({ value: String(i + 1), label: label(i + 1) }));
const INSTALLMENTS = range(24, (n) => `${n}x`);
const DUE_DAYS = range(31, (n) => `Dia ${n}`);

type EditSaleSheetProps = { item: SaleListItem; onClose: () => void; onDone: () => void };

/** A API só altera condições do crediário; uma venda à vista editada vira crediário. */
export function EditSaleSheet({ item, onClose, onDone }: EditSaleSheetProps) {
  const { sale, installment } = item;
  const wasInstallments = sale.payment_method === "installments";
  const [discount, setDiscount] = useState(sale.discount_amount);
  const [downPayment, setDownPayment] = useState(wasInstallments ? sale.down_payments : 0);
  const [count, setCount] = useState(String(Math.max(sale.installments_count, 1)));
  const [dueDay, setDueDay] = useState(() =>
    String(Number(installment[0]?.due_date?.slice(8, 10)) || new Date().getDate()),
  );
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const total = Math.round((sale.subtotal - discount) * 100) / 100;
  const each = (total - downPayment) / Number(count);

  const submit = async () => {
    const problem =
      discount > sale.subtotal
        ? "O desconto não pode passar do subtotal."
        : downPayment >= total
          ? "A entrada deve ser menor que o total."
          : undefined;
    setError(problem);
    if (problem) return haptics.warning();

    setSaving(true);
    try {
      await UpdateSale(sale.sale_id, {
        payment_method: "installments",
        discount_amount: discount,
        prohibited: downPayment,
        installments_count: Number(count),
        due_days: Number(dueDay),
      });
      haptics.success();
      onDone();
    } catch (e) {
      haptics.error();
      Alert.alert("Não foi possível alterar", getApiErrorMessage(e, "Tente novamente."));
      setSaving(false);
    }
  };

  return (
    <FormSheet
      visible
      title={wasInstallments ? "Alterar crediário" : "Passar para o crediário"}
      subtitle={`Venda #${sale.sale_id.slice(0, 8)} · ${sale.customer_name}`}
      icon="create-outline"
      onClose={onClose}
      submit={{ label: saving ? "Salvando..." : "Salvar", icon: "checkmark", onPress: submit, loading: saving }}
    >
      <ThemedText type="small" themeColor="textSecondary">
        As parcelas são geradas de novo com estas condições.
      </ThemedText>
      <View className="gap-two">
        <FormLabel label="Desconto" />
        <MoneyInput value={discount} onChange={setDiscount} />
      </View>
      <View className="gap-two">
        <FormLabel label="Entrada" />
        <MoneyInput value={downPayment} onChange={setDownPayment} />
      </View>
      <View className="flex-row gap-three">
        <View className="flex-1 gap-two">
          <FormLabel label="Parcelas" />
          <SelectField title="Parcelas" placeholder="Selecione" options={INSTALLMENTS} value={count} onChange={setCount} />
        </View>
        <View className="flex-1 gap-two">
          <FormLabel label="Vencimento" />
          <SelectField title="Dia do vencimento" placeholder="Selecione" options={DUE_DAYS} value={dueDay} onChange={setDueDay} />
        </View>
      </View>
      <View className="flex-row items-center justify-between rounded-three bg-surface p-three">
        <ThemedText type="small" themeColor="textSecondary">
          Total {formatCurrency(total)}
        </ThemedText>
        {each > 0 && (
          <ThemedText className="font-bold">
            {count}x de {formatCurrency(each)}
          </ThemedText>
        )}
      </View>
      <FieldError message={error} />
    </FormSheet>
  );
}
