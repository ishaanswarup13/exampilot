import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "../lib/theme";

/** Shown once, while the persisted Supabase session is being restored. */
export function LoadingScreen() {
  return (
    <View style={styles.wrap}>
      <ActivityIndicator color={colors.accent} size="large" />
      <Text style={styles.label}>ExamPilot</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: colors.paper,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    color: colors.soft,
  },
});
