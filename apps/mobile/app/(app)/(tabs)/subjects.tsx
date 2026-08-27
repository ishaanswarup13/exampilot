import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../../components/Screen";
import { PlaceholderCard } from "../../../components/PlaceholderCard";
import { useSubjects } from "../../../lib/queries/useSubjects";
import { colors, spacing, typography } from "../../../lib/theme";

/**
 * Milestone 1's live database-connectivity proof: an authenticated,
 * RLS-scoped read of the signed-in student's own `subjects` rows from the
 * same Supabase project the web app uses. Full Subjects CRUD is a later
 * milestone — this just lists names to prove the round trip works.
 */
export default function SubjectsScreen() {
  const { data: subjects, isLoading, isError, error, refetch, isRefetching } = useSubjects();

  return (
    <Screen>
      <PlaceholderCard
        title="Subjects"
        body="Full subject/topic management arrives in a later milestone. Below is a live, RLS-scoped read from your Supabase account, proving iPhone → Supabase Auth → RLS → database end to end."
      >
        {isLoading ? (
          <ActivityIndicator color={colors.accent} style={styles.spinner} />
        ) : isError ? (
          <Text style={styles.error}>
            Couldn&apos;t load subjects: {error instanceof Error ? error.message : "Unknown error"}
          </Text>
        ) : (
          <Text style={styles.count}>
            {subjects!.length} subject{subjects!.length === 1 ? "" : "s"}
          </Text>
        )}
      </PlaceholderCard>

      <FlatList
        style={styles.list}
        data={subjects ?? []}
        keyExtractor={(item) => item.id}
        onRefresh={refetch}
        refreshing={isRefetching}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={typography.body}>{item.name}</Text>
          </View>
        )}
        ListEmptyComponent={
          !isLoading && !isError ? (
            <Text style={typography.hint}>No subjects yet — add some on the web app.</Text>
          ) : null
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  spinner: { marginTop: spacing.sm },
  count: { ...typography.title, fontSize: 28, marginTop: spacing.sm },
  error: { color: colors.accent, fontSize: 13, marginTop: spacing.sm },
  list: { marginTop: spacing.lg },
  row: { paddingVertical: spacing.sm },
  separator: { height: 1, backgroundColor: colors.line },
});
