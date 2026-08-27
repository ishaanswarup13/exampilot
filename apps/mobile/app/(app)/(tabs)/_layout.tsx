import { Tabs, useRouter } from "expo-router";
import { Pressable, Text } from "react-native";
import { colors } from "../../../lib/theme";

/** Text-only settings entry point — avoids pulling in an icon library for one glyph. */
function SettingsHeaderButton() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Settings"
      hitSlop={12}
      onPress={() => router.push("/(app)/settings")}
      style={{ paddingHorizontal: 12, paddingVertical: 6 }}
    >
      <Text style={{ color: colors.soft, fontSize: 13, fontWeight: "700" }}>Settings</Text>
    </Pressable>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.paper },
        headerTitleStyle: { color: colors.ink, fontWeight: "700" },
        headerShadowVisible: false,
        headerRight: () => <SettingsHeaderButton />,
        tabBarStyle: { backgroundColor: colors.paper, borderTopColor: colors.line },
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.soft,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700", textTransform: "uppercase" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="subjects" options={{ title: "Subjects" }} />
      <Tabs.Screen name="exams" options={{ title: "Exams" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
    </Tabs>
  );
}
