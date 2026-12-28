import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Alert, Pressable, View } from "react-native";

import { SelectField } from "@/components/customer/select-field";
import { BarcodeScanner } from "@/components/product/barcode-scanner";
import { FieldError, FormInput, FormLabel } from "@/components/product/form-field";
import { ThemedText } from "@/components/themed-text";
import { DateField } from "@/components/ui/date-field";
import { FormSheet } from "@/components/ui/form-sheet";
import { MoneyInput } from "@/components/ui/money-input";
import { BrandColor } from "@/constants/theme";
import { useResource } from "@/hooks/use-resource";
import type { BillPayable } from "@/interfaces/bills-payable.interface";
import { getApiErrorMessage } from "@/service/api.service";
import { CreateBillPayable, PayBill, ScheduleBill } from "@/service/bills-payable.service";
import { ListActiveVendors, ListBillCategories } from "@/service/purchases.service";
import { ListActivePaymentMethods } from "@/service/receivable.service";
import { parseBoleto, withBoletoLine } from "@/utils/boleto";
import { formatIsoDate, fromIsoDate, isoDaysFromToday } from "@/utils/dates";
import { formatCurrency } from "@/utils/format";
import { haptics } from "@/utils/haptics";

type SheetProps = { onClose: () => void; onDone: () => void };

const toOptions = (list: { id: string; name: string }[] | null) =>
  (list ?? []).map((item) => ({ value: item.id, label: item.name }));

/** Crediário não paga fornecedor. */
const loadPaymentMethods = async () => (await ListActivePaymentMethods()).filter((m) => m.type !== "installments");

type FormErrors = Partial<Record<"vendor" | "category" | "method" | "amount" | "due" | "description" | "line", string>>;

