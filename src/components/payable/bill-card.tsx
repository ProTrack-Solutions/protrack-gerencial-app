import { Ionicons } from "@expo/vector-icons";
import { Pressable, Share, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { StatusPill, type PillTone } from "@/components/ui/status-pill";
import type { BillPayable, BillStatus } from "@/interfaces/bills-payable.interface";
import { boletoLineFromNotes } from "@/utils/boleto";
import { formatIsoDate, isoDaysFromToday } from "@/utils/dates";
import { formatCurrency } from "@/utils/format";

const STATUS: Record<BillStatus, { label: string; tone: PillTone }> = {
  pending: { label: "Pendente", tone: "warning" },
  overdue: { label: "Vencida", tone: "danger" },
  scheduled: { label: "Agendada", tone: "brand" },
  partial: { label: "Parcial", tone: "violet" },
  paid: { label: "Paga", tone: "solidSuccess" },
  canceled: { label: "Cancelada", tone: "neutral" },
  cancelled: { label: "Cancelada", tone: "neutral" },
};

type BillCardProps = {
  bill: BillPayable;
  onPay: () => void;
  onSchedule: () => void;
};

export function BillCard({ bill, onPay, onSchedule }: BillCardProps) {
  const status = STATUS[bill.status] ?? STATUS.pending;
  const paid = bill.status === "paid";
  const closed = paid || bill.status === "canceled" || bill.status === "cancelled";
  const overdue = bill.status === "overdue" || (!closed && bill.days_overdue > 0);
  const dueToday = !closed && bill.due_date.slice(0, 10) === isoDaysFromToday(0);
  const line = closed ? null : boletoLineFromNotes(bill.notes);

  return (
    <View className={`gap-three rounded-three border bg-paper p-three ${overdue ? "border-rose-200" : "border-line"}`}>
      <View className="flex-row items-start gap-two">
        <View className="flex-1 gap-half">
          <ThemedText className="font-bold" numberOfLines={2}>
            {bill.description || bill.vendor_name || "Conta"}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {[bill.vendor_name, bill.category_name].filter(Boolean).join(" · ")}
          </ThemedText>
        </View>
        <StatusPill label={status.label} tone={status.tone} />
      </View>

      <View className="flex-row items-end justify-between gap-two">
        <View className="gap-half">
          <ThemedText type="small" themeColor="textSecondary" className="text-xs">
            {paid ? "Valor pago" : "Valor"}
          </ThemedText>
          <ThemedText className="text-lg font-bold">
            {formatCurrency(paid && bill.amount_paid > 0 ? bill.amount_paid : bill.amount)}
          </ThemedText>
        </View>
        <View className="items-end gap-half">
          <ThemedText type="small" themeColor="textSecondary" className="text-xs">
            {paid && bill.payment_date ? "Paga em" : "Vencimento"}
          </ThemedText>
          <ThemedText type="smallBold">
            {formatIsoDate(paid && bill.payment_date ? bill.payment_date : bill.due_date)}
          </ThemedText>
        </View>
      </View>

      {overdue && bill.days_overdue > 0 && (
        <ThemedText type="smallBold" className="text-danger">
          {bill.days_overdue} {bill.days_overdue === 1 ? "dia" : "dias"} em atraso
        </ThemedText>
      )}
      {dueToday && (
        <ThemedText type="smallBold" className="text-amber-700">
          Vence hoje
        </ThemedText>
      )}
      {!closed && bill.scheduled_date ? (
        <ThemedText type="small" themeColor="textSecondary">
          Pagamento agendado para {formatIsoDate(bill.scheduled_date)}
        </ThemedText>
      ) : null}

      {line && (
        <Pressable
          onPress={() => Share.share({ message: line })}
          accessibilityRole="button"
          className="flex-row items-center gap-two rounded-two bg-surface px-three py-two active:opacity-70"
        >
          <Ionicons name="barcode-outline" size={18} color="#566176" />
          <ThemedText type="small" className="flex-1 text-xs" numberOfLines={1}>
            {line}
          </ThemedText>
          <ThemedText type="smallBold" className="text-xs text-brand">
            Copiar ou enviar
          </ThemedText>
        </Pressable>
      )}

      {!closed && (
        <View className="flex-row gap-two">
          <Pressable
            onPress={onPay}
            accessibilityRole="button"
            className="flex-1 flex-row items-center justify-center gap-two rounded-two bg-brand py-three active:opacity-80"
          >
            <Ionicons name="checkmark" size={18} color="#ffffff" />
            <ThemedText type="smallBold" className="text-white">
              Pagar
            </ThemedText>
          </Pressable>
          {bill.status !== "scheduled" && (
            <Pressable
              onPress={onSchedule}
              accessibilityRole="button"
              className="flex-1 flex-row items-center justify-center gap-two rounded-two border border-line bg-paper py-three active:bg-surface"
            >
              <Ionicons name="calendar-outline" size={18} color="#000000" />
              <ThemedText type="smallBold">Agendar</ThemedText>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
