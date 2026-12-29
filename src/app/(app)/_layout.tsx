import { Stack } from "expo-router";

import { SideMenuProvider } from "@/contexts/side-menu-context";
import { usePushNotifications } from "@/hooks/use-push-notifications";

export default function AppLayout() {
  usePushNotifications();

  return (
    <SideMenuProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </SideMenuProvider>
  );
}
