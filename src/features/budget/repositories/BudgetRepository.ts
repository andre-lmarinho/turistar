import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import type { Entry, EntryInput } from "../types";

export class BudgetRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async fetchEntries(planId: string): Promise<Entry[]> {
    const { data, error } = await this.client
      .from("budget_entries")
      .select("id, description, category, amount, day")
      .eq("plan_id", planId);

    if (error) throw new SupabaseError({ operation: "fetchEntries", identifiers: { planId }, error });

    return data as Entry[];
  }

  async createEntry(planId: string, entry: EntryInput): Promise<string> {
    const { data, error } = await this.client
      .from("budget_entries")
      .insert({ plan_id: planId, ...entry })
      .select("id")
      .single();

    if (error) throw new SupabaseError({ operation: "createEntry", identifiers: { planId }, error });

    return data.id;
  }

  // `single` turns a write that matched no row into an error.
  async updateEntry({ id, ...changes }: Entry): Promise<void> {
    const { error } = await this.client
      .from("budget_entries")
      .update(changes)
      .eq("id", id)
      .select("id")
      .single();

    if (error) {
      throw new SupabaseError({ operation: "updateEntry", identifiers: { entryId: id }, error });
    }
  }

  async deleteEntry(entryId: string): Promise<void> {
    const { error } = await this.client
      .from("budget_entries")
      .delete()
      .eq("id", entryId)
      .select("id")
      .single();

    if (error) throw new SupabaseError({ operation: "deleteEntry", identifiers: { entryId }, error });
  }
}
