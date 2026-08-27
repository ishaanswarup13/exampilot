import { ScrollView, StyleSheet, Text } from "react-native";
import { Screen } from "../../../components/Screen";
import { PlaceholderCard } from "../../../components/PlaceholderCard";
import { useAuth } from "../../../lib/auth/AuthProvider";
import { spacing, typography } from "../../../lib/theme";

export default function TodayScreen() {
  const { user } = useAuth();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={typography.label}>Signed in as</Text>
        <Text style={styles.email}>{user?.email}</Text>

        <PlaceholderCard
          title="Today's plan"
          body="The revision queue, Build plan, Focus Session and Miss/Move-to-Today flows arrive in the next milestone. This screen only proves navigation + auth for now."
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.xxl },
  email: { ...typography.body, fontWeight: "700", marginBottom: spacing.sm },
});
