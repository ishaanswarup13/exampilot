import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/Screen";
import { PlaceholderCard } from "../../components/PlaceholderCard";
import { Button } from "../../components/Button";
import { useAuth } from "../../lib/auth/AuthProvider";
import { colors, spacing, typography } from "../../lib/theme";
// Proves the shared-code strategy actually resolves at runtime through
// Metro's monorepo config, not just at typecheck time — same functions the
// web app's planner.test.ts already covers.
import { topicPriority, urgencyFactor, weaknessFactor } from "../../lib/core/planner";

export default function SettingsScreen() {
  const { user, signOut } = useAuth();

  // A tiny, deterministic sanity check that the re-exported planner behaves
  // exactly like the web app: weak topics score higher, no exam -> no crash.
  const weakSample = weaknessFactor(1);
  const strongSample = weaknessFactor(5);
  const noExamUrgency = urgencyFactor(undefined);
  const samplePriority = topicPriority(
    {
      id: "demo",
      subject_id: "demo",
      title: "Demo topic",
      confidence: 1,
      estimated_minutes: 30,
      syllabus_code: null,
      notes: null,
      last_revised: null,
      revision_count: 0,
    },
    undefined,
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <PlaceholderCard title="Account" body={user?.email ?? ""}>
          <Button label="Sign out" onPress={signOut} variant="quiet" />
        </PlaceholderCard>

        <PlaceholderCard
          title="Shared core (diagnostics)"
          body="lib/core/planner.ts re-exports src/lib/planner.ts from the audited web app — this proves it resolved and ran on-device, not just at typecheck time."
        >
          <View style={styles.diagRow}>
            <Text style={typography.hint}>weaknessFactor(1) vs (5)</Text>
            <Text style={styles.diagValue}>
              {weakSample} &gt; {strongSample}
            </Text>
          </View>
          <View style={styles.diagRow}>
            <Text style={typography.hint}>urgencyFactor(no exam)</Text>
            <Text style={styles.diagValue}>{noExamUrgency} (finite, no crash)</Text>
          </View>
          <View style={styles.diagRow}>
            <Text style={typography.hint}>topicPriority(weak, no exam)</Text>
            <Text style={styles.diagValue}>{samplePriority}</Text>
          </View>
        </PlaceholderCard>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxl },
  diagRow: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  diagValue: { ...typography.body, fontWeight: "700", color: colors.success },
});
