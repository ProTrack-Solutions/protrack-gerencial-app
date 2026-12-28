import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, FlatList, RefreshControl, ScrollView, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SectionCard } from "@/components/sale/section-card";
import { ThemedText } from "@/components/themed-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/filter-chips";
import { CardListSkeleton } from "@/components/ui/list-skeletons";
import { ScreenHeader } from "@/components/ui/screen-header";
import { StatusPill, type PillTone } from "@/components/ui/status-pill";
import { BrandColor } from "@/constants/theme";
import { useFocusReload } from "@/hooks/use-focus-reload";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import { useResource } from "@/hooks/use-resource";
import type {
  CustomerPayment,
  CustomerPaymentKind,
  CustomerProfile,
  CustomerRhythm,
} from "@/interfaces/customer-profile.interface";
import { getApiErrorMessage } from "@/service/api.service";
import {
  GetCustomer,
  GetCustomerProfile,
  ListCustomerPayments,
  SetCustomerOptIn,
} from "@/service/customer.service";
import { formatDate, formatDateTime, formatIsoDate } from "@/utils/dates";
import { formatCurrency, formatNumber } from "@/utils/format";
import { haptics } from "@/utils/haptics";
import { paymentMethodName } from "@/utils/payment-methods";

const PER_PAGE = 20;

type Tab = "summary" | "payments";
const TABS: { value: Tab; label: string }[] = [
  { value: "summary", label: "Compras" },
  { value: "payments", label: "Pagamentos" },
];

const RHYTHM: Record<CustomerRhythm, { label: string; tone: PillTone } | null> = {
  none: null,
  new: { label: "Cliente novo", tone: "brand" },
  regular: { label: "Compra com frequência", tone: "success" },
  late: { label: "Demorando a voltar", tone: "warning" },
  away: { label: "Sumido", tone: "danger" },
};

const PAYMENT_KIND: Record<CustomerPaymentKind, string> = {
  sale: "Compra à vista",
  down_payment: "Entrada do crediário",
  installment: "Pagamento de parcela",
};

export default function CustomerHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>("summary");
  const profile = useResource((signal) => GetCustomerProfile(id, signal), [id], {
    errorMessage: "Não foi possível carregar o cliente.",
  });
  useFocusReload(profile.reload);

  return (
    <View className="flex-1 bg-surface">
      <ScreenHeader
        title={profile.data?.full_name ?? "Cliente"}
        subtitle="Compras, parcelas e pagamentos."
        leading={{ type: "back", onPress: router.back }}
      />
      <View className="border-b-hairline border-line px-three py-three">
        <Segmented options={TABS} value={tab} onChange={setTab} />
      </View>
      {tab === "payments" ? (
        <Payments customerId={id} />
      ) : (
        <Summary
          profile={profile.data}
          loading={profile.loading}
          refreshing={profile.refreshing}
          error={profile.error}
          onRefresh={profile.refresh}
        />
      )}
    </View>
  );
}

function Summary({
  profile,
  loading,
  refreshing,
  error,
  onRefresh,
}: {
  profile: CustomerProfile | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRefresh: () => void;
}) {
  const insets = useSafeAreaInsets();
  const rhythm = profile ? RHYTHM[profile.insights.rhythm] : null;
  const installments = profile?.open_installments ?? [];
  const sales = profile?.recent_sales ?? [];
  const products = profile?.insights.top_products ?? [];

  return (
    <ScrollView
      contentContainerClassName="w-full max-w-content self-center gap-three p-three"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={BrandColor} />}
    >
      {loading ? (
        <CardListSkeleton values={2} />
      ) : !profile ? (
        <EmptyState icon="person-outline" message={error ?? "Cliente não encontrado."} error onRetry={onRefresh} />
      ) : (
        <>
          <SectionCard title="Resumo" icon="stats-chart-outline">
            {rhythm && (
              <View className="self-start">
                <StatusPill label={rhythm.label} tone={rhythm.tone} />
              </View>
            )}
            <Line label="Total comprado" value={formatCurrency(profile.purchases_total)} />
            <Line label="Compras" value={formatNumber(profile.purchases_count)} />
            <Line label="Ticket médio" value={formatCurrency(profile.average_ticket)} />
            <Line label="Última compra" value={profile.last_purchase_at ? formatDate(profile.last_purchase_at) : "—"} />
            <Line label="Saldo devedor" value={formatCurrency(profile.balance_due)} danger={profile.balance_due > 0} />
            {profile.overdue_total > 0 && <Line label="Em atraso" value={formatCurrency(profile.overdue_total)} danger />}
            {profile.store_credit > 0 && <Line label="Vale-troca" value={formatCurrency(profile.store_credit)} />}
          </SectionCard>

          <OptInCard customerId={profile.id} />

          {installments.length > 0 && (
            <SectionCard title="Parcelas em aberto" icon="calendar-outline">
              {installments.map((i) => (
                <Row
                  key={i.id}
                  title={`Parcela ${i.installment_number}/${i.total_installments}`}
                  subtitle={`${i.overdue ? "Venceu" : "Vence"} em ${formatIsoDate(i.due_date)}`}
                  value={formatCurrency(i.balance)}
                  danger={i.overdue}
                />
              ))}
            </SectionCard>
          )}

          <SectionCard title="Últimas compras" icon="cart-outline">
            {sales.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                Nenhuma compra ainda.
              </ThemedText>
            ) : (
              sales.map((s) => (
                <Row
                  key={s.id}
                  title={s.products || `${s.items_count} itens`}
                  subtitle={[
                    formatDateTime(s.created_at),
                    paymentMethodName(s.payment_method),
                    s.status === "canceled" ? "Cancelada" : s.returned_total > 0 ? "Com devolução" : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  value={formatCurrency(s.total_amount)}
                />
              ))
            )}
          </SectionCard>

          {products.length > 0 && (
            <SectionCard title="O que mais compra" icon="heart-outline">
              {products.map((p) => (
                <Row
                  key={p.name}
                  title={p.name}
                  subtitle={`${formatNumber(p.quantity)} un · última em ${formatDate(p.last_bought_at)}`}
                  value={formatCurrency(p.total)}
                />
              ))}
            </SectionCard>
          )}
        </>
      )}
    </ScrollView>
  );
}

