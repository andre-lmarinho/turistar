import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseError } from "@/lib/errors";
import type { Database } from "@/supabase/types";

import { CATEGORY_KEYS, type Entry, type EntryInput } from "../types";

type EntryRow = Pick<
  Database["public"]["Tables"]["budget_entries"]["Row"],
  "id" | "description" | "category" | "amount" | "day"
>;

function mapEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    description: row.description ?? "",
    category: CATEGORY_KEYS.find((key) => key === row.category) ?? "transport",
    amount: row.amount ?? 0,
    day: row.day,
  };
}

function toRow({ description, category, amount, day }: EntryInput) {
  return { description, category, amount, day };
}

export class BudgetRepository {
  constructor(private readonly client: SupabaseClient<Database>) {}

  async fetchEntries(planId: string): Promise<Entry[]> {
    const { data, error } = await this.client
      .from("budget_entries")
      .select("id, description, category, amount, day")
      .eq("plan_id", planId);

    if (error) throw new SupabaseError({ operation: "fetchEntries", identifiers: { planId }, error });

    return data.map(mapEntry);
  }

  async createEntry(planId: string, entry: EntryInput): Promise<string> {
    const { data, error } = await this.client
      .from("budget_entries")
      .insert({ plan_id: planId, ...toRow(entry) })
      .select("id")
      .single();

    if (error) throw new SupabaseError({ operation: "createEntry", identifiers: { planId }, error });

    return data.id;
  }

  // `single` turns a write that matched no row into an error.
  async updateEntry(entry: Entry): Promise<void> {
    const { error } = await this.client
      .from("budget_entries")
      .update(toRow(entry))
      .eq("id", entry.id)
      .select("id")
      .single();

    if (error) {
      throw new SupabaseError({ operation: "updateEntry", identifiers: { entryId: entry.id }, error });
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