/** Nova conta. A câmera lê o boleto e preenche valor e vencimento. */
export function NewBillSheet({ onClose, onDone }: SheetProps) {
  const lists = useResource(
    async (signal) => {
      const [vendors, categories, methods] = await Promise.all([
        ListActiveVendors(signal),
        ListBillCategories(signal),
        loadPaymentMethods(),
      ]);
      return { vendors, categories, methods };
    },
    [],
    { errorMessage: "Não foi possível carregar fornecedores e categorias." },
  );

  const [vendorId, setVendorId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [methodId, setMethodId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState(0);
  const [due, setDue] = useState("");
  const [notes, setNotes] = useState("");
  const [line, setLine] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  const boleto = line ? parseBoleto(line) : null;

  const fillFrom = (value: string) => {
    const parsed = parseBoleto(value);
    if (!parsed) return false;
    haptics.success();
    setLine(parsed.line);
    if (parsed.amount !== null) setAmount(parsed.amount);
    if (parsed.dueDate) setDue(parsed.dueDate);
    setErrors({});
    return true;
  };

  const changeLine = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 48);
    setLine(digits);
    fillFrom(digits);
  };

  const submit = async () => {
    const next: FormErrors = {};
    if (!description.trim()) next.description = "Informe a descrição.";
    if (!vendorId) next.vendor = "Selecione o fornecedor.";
    if (!categoryId) next.category = "Selecione a categoria.";
    if (!methodId) next.method = "Selecione a forma de pagamento.";
    if (amount <= 0) next.amount = "Informe um valor maior que zero.";
    if (!due) next.due = "Informe o vencimento.";
    if (line && !boleto) next.line = "Código do boleto inválido. Confira os números ou apague o campo.";
    setErrors(next);
    if (Object.keys(next).length > 0) return haptics.warning();

    setSaving(true);
    try {
      await CreateBillPayable({
        vendor_id: vendorId,
        category_id: categoryId,
        payment_method_id: methodId,
        amount,
        due_date: due,
        description: description.trim(),
        notes: boleto ? withBoletoLine(notes, boleto.line) : notes.trim(),
      });
      haptics.success();
      onDone();
      onClose();
    } catch (error) {
      haptics.error();
      Alert.alert("Erro ao cadastrar", getApiErrorMessage(error, "Não foi possível cadastrar a conta."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormSheet
      visible
      title="Nova conta a pagar"
      subtitle="Leia o boleto com a câmera ou preencha os dados."
      icon="document-text-outline"
      onClose={onClose}
      loading={lists.loading}
      submit={{
        label: saving ? "Salvando..." : "Cadastrar",
        icon: "checkmark",
        onPress: submit,
        loading: saving,
        disabled: !lists.data,
      }}
    >
      {lists.error && (
        <Pressable onPress={lists.refresh} accessibilityRole="button" className="rounded-two bg-rose-50 p-three">
          <ThemedText type="small" className="text-rose-700">
            {lists.error} Toque para tentar de novo.
          </ThemedText>
        </Pressable>
      )}

      <Pressable
        onPress={() => {
          haptics.tap();
          setScannerOpen(true);
        }}
        accessibilityRole="button"
        className="flex-row items-center justify-center gap-two rounded-three border border-brand-line bg-brand-soft py-three active:opacity-70"
      >
        <Ionicons name="barcode-outline" size={22} color={BrandColor} />
        <ThemedText type="smallBold" className="text-brand">
          Ler boleto com a câmera
        </ThemedText>
      </Pressable>

      <View className="gap-two">
        <FormLabel label="Linha digitável do boleto" />
        <FormInput
          placeholder="Opcional: digite ou cole os números"
          keyboardType="number-pad"
          value={line}
          onChangeText={changeLine}
          error={errors.line}
        />
        <FieldError message={errors.line} />
        {boleto && (
          <ThemedText type="small" className="text-xs text-emerald-700">
            Boleto reconhecido
            {boleto.amount === null ? " · confira o valor" : ""}
            {boleto.dueDate ? "" : " · informe o vencimento"}. A linha fica salva na conta.
          </ThemedText>
        )}
      </View>

      <View className="gap-two">
        <FormLabel label="Descrição" required />
        <FormInput placeholder="Ex.: Aluguel de janeiro" value={description} onChangeText={setDescription} error={errors.description} />
        <FieldError message={errors.description} />
      </View>

      <View className="gap-two">
        <FormLabel label="Valor" required />
        <MoneyInput value={amount} onChange={setAmount} error={errors.amount} />
        <FieldError message={errors.amount} />
      </View>

      <View className="gap-two">
        <FormLabel label="Vencimento" required />
        <DateField value={due} onChange={setDue} error={errors.due} />
        <FieldError message={errors.due} />
      </View>

      <View className="gap-two">
        <FormLabel label="Fornecedor" required />
        <SelectField
          title="Fornecedor"
          placeholder={lists.data?.vendors.length === 0 ? "Cadastre em Configurações > Fornecedores" : "Selecione"}
          options={toOptions(lists.data?.vendors ?? null)}
          value={vendorId}
          onChange={setVendorId}
        />
        <FieldError message={errors.vendor} />
      </View>

      <View className="gap-two">
        <FormLabel label="Categoria" required />
        <SelectField
          title="Categoria"
          placeholder={lists.data?.categories.length === 0 ? "Cadastre em Configurações > Financeiro" : "Selecione"}
          options={toOptions(lists.data?.categories ?? null)}
          value={categoryId}
          onChange={setCategoryId}
        />
        <FieldError message={errors.category} />
      </View>

      <View className="gap-two">
        <FormLabel label="Forma de pagamento" required />
        <SelectField
          title="Forma de pagamento"
          placeholder="Selecione"
          options={toOptions(lists.data?.methods ?? null)}
          value={methodId}
          onChange={setMethodId}
        />
        <FieldError message={errors.method} />
      </View>

      <View className="gap-two">
        <FormLabel label="Observação" />
        <FormInput placeholder="Opcional" value={notes} onChangeText={setNotes} multiline maxLength={400} />
      </View>

      <BarcodeScanner
        visible={scannerOpen}
        kind="boleto"
        accept={(code) => parseBoleto(code) !== null}
        onClose={() => setScannerOpen(false)}
        onScanned={(code) => {
          fillFrom(code);
          setScannerOpen(false);
        }}
      />
    </FormSheet>
  );
}

function BillSummary({ bill }: { bill: BillPayable }) {
  return (
    <View className="gap-half rounded-three border border-line bg-field p-three">
      <ThemedText type="smallBold">{bill.description || bill.vendor_name}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {formatCurrency(bill.amount)} · vence em {formatIsoDate(bill.due_date)}
      </ThemedText>
    </View>
  );
}

/** Registra o pagamento da conta. */
export function PayBillSheet({ bill, onClose, onDone }: SheetProps & { bill: BillPayable }) {
  const methods = useResource(loadPaymentMethods, [], {
    errorMessage: "Não foi possível carregar as formas de pagamento.",
  });
  const [amount, setAmount] = useState(bill.amount);
  const [date, setDate] = useState(() => isoDaysFromToday(0));
  const [methodId, setMethodId] = useState(bill.payment_method_id);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const difference = Math.round((amount - bill.amount) * 100) / 100;

  const submit = async () => {
    const valid = (methods.data ?? []).some((m) => m.id === methodId);
    const problem =
      amount <= 0
        ? "Informe um valor maior que zero."
        : !date
          ? "Informe a data do pagamento."
          : !valid
            ? "Selecione a forma de pagamento."
            : undefined;
    setError(problem);
    if (problem) return haptics.warning();

    setSaving(true);
    try {
      await PayBill(bill.id, { amount_paid: amount, payment_date: date, payment_method_id: methodId });
      haptics.success();
      onDone();
      onClose();
    } catch (e) {
      haptics.error();
      Alert.alert("Erro ao pagar", getApiErrorMessage(e, "Não foi possível registrar o pagamento."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormSheet
      visible
      title="Registrar pagamento"
      icon="cash-outline"
      onClose={onClose}
      loading={methods.loading}
      submit={{ label: saving ? "Salvando..." : "Confirmar pagamento", icon: "checkmark", onPress: submit, loading: saving }}
    >
      <BillSummary bill={bill} />
      <View className="gap-two">
        <FormLabel label="Valor pago" required />
        <MoneyInput value={amount} onChange={setAmount} />
        {difference !== 0 && amount > 0 && (
          <ThemedText type="small" className="text-xs text-amber-700">
            {formatCurrency(Math.abs(difference))} {difference > 0 ? "a mais" : "a menos"} que o valor da conta. Ela será
            marcada como paga por inteiro.
          </ThemedText>
        )}
      </View>
      <View className="gap-two">
        <FormLabel label="Data do pagamento" required />
        <DateField value={date} onChange={setDate} maximumDate={new Date()} />
      </View>
      <View className="gap-two">
        <FormLabel label="Forma de pagamento" required />
        <SelectField
          title="Forma de pagamento"
          placeholder="Selecione"
          options={toOptions(methods.data)}
          value={methodId}
          onChange={setMethodId}
        />
      </View>
      <FieldError message={error ?? methods.error ?? undefined} />
    </FormSheet>
  );
}

/** Agenda a data em que a conta será paga. */
export function ScheduleBillSheet({ bill, onClose, onDone }: SheetProps & { bill: BillPayable }) {
  const today = isoDaysFromToday(0);
  const [date, setDate] = useState(() => (bill.due_date.slice(0, 10) > today ? bill.due_date.slice(0, 10) : today));
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      await ScheduleBill(bill.id, date);
      haptics.success();
      onDone();
      onClose();
    } catch (e) {
      haptics.error();
      Alert.alert("Erro ao agendar", getApiErrorMessage(e, "Não foi possível agendar a conta."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FormSheet
      visible
      title="Agendar pagamento"
      icon="calendar-outline"
      onClose={onClose}
      submit={{ label: saving ? "Agendando..." : "Agendar", icon: "checkmark", onPress: submit, loading: saving, disabled: !date }}
    >
      <BillSummary bill={bill} />
      <View className="gap-two">
        <FormLabel label="Pagar em" required />
        <DateField value={date} onChange={setDate} minimumDate={fromIsoDate(today)} />
        {date > bill.due_date.slice(0, 10) && (
          <ThemedText type="small" className="text-xs text-amber-700">
            A data é depois do vencimento. Podem incidir juros e multa.
          </ThemedText>
        )}
      </View>
    </FormSheet>
  );
}
