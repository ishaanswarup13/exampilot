// React Native Supabase client for the ExamPilot mobile app.
//
// Same backend/project as the web app — no new Supabase project, no service
// role key. Only the public URL and the publishable (anon) key belong here;
// see .env.example. Session storage is AsyncStorage (there is no
// localStorage on native), and the URL polyfill is required because
// @supabase/supabase-js expects a spec-compliant `URL` global that
// Hermes/React Native does not provide out of the box.
import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./core/database-types";

const supabaseUrl = process.env["EXPO_PUBLIC_SUPABASE_URL"];
const supabaseAnonKey = process.env["EXPO_PUBLIC_SUPABASE_ANON_KEY"];

if (!supabaseUrl || !supabaseAnonKey) {
  const missing = [
    ...(!supabaseUrl ? ["EXPO_PUBLIC_SUPABASE_URL"] : []),
    ...(!supabaseAnonKey ? ["EXPO_PUBLIC_SUPABASE_ANON_KEY"] : []),
  ];
  throw new Error(
    `Missing Supabase environment variable(s): ${missing.join(", ")}. Copy .env.example to .env and fill in the same project URL/publishable key the web app uses.`,
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Native has no URL bar to land an OAuth/magic-link redirect in.
    detectSessionInUrl: false,
  },
});
