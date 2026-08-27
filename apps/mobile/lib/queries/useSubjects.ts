import { useQuery } from "@tanstack/react-query";
import { supabase } from "../supabase";

export type MobileSubject = {
  id: string;
  name: string;
  color: string;
};

/**
 * Milestone 1's proof of end-to-end connectivity: an authenticated,
 * RLS-scoped read of the signed-in student's own subjects — the same
 * `subjects` table and columns the web app's fetchPlannerData reads
 * (see src/lib/data.ts), just trimmed to what the placeholder screen needs.
 * Full Subjects CRUD is a later milestone.
 */
export function useSubjects() {
  return useQuery({
    queryKey: ["mobile", "subjects"],
    queryFn: async (): Promise<MobileSubject[]> => {
      const { data, error } = await supabase
        .from("subjects")
        .select("id, name, color")
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}