/** Consentimento do cliente para receber promoções no WhatsApp. */
function OptInCard({ customerId }: { customerId: string }) {
  const { data, setData } = useResource((signal) => GetCustomer(customerId, signal), [customerId], {
    errorMessage: "Não foi possível carregar o cliente.",
  });
  const [saving, setSaving] = useState(false);
  if (!data) return null;

  const change = async (optIn: boolean) => {
    haptics.select();
    setSaving(true);
    setData({ ...data, whatsapp_marketing_opt_in: optIn });
    try {
      await SetCustomerOptIn(customerId, optIn);
    } catch (error) {
      haptics.error();
      setData(data);
      Alert.alert("Erro", getApiErrorMessage(error, "Não foi possível salvar a preferência."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="flex-row items-center gap-three rounded-three bg-paper p-three">
      <View className="flex-1 gap-half">
        <ThemedText type="smallBold">Promoções no WhatsApp</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" className="text-xs">
          Ative só se o cliente autorizou receber.
        </ThemedText>
      </View>
      <Switch
        value={Boolean(data.whatsapp_marketing_opt_in)}
        onValueChange={change}
        disabled={saving}
        trackColor={{ true: BrandColor }}
        accessibilityLabel="Promoções no WhatsApp"
      />
    </View>
  );
}

function Payments({ customerId }: { customerId: string }) {
  const insets = useSafeAreaInsets();
  const [totalPaid, setTotalPaid] = useState<number | null>(null);
  const list = usePaginatedList<CustomerPayment>(
    async (page, signal) => {
      const response = await ListCustomerPayments(customerId, page, PER_PAGE, signal);
      setTotalPaid(response.total_paid ?? 0);
      return { items: response.data ?? [], total: response.total, hasMore: page * PER_PAGE < (response.total ?? 0) };
    },
    [customerId],
    "Não foi possível carregar os pagamentos.",
  );

  return (
    <FlatList
      data={list.loading ? [] : list.items}
      // A mesma venda pode gerar entrada e parcela.
      keyExtractor={(p) => `${p.kind}-${p.id}`}
      contentContainerClassName="w-full max-w-content self-center gap-two p-three"
      contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={BrandColor} />}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        totalPaid !== null && list.items.length > 0 ? (
          <View className="mb-one rounded-three bg-paper p-three">
            <Line label="Total pago até hoje" value={formatCurrency(totalPaid)} />
          </View>
        ) : null
      }
      ListEmptyComponent={
        list.loading ? (
          <CardListSkeleton values={0} />
        ) : (
          <EmptyState
            icon="cash-outline"
            message={list.error ?? "Nenhum pagamento registrado."}
            error={Boolean(list.error)}
            onRetry={list.error ? list.refresh : undefined}
          />
        )
      }
      ListFooterComponent={list.loadingMore ? <ActivityIndicator color={BrandColor} /> : null}
      renderItem={({ item }) => (
        <View className="rounded-three border border-line bg-paper p-three">
          <Row
            title={PAYMENT_KIND[item.kind] ?? "Pagamento"}
            subtitle={[
              formatDateTime(item.paid_at),
              item.payment_method_name || (item.payment_method && paymentMethodName(item.payment_method)),
              item.user_name,
            ]
              .filter(Boolean)
              .join(" · ")}
            value={formatCurrency(item.amount)}
          />
          {item.notes ? (
            <ThemedText type="small" themeColor="textSecondary" className="mt-one text-xs">
              {item.notes}
            </ThemedText>
          ) : null}
        </View>
      )}
    />
  );
}

function Line({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-two">
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" className={danger ? "text-danger" : ""}>
        {value}
      </ThemedText>
    </View>
  );
}

function Row({ title, subtitle, value, danger }: { title: string; subtitle: string; value: string; danger?: boolean }) {
  return (
    <View className="flex-row items-center gap-three">
      <View className="flex-1 gap-half">
        <ThemedText type="smallBold" numberOfLines={2}>
          {title}
        </ThemedText>
        <ThemedText type="small" className={`text-xs ${danger ? "text-danger" : "text-muted"}`}>
          {subtitle}
        </ThemedText>
      </View>
      <ThemedText type="smallBold" className={danger ? "text-danger" : ""}>
        {value}
      </ThemedText>
    </View>
  );
}
