import { useState } from "react";
import { Link } from "expo-router";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../components/Screen";
import { TextField } from "../../components/TextField";
import { Button } from "../../components/Button";
import { useAuth } from "../../lib/auth/AuthProvider";
import { colors, spacing, typography } from "../../lib/theme";

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    const { error: signUpError } = await signUp(email.trim(), password, name.trim());
    setBusy(false);
    if (signUpError) {
      setError(signUpError);
      return;
    }
    // If email confirmation is enabled for the project there is no session
    // yet; if it's disabled, the auth-state listener flips us into (app)
    // automatically. Either way, tell the student what to expect.
    setDone(true);
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.header}>
          <Text style={typography.label}>ExamPilot</Text>
          <Text style={typography.title}>Start your plan</Text>
          <Text style={styles.tagline}>One page, every exam.</Text>
        </View>

        {done ? (
          <Text style={styles.body}>
            Account created. If email confirmation is required for this project, check your inbox
            — otherwise you&apos;ll be signed in automatically.
          </Text>
        ) : (
          <View style={styles.form}>
            <TextField label="Name" value={name} onChangeText={setName} placeholder="Alex" />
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
              autoComplete="password-new"
              textContentType="newPassword"
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button
              label={busy ? "Creating account…" : "Create account"}
              onPress={submit}
              loading={busy}
            />
          </View>
        )}

        <Link href="/(auth)" style={styles.switchLink}>
          Already have an account? Sign in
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
  body: { ...typography.body, lineHeight: 22 },
  error: { color: colors.accent, fontSize: 13 },
  switchLink: {
    marginTop: spacing.xl,
    textAlign: "center",
    color: colors.soft,
    fontSize: 13,
  },
});
