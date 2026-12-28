import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

import { MyGoalsCard } from "@/components/goals/my-goals-card";
import { BarcodeScanner } from "@/components/product/barcode-scanner";
import { ClientSelect } from "@/components/sale/client-select";
import { NumberField, parseNumber } from "@/components/sale/number-field";
import { paymentMethodLabel, PaymentMethodGrid } from "@/components/sale/payment-method-grid";
import { ProductPicker } from "@/components/sale/product-picker";
import { RegisterStatus } from "@/components/sale/register-status";
import { shareSaleFile } from "@/components/sale/sale-files";
import { SaleFooter } from "@/components/sale/sale-footer";
import { SaleHeader } from "@/components/sale/sale-header";
import { SaleItemRow } from "@/components/sale/sale-item-row";
import { SaleSummary } from "@/components/sale/sale-summary";
import { FieldLabel, SectionCard } from "@/components/sale/section-card";
import { CashChangeField, StoreCreditField } from "@/components/sale/tender-fields";
import { ThemedText } from "@/components/themed-text";
import { Segmented } from "@/components/ui/filter-chips";
import { useResource } from "@/hooks/use-resource";
import {
  CreateSaleRequest,
  Customer,
  NewSaleParams,
  PaymentMethod,
  Product,
  SaleItem,
} from "@/interfaces/sale.interface";
import { getApiErrorMessage } from "@/service/api.service";
import { GetCustomerCredit } from "@/service/returns.service";
import { CreateSale, SearchProducts } from "@/service/sale.service";
import { formatCurrency, formatLongDate } from "@/utils/format";
import { haptics } from "@/utils/haptics";

const round2 = (value: number) => Math.round(value * 100) / 100;

type FormErrors = Partial<Record<"customer" | "installments" | "dueDay" | "downPayment" | "discount", string>>;

const DISCOUNT_MODES: { value: "percent" | "money"; label: string }[] = [
  { value: "percent", label: "%" },
  { value: "money", label: "R$" },
];

/** Mesma regra da API: se o dia já chegou neste mês, a primeira parcela vai para o próximo. */
function firstDueDate(today: Date, dueDay: number) {
  if (dueDay < 1 || dueDay > 31) return undefined;
  const offset = today.getDate() >= dueDay ? 1 : 0;
  return new Date(today.getFullYear(), today.getMonth() + offset, dueDay).toLocaleDateString("pt-BR");
}

function customerFromParams(params: NewSaleParams): Customer | null {
  if (!params.customerId || !params.customerName) return null;
  return {
    id: params.customerId,
    full_name: params.customerName,
    cpf: params.customerCpf ?? "",
    email: params.customerEmail ?? "",
    mobile_phone: params.customerPhone ?? "",
    balance_due: Number(params.customerBalance) || 0,
  };
}

