import { useState } from "react";
import { Link } from "expo-router";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/Screen";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { useAuth } from "../../lib/auth/AuthProvider";
import { colors, spacing, typography } from "../../lib/theme";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    const { error: signInError } = await signIn(email.trim(), password);
    setBusy(false);
    if (signInError) setError(signInError);
    // On success, the root layout's Stack.Protected guard swaps to (app)
    // automatically once the auth-state listener updates the session.
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Text style={typography.label}>ExamPilot</Text>
          <Text style={typography.title}>Welcome back</Text>
          <Text style={styles.tagline}>Let&apos;s pick up where you left off.</Text>
        </View>

        <View style={styles.form}>
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@school.edu"
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <TextField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={busy ? "Signing in…" : "Sign in"} onPress={submit} loading={busy} />
        </View>

        <Link href="/(auth)/signup" style={styles.switchLink}>
          New here? Create an account
        </Link>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, justifyContent: "center" },
  header: { marginBottom: spacing.xl, gap: spacing.xs },
  tagline: { ...typography.hint, color: colors.success, fontStyle: "italic" },
  form: { gap: spacing.md },
  error: { color: colors.accent, fontSize: 13 },
  switchLink: {
    marginTop: spacing.xl,
    textAlign: "center",
    color: colors.soft,
    fontSize: 13,
  },
});
