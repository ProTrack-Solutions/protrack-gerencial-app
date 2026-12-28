import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BillCard } from "@/components/payable/bill-card";
import { NewBillSheet, PayBillSheet, ScheduleBillSheet } from "@/components/payable/bill-sheets";
import { SearchInput } from "@/components/sale/search-input";
import { ThemedText } from "@/components/themed-text";
import { EmptyState } from "@/components/ui/empty-state";
import { Fab } from "@/components/ui/fab";
import { FilterChips } from "@/components/ui/filter-chips";
import { LinearGradient } from "@/components/ui/linear-gradient";
import { CardListSkeleton, SummarySkeleton } from "@/components/ui/list-skeletons";
import { ScreenHeader } from "@/components/ui/screen-header";
import { BrandColor, Gradients } from "@/constants/theme";
import { useSideMenu } from "@/contexts/side-menu-context";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useFocusReload } from "@/hooks/use-focus-reload";
import { usePaginatedList } from "@/hooks/use-paginated-list";
import type { BillPayable, BillStatusFilter } from "@/interfaces/bills-payable.interface";
import { ListBillsPayable } from "@/service/bills-payable.service";
import { formatCurrency } from "@/utils/format";

const PER_PAGE = 20;

type Filter = BillStatusFilter | "all";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "overdue", label: "Vencidas" },
  { value: "pending", label: "Pendentes" },
  { value: "paid", label: "Pagas" },
];

type Totals = { payable: number; overdue: number; scheduled: number };

export default function BillsPayableScreen() {
  const insets = useSafeAreaInsets();
  const sideMenu = useSideMenu();
  const [searchText, setSearchText] = useState("");
  const search = useDebouncedValue(searchText.trim(), 400);
  const [status, setStatus] = useState<Filter>("all");
  const [totals, setTotals] = useState<Totals | null>(null);
  const [creating, setCreating] = useState(false);
  const [action, setAction] = useState<{ type: "pay" | "schedule"; bill: BillPayable } | null>(null);

  const list = usePaginatedList(
    async (page, signal) => {
      const response = await ListBillsPayable(
        { page, perPage: PER_PAGE, search, status: status === "all" ? undefined : status },
        signal,
      );
      setTotals({
        payable: response.total_payable ?? 0,
        overdue: response.total_overdue ?? 0,
        scheduled: response.total_scheduled ?? 0,
      });
      const items = response.data ?? [];
      // Os totais de páginas ignoram os filtros: há mais enquanto vierem páginas cheias.
      return { items, hasMore: items.length === PER_PAGE };
    },
    [search, status],
    "Não foi possível carregar as contas a pagar.",
  );
  useFocusReload(list.reload);

  const filtered = Boolean(search) || status !== "all";
  const closeAction = () => setAction(null);

  return (
    <View className="flex-1 bg-surface">
      <ScreenHeader
        title="Contas a Pagar"
        subtitle="Boletos, fornecedores e despesas."
        leading={{ type: "menu", onPress: sideMenu.open }}
      />

      <View className="border-b-hairline border-line px-three py-three">
        <SearchInput
          placeholder="Fornecedor ou descrição"
          value={searchText}
          onChangeText={setSearchText}
          returnKeyType="search"
        />
      </View>

      <FlatList
        data={list.loading ? [] : list.items}
        keyExtractor={(b) => b.id}
        contentContainerClassName="w-full max-w-content self-center gap-two p-three"
        contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={list.refresh} tintColor={BrandColor} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={
          <View className="mb-one gap-three">
            {totals ? <Summary totals={totals} /> : list.loading ? <SummarySkeleton /> : null}
            <FilterChips options={FILTERS} value={status} onChange={setStatus} />
          </View>
        }
        ListEmptyComponent={
          list.loading ? (
            <CardListSkeleton values={2} />
          ) : (
            <EmptyState
              icon="document-text-outline"
              message={list.error ?? (filtered ? "Nenhuma conta encontrada." : "Nenhuma conta cadastrada ainda.")}
              error={Boolean(list.error)}
              onRetry={list.error ? list.refresh : undefined}
            />
          )
        }
        ListFooterComponent={
          list.loadingMore ? (
            <View className="py-three">
              <ActivityIndicator color={BrandColor} />
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <BillCard
            bill={item}
            onPay={() => setAction({ type: "pay", bill: item })}
            onSchedule={() => setAction({ type: "schedule", bill: item })}
          />
        )}
      />

      <Fab label="Nova conta" onPress={() => setCreating(true)} />

      {creating && <NewBillSheet onClose={() => setCreating(false)} onDone={list.reload} />}
      {action?.type === "pay" && <PayBillSheet bill={action.bill} onClose={closeAction} onDone={list.reload} />}
      {action?.type === "schedule" && <ScheduleBillSheet bill={action.bill} onClose={closeAction} onDone={list.reload} />}
    </View>
  );
}

function Summary({ totals }: { totals: Totals }) {
  return (
    <LinearGradient
      colors={Gradients.primary}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      className="gap-three rounded-four p-four"
    >
      <View className="gap-half">
        <ThemedText type="small" className="text-white/85">
          Total a pagar
        </ThemedText>
        <ThemedText className="text-[28px] leading-9 font-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
          {formatCurrency(totals.payable)}
        </ThemedText>
      </View>
      <View className="flex-row gap-two">
        {[
          { label: "Vencidas", value: totals.overdue },
          { label: "Agendadas", value: totals.scheduled },
        ].map((item) => (
          <View key={item.label} className="flex-1 gap-half rounded-three bg-white/15 p-three">
            <ThemedText type="small" className="text-xs text-white/85">
              {item.label}
            </ThemedText>
            <ThemedText className="font-bold text-white" numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(item.value)}
            </ThemedText>
          </View>
        ))}
      </View>
    </LinearGradient>
  );
}
