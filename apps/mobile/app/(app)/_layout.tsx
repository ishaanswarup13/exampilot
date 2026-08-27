import { Stack } from "expo-router";
import { colors } from "../../lib/theme";

export default function AppLayout() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="settings"
        options={{
          presentation: "modal",
          title: "Settings",
          headerStyle: { backgroundColor: colors.paper },
          headerTitleStyle: { color: colors.ink },
        }}
      />
    </Stack>
  );
}