export default function NewSaleScreen() {
  const [date] = useState(() => new Date());
  const params = useLocalSearchParams<NewSaleParams>();
  const [customer, setCustomer] = useState<Customer | null>(() => customerFromParams(params));
  const [items, setItems] = useState<SaleItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [discountText, setDiscountText] = useState("0");
  const [discountMode, setDiscountMode] = useState<"percent" | "money">("percent");
  const [creditUsed, setCreditUsed] = useState(0);
  const [received, setReceived] = useState(0);
  const [downPaymentText, setDownPaymentText] = useState("0");
  const [installmentsText, setInstallmentsText] = useState("1");
  const [dueDayText, setDueDayText] = useState(() => String(date.getDate()));
  const [errors, setErrors] = useState<FormErrors>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanMessage, setScanMessage] = useState<{ text: string; error?: boolean } | null>(null);
  // As leituras chegam mais rápido que o re-render: guarda as quantidades já bipadas.
  const itemsRef = useRef<SaleItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const isInstallments = paymentMethod === "installments";
  const productCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = round2(items.reduce((sum, i) => sum + i.product.sale_price * i.quantity, 0));
  const discountInput = Math.max(parseNumber(discountText), 0);
  const discount =
    discountMode === "percent" ? round2((subtotal * Math.min(discountInput, 100)) / 100) : round2(discountInput);
  const total = Math.max(round2(subtotal - discount), 0);

  const downPayment = round2(parseNumber(downPaymentText));
  const installmentsCount = Math.trunc(parseNumber(installmentsText));
  const dueDay = Math.trunc(parseNumber(dueDayText));
  const installmentValue =
    installmentsCount > 0 ? round2((total - downPayment) / installmentsCount) : 0;

  const customerId = customer?.id;
  const { data: creditData } = useResource(
    (signal) => GetCustomerCredit(customerId ?? "", signal),
    [customerId],
    { errorMessage: "Não foi possível consultar o vale-troca.", enabled: Boolean(customerId) },
  );
  // A resposta de um cliente trocado no meio da venda não vale para o atual.
  const availableCredit = customerId && creditData?.customer_id === customerId ? creditData.store_credit : 0;
  const maxCredit = Math.min(availableCredit, total);
  const credit = isInstallments || availableCredit <= 0 ? 0 : creditUsed;

  // Quanto entra em dinheiro agora: o total à vista ou só a entrada do crediário.
  const cashDue = isInstallments ? downPayment : paymentMethod === "cash" ? round2(total - credit) : 0;

  const updateItems = (next: SaleItem[]) => {
    itemsRef.current = next;
    setItems(next);
  };

  /** Devolve a nova quantidade, ou `null` se não há mais estoque. */
  const addProduct = (product: Product) => {
    const current = itemsRef.current;
    const existing = current.find((i) => i.product.id === product.id);
    const quantity = (existing?.quantity ?? 0) + 1;
    if (!product.sell_in_bulk && quantity > product.quantity) return null;
    updateItems(
      existing
        ? current.map((i) => (i.product.id === product.id ? { ...i, quantity } : i))
        : [...current, { product, quantity }],
    );
    return quantity;
  };

  const pickProduct = (product: Product) => {
    if (addProduct(product) !== null) return;
    haptics.warning();
    Alert.alert("Estoque insuficiente", `Só há ${product.quantity} de ${product.name} em estoque.`);
  };

  // Leitura contínua: cada bipe põe mais um item na venda, sem fechar a câmera.
  const scanProduct = async (code: string) => {
    const known = itemsRef.current.find((i) => i.product.barcode === code)?.product;
    try {
      const product = known ?? (await SearchProducts(code)).find((p) => p.barcode === code);
      if (!product) {
        haptics.warning();
        setScanMessage({ text: `Nenhum produto com o código ${code}.`, error: true });
        return;
      }
      const quantity = addProduct(product);
      if (quantity === null) {
        haptics.warning();
        setScanMessage({ text: `${product.name}: sem estoque suficiente.`, error: true });
        return;
      }
      haptics.success();
      setScanMessage({ text: `${product.name} · ${quantity} na venda` });
    } catch (error) {
      haptics.error();
      setScanMessage({ text: getApiErrorMessage(error, "Não foi possível buscar o produto."), error: true });
    }
  };

  const changeQuantity = (productId: string, quantity: number) => {
    updateItems(itemsRef.current.map((i) => (i.product.id === productId ? { ...i, quantity } : i)));
  };

  const removeItem = (productId: string) => {
    updateItems(itemsRef.current.filter((i) => i.product.id !== productId));
  };

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/" as Href);
  };

  const handleCancel = () => {
    if (items.length === 0 && !customer) return leave();
    Alert.alert("Descartar venda?", "Os dados preenchidos serão perdidos.", [
      { text: "Continuar editando", style: "cancel" },
      { text: "Descartar", style: "destructive", onPress: leave },
    ]);
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (discount > subtotal) next.discount = "O desconto não pode ser maior que o subtotal.";
    if (!isInstallments) return next;
    if (!customer) next.customer = "Selecione um cliente para vendas no crediário.";
    if (installmentsCount < 1 || installmentsCount > 24) next.installments = "Informe de 1 a 24 parcelas.";
    if (dueDay < 1 || dueDay > 31) next.dueDay = "Informe um dia entre 1 e 31.";
    if (downPayment >= total) next.downPayment = "A entrada deve ser menor que o total.";
    return next;
  };

  const handleSubmit = async () => {
    if (items.length === 0) {
      haptics.warning();
      Alert.alert("Nenhum produto", "Adicione pelo menos um produto à venda.");
      return;
    }

    const validation = validate();
    setErrors(validation);
    if (Object.keys(validation).length > 0) return haptics.warning();
    if (credit > maxCredit) {
      haptics.warning();
      Alert.alert("Vale-troca", "O valor usado é maior que o permitido nesta venda.");
      return;
    }
    const cashReceived = cashDue > 0 && received > 0 ? received : 0;
    if (cashReceived > 0 && cashReceived < cashDue) {
      haptics.warning();
      Alert.alert("Valor recebido", "O dinheiro recebido é menor que o valor a pagar.");
      return;
    }

    const payload: CreateSaleRequest = {
      discount_amount: discount,
      payment_method: paymentMethod,
      items: items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
      ...(customer && { customer_id: customer.id }),
      ...(isInstallments && {
        installments_count: installmentsCount,
        due_days: dueDay,
        prohibited: downPayment,
      }),
      ...(credit > 0 && { credit_amount: credit }),
      ...(cashReceived > 0 && { amount_received: cashReceived }),
    };

    setSubmitting(true);
    try {
      const { id } = await CreateSale(payload);
      haptics.success();
      const change = round2(cashReceived - cashDue);
      const share = async (kind: "receipt" | "booklet") => {
        await shareSaleFile(id, kind);
        leave();
      };
      Alert.alert(
        "Venda cadastrada",
        cashReceived > 0 && change > 0
          ? `Troco: ${formatCurrency(change)}. Quer enviar o comprovante ao cliente?`
          : "Quer enviar o comprovante ao cliente?",
        [
          { text: "Agora não", style: "cancel", onPress: leave },
          ...(isInstallments ? [{ text: "Enviar carnê", onPress: () => share("booklet") }] : []),
          { text: "Enviar recibo", onPress: () => share("receipt") },
        ],
        { cancelable: false },
      );
    } catch (error) {
      haptics.error();
      Alert.alert(
        "Erro ao cadastrar",
        getApiErrorMessage(error, "Não foi possível cadastrar a venda. Tente novamente."),
      );
      // Só libera o botão se falhou: com a venda feita, um novo toque a duplicaria
      // enquanto o comprovante é gerado.
      setSubmitting(false);
    }
  };

  return (
    <View className="flex-1 bg-surface">
      <SaleHeader date={date} onBack={handleCancel} />

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-content gap-three self-center p-three">
          <RegisterStatus />

          <SectionCard title="Informações da Venda" icon="person-outline">
            <View className="gap-two">
              <FieldLabel>Cliente{isInstallments ? " *" : ""}</FieldLabel>
              <ClientSelect
                allowCreate
                value={customer}
                onChange={(c) => {
                  setCustomer(c);
                  setCreditUsed(0);
                  setErrors((e) => ({ ...e, customer: undefined }));
                }}
                error={errors.customer}
              />
            </View>
            <View className="gap-two">
              <FieldLabel>Data da venda</FieldLabel>
              <View
                className="flex-row items-center gap-two rounded-two bg-surface px-three py-three"
                style={{ borderWidth: 1, borderColor: "#DEE5ED" }}
              >
                <Ionicons name="calendar-outline" size={18} color="#566176" />
                <ThemedText themeColor="textSecondary">{formatLongDate(date)}</ThemedText>
              </View>
            </View>
          </SectionCard>

          <SectionCard
            title="Produtos da Venda"
            icon="cart-outline"
            right={
              <View className="min-w-7 items-center rounded-full bg-surface px-two py-half">
                <ThemedText type="smallBold" className="text-xs">
                  {items.length}
                </ThemedText>
              </View>
            }
          >
            {items.length === 0 ? (
              <View
                className="items-center gap-one rounded-two px-three py-five"
                style={{ borderWidth: 1, borderStyle: "dashed", borderColor: "#C9CCD3" }}
              >
                <Ionicons name="cube-outline" size={22} color="#566176" />
                <ThemedText type="smallBold" className="mt-one">
                  Nenhum produto na venda
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary" className="text-xs">
                  Bipe as etiquetas ou busque pelo nome.
                </ThemedText>
              </View>
            ) : (
              <View className="gap-two">
                {items.map((item) => (
                  <SaleItemRow
                    key={item.product.id}
                    item={item}
                    onChangeQuantity={(q) => changeQuantity(item.product.id, q)}
                    onRemove={() => removeItem(item.product.id)}
                  />
                ))}
              </View>
            )}

            <Pressable
              onPress={() => {
                haptics.tap();
                setScanMessage(null);
                setScannerOpen(true);
              }}
              className="flex-row items-center justify-center gap-two rounded-two bg-brand py-three active:opacity-80"
              accessibilityRole="button"
            >
              <Ionicons name="barcode-outline" size={20} color="#ffffff" />
              <ThemedText type="smallBold" className="text-white">
                Bipar produtos
              </ThemedText>
            </Pressable>
            <Pressable
              onPress={() => setPickerOpen(true)}
              className="flex-row items-center justify-center gap-two rounded-two bg-[#EBF3FD] py-three active:opacity-70"
              style={{ borderWidth: 1, borderColor: "#C4DDF8" }}
              accessibilityRole="button"
            >
              <Ionicons name="add" size={18} color="#1D4E9E" />
              <ThemedText type="smallBold" style={{ color: "#1D4E9E" }}>
                Adicionar Produto
              </ThemedText>
            </Pressable>
          </SectionCard>

          <SectionCard title="Pagamento" icon="card-outline">
            <View className="gap-two">
              <FieldLabel>Método de Pagamento</FieldLabel>
              <PaymentMethodGrid
                value={paymentMethod}
                onChange={(m) => {
                  setPaymentMethod(m);
                  setReceived(0);
                  setErrors({});
                }}
              />
            </View>

            {isInstallments && (
              <>
                <NumberField
                  label="Entrada (R$)"
                  icon="cash-outline"
                  decimal
                  value={downPaymentText}
                  onChangeText={setDownPaymentText}
                  error={errors.downPayment}
                />
                <View className="flex-row gap-three">
                  <NumberField
                    label="Parcelas"
                    icon="layers-outline"
                    value={installmentsText}
                    onChangeText={setInstallmentsText}
                    error={errors.installments}
                    className="flex-1"
                  />
                  <NumberField
                    label="Dia do vencimento"
                    icon="calendar-outline"
                    value={dueDayText}
                    onChangeText={setDueDayText}
                    error={errors.dueDay}
                    className="flex-1"
                  />
                </View>
              </>
            )}

            <View className="gap-two">
              <NumberField
                label="Desconto"
                icon="pricetag-outline"
                decimal
                value={discountText}
                onChangeText={(text) => {
                  setDiscountText(text);
                  setErrors((e) => ({ ...e, discount: undefined }));
                }}
                error={errors.discount}
              />
              <Segmented
                options={DISCOUNT_MODES}
                value={discountMode}
                onChange={(mode) => {
                  setDiscountMode(mode);
                  setDiscountText("0");
                }}
              />
            </View>

            {availableCredit > 0 && (
              <StoreCreditField
                available={availableCredit}
                max={maxCredit}
                value={creditUsed}
                onChange={setCreditUsed}
                blocked={isInstallments}
              />
            )}

            {cashDue > 0 && (
              <CashChangeField
                label={isInstallments ? "Entrada recebida em dinheiro" : "Dinheiro recebido"}
                due={cashDue}
                value={received}
                onChange={setReceived}
              />
            )}
          </SectionCard>

          <SaleSummary
            itemCount={items.length}
            productCount={productCount}
            subtotal={subtotal}
            discount={discount}
            total={total}
            credit={credit}
            installments={
              isInstallments && installmentsCount > 0
                ? { downPayment, count: installmentsCount, value: installmentValue, firstDue: firstDueDate(date, dueDay) }
                : undefined
            }
          />

          <MyGoalsCard />
        </View>
      </KeyboardAwareScrollView>

      <SaleFooter
        total={total}
        paymentLabel={paymentMethodLabel(paymentMethod)}
        submitting={submitting}
        onCancel={handleCancel}
        onSubmit={handleSubmit}
      />

      <ProductPicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={pickProduct}
      />
      <BarcodeScanner
        visible={scannerOpen}
        continuous
        message={scanMessage}
        onClose={() => setScannerOpen(false)}
        onScanned={scanProduct}
      />
    </View>
  );
}
