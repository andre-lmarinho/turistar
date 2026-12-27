import type { SupabaseClient } from "@supabase/supabase-js";
import { AuthSessionMissingError } from "@supabase/supabase-js";

import type { Database, Tables, TablesInsert } from "@/supabase/types";

import planFixture from "../../fixtures/plan.json";

type SnapshotRow = (typeof planFixture)["plan"]["snapshots"][number];
type EventRow = {
  event_id: string;
  plan_id: string;
  version: number;
  event_type: string;
  payload: unknown;
  created_at: string;
  actor_id: string | null;
};

type PlanState = {
  plan_id: string;
  public_slug: string;
  title: string;
  snapshots: SnapshotRow[];
  events: EventRow[];
};

type Functions = Database["public"]["Functions"];
type PlanRow = Omit<Tables<"plans">, "created_at">;
type PlanMemberRow = Omit<Tables<"plan_members">, "created_by">;
type ProfileRow = Pick<Tables<"profiles">, "id" | "slug" | "display_name" | "avatar_url">;
type BudgetEntryRow = Tables<"budget_entries">;

const DEFAULT_OWNER_ID = "e2e-owner";
const DEFAULT_MEMBER_ID = "e2e-member";
const DEFAULT_DESTINATION = "E2E Destination";
const DEFAULT_DESTINATION_COUNTRY = "BR";

type EventInput = {
  id: string;
  type: string;
  payload: unknown;
};

type RpcParams = {
  create_full_plan: Functions["create_full_plan"]["Args"];
  append_plan_events: {
    plan_id: string;
    base_version?: number | string | null;
    events?: EventInput[];
    snapshot_state?: SnapshotRow["state"] | null;
  };
  add_plan_member_by_email: Functions["add_plan_member_by_email"]["Args"];
  get_user_plan_summaries: Record<string, never>;
};

type EqFilters = Record<string, unknown>;
type GtFilters = Record<string, number>;

type OrderFilter = {
  column: string;
  ascending: boolean;
};

function clonePlan(): PlanState {
  return JSON.parse(JSON.stringify(planFixture.plan)) as PlanState;
}

function applyEqFilters<T extends Record<string, unknown>>(rows: T[], eq: EqFilters) {
  const entries = Object.entries(eq);
  if (!entries.length) {
    return rows;
  }
  return rows.filter((row) => entries.every(([key, value]) => row[key as keyof T] === value));
}

function compareValues(a: unknown, b: unknown, ascending: boolean): number {
  if (a == null && b == null) {
    return 0;
  }
  if (a == null) {
    return ascending ? 1 : -1;
  }
  if (b == null) {
    return ascending ? -1 : 1;
  }
  if (typeof a === "number" && typeof b === "number") {
    return ascending ? a - b : b - a;
  }
  const aText = typeof a === "string" ? a : String(a);
  const bText = typeof b === "string" ? b : String(b);
  const result = aText.localeCompare(bText);
  return ascending ? result : -result;
}

class MockRealtimeChannel {
  on() {
    return this;
  }

  subscribe() {
    return this;
  }

  async unsubscribe() {
    return { error: null };
  }
}

type TableName = "plan_snapshots" | "plan_events" | "plans" | "plan_members" | "profiles" | "budget_entries";

class MockQueryBuilder<TTable extends TableName> {
  private eqFilters: EqFilters = {};
  private gtFilters: GtFilters = {};
  private orderFilters: OrderFilter[] = [];
  private insertData: TablesInsert<"budget_entries"> | null = null;
  private updateData: Record<string, unknown> | null = null;
  private deleteRequested = false;

  constructor(
    private table: TTable,
    private client: MockSupabaseClientImpl
  ) {}

  select() {
    return this;
  }

  insert(data: TablesInsert<"budget_entries">) {
    this.insertData = data;
    return this;
  }

  update(data: Record<string, unknown>) {
    this.updateData = data;
    return this;
  }

  delete() {
    this.deleteRequested = true;
    return this;
  }

  eq(column: string, value: unknown) {
    this.eqFilters[column] = value;
    return this;
  }

  gt(column: string, value: number) {
    this.gtFilters[column] = value;
    return this;
  }

  order(column: string, options?: { ascending?: boolean }) {
    this.orderFilters.push({
      column,
      ascending: options?.ascending ?? true,
    });
    return this;
  }

  async maybeSingle() {
    const mutationResult = await this.runMutation();
    if (mutationResult) {
      const rows = Array.isArray(mutationResult.data)
        ? mutationResult.data
        : mutationResult.data
          ? [mutationResult.data]
          : [];
      const [first] = rows;
      return { data: first ?? null, error: mutationResult.error ?? null };
    }

    const rows = await this.fetchRows();
    const [first] = rows;
    return { data: first ?? null, error: null };
  }

  async single() {
    const mutationResult = await this.runMutation();
    if (mutationResult) {
      const rows = Array.isArray(mutationResult.data)
        ? mutationResult.data
        : mutationResult.data
          ? [mutationResult.data]
          : [];
      const [first] = rows;
      if (!first) {
        return { data: null, error: mutationResult.error ?? new Error("No rows found") };
      }
      return { data: first, error: mutationResult.error ?? null };
    }

    const rows = await this.fetchRows();
    const [first] = rows;
    if (!first) {
      return { data: null, error: new Error("No rows found") };
    }
    return { data: first, error: null };
  }

  // biome-ignore lint/suspicious/noThenProperty: QueryBuilder needs to be thenable to match Supabase API
  then<TResult1 = { data: unknown; error: null }, TResult2 = never>(
    onfulfilled?: ((value: { data: unknown; error: null }) => TResult1 | Promise<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | Promise<TResult2>) | null
  ) {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async execute() {
    const mutationResult = await this.runMutation();
    if (mutationResult) {
      return mutationResult;
    }

    const rows = await this.fetchRows();
    return { data: rows, error: null };
  }

  private async fetchRows() {
    const rows = (await this.client.queryTable(this.table, this.eqFilters, this.gtFilters)) as Array<
      Record<string, unknown>
    >;
    return this.applyOrderFilters(rows);
  }

  private async runMutation() {
    if (this.insertData !== null) {
      return this.client.insertBudgetEntryRow(this.insertData);
    }

    if (this.updateData !== null && this.table === "plans") {
      return this.client.updatePlanRow(this.eqFilters, this.updateData);
    }

    if (this.updateData !== null && this.table === "budget_entries") {
      return this.client.updateBudgetEntryRows(this.eqFilters, this.updateData);
    }

    if (this.deleteRequested && this.table === "budget_entries") {
      return this.client.deleteBudgetEntryRows(this.eqFilters);
    }

    return null;
  }

  private applyOrderFilters(rows: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
    if (this.orderFilters.length === 0) {
      return rows;
    }
    return rows.slice().sort((a, b) => {
      for (const filter of this.orderFilters) {
        const result = compareValues(a[filter.column], b[filter.column], filter.ascending);
        if (result !== 0) {
          return result;
        }
      }
      return 0;
    });
  }
}

class MockSupabaseClientImpl {
  private plan: PlanState;
  private currentVersion: number;
  private plans: PlanRow[] = [];
  private profiles: ProfileRow[] = [];
  private planMembers: PlanMemberRow[] = [];
  private budgetEntries: BudgetEntryRow[] = [];

  auth = {
    getSession: async () => ({ data: { session: null }, error: null }),
    getUser: async () => ({ data: { user: null }, error: new AuthSessionMissingError() }),
    exchangeCodeForSession: async () => ({
      data: { session: null },
      error: new AuthSessionMissingError(),
    }),
    onAuthStateChange: (callback: (event: "INITIAL_SESSION", session: null) => void) => {
      queueMicrotask(() => callback("INITIAL_SESSION", null));
      return { data: { subscription: { unsubscribe: () => undefined } } };
    },
  };

  constructor() {
    this.plan = clonePlan();
    this.currentVersion = this.plan.snapshots.at(-1)?.version ?? 0;
    this.resetState();
  }

  resetState() {
    this.plan = clonePlan();
    this.currentVersion = this.plan.snapshots.at(-1)?.version ?? 0;
    const planId = this.plan.plan_id;
    this.plans = [
      {
        id: planId,
        public_slug: this.plan.public_slug,
        title: this.plan.title,
        description: null,
        currency: "USD",
        cover_image: null,
        user_id: DEFAULT_OWNER_ID,
        start_date: "2024-01-01",
        end_date: "2024-01-05",
        destination_name: DEFAULT_DESTINATION,
        destination_country: DEFAULT_DESTINATION_COUNTRY,
        latitude: -13.58,
        longitude: -38.92,
      },
    ];
    this.profiles = [
      {
        id: DEFAULT_OWNER_ID,
        slug: "e2e-owner",
        display_name: "E2E Owner",
        avatar_url: null,
      },
      {
        id: DEFAULT_MEMBER_ID,
        slug: "e2e-member",
        display_name: "E2E Member",
        avatar_url: null,
      },
    ];
    this.planMembers = [
      {
        plan_id: planId,
        user_id: DEFAULT_OWNER_ID,
        tier: "admin",
        created_at: "2024-01-01T00:00:00.000Z",
      },
      {
        plan_id: planId,
        user_id: DEFAULT_MEMBER_ID,
        tier: "member",
        created_at: "2024-01-02T00:00:00.000Z",
      },
    ];
    this.budgetEntries = [];
  }

  private syncPlanRow(overrides: Partial<PlanRow> = {}) {
    const planRow = this.plans.find((row) => row.id === this.plan.plan_id);
    if (!planRow) {
      return;
    }
    planRow.title = this.plan.title;
    planRow.public_slug = this.plan.public_slug;
    Object.assign(planRow, overrides);
  }

  async updatePlanRow(eq: EqFilters, data: Record<string, unknown>) {
    const matchingPlans = this.plans.filter((row) =>
      Object.entries(eq).every(([key, value]) => row[key as keyof PlanRow] === value)
    );
    matchingPlans.forEach((row) => {
      Object.assign(row, data);
    });
    return { data: matchingPlans, error: null };
  }

  async insertBudgetEntryRow(entry: TablesInsert<"budget_entries">) {
    const row = { id: crypto.randomUUID(), day: null, ...entry };
    this.budgetEntries.push(row);
    return { data: [{ ...row }], error: null };
  }

  async updateBudgetEntryRows(eq: EqFilters, data: Record<string, unknown>) {
    const matchingEntries = this.budgetEntries.filter((row) =>
      Object.entries(eq).every(([key, value]) => row[key as keyof BudgetEntryRow] === value)
    );

    matchingEntries.forEach((row) => {
      Object.assign(row, data);
    });

    return { data: matchingEntries.map((row) => ({ ...row })), error: null };
  }

  async deleteBudgetEntryRows(eq: EqFilters) {
    const matches = (row: BudgetEntryRow) =>
      Object.entries(eq).every(([key, value]) => row[key as keyof BudgetEntryRow] === value);
    const deletedRows = this.budgetEntries.filter(matches);
    this.budgetEntries = this.budgetEntries.filter((row) => !matches(row));

    return { data: deletedRows.map((row) => ({ ...row })), error: null };
  }

  rpc<TName extends keyof RpcParams>(name: TName, params: RpcParams[TName]) {
    const result = this.runRpc(name, params);
    return Object.assign(result, {
      single: async () => {
        const { data, error } = await result;
        return { data: Array.isArray(data) ? data[0] : data, error };
      },
    });
  }

  private async runRpc<TName extends keyof RpcParams>(
    name: TName,
    params: RpcParams[TName]
  ): Promise<{ data: unknown; error: Error | null }> {
    switch (name) {
      case "create_full_plan": {
        const rpcParams = params as RpcParams["create_full_plan"];
        this.resetState();
        this.plan.title = rpcParams._title;
        this.syncPlanRow({
          start_date: rpcParams._start_date,
          end_date: rpcParams._end_date,
          destination_name: rpcParams._dest_name,
          destination_country: rpcParams._dest_country ?? null,
          latitude: rpcParams._dest_lat ?? null,
          longitude: rpcParams._dest_long ?? null,
        });
        const snapshot = this.plan.snapshots[0];
        snapshot.updated_at = new Date().toISOString();
        this.currentVersion = snapshot.version ?? 0;
        return {
          data: {
            result_plan_id: this.plan.plan_id,
          },
          error: null,
        };
      }
      case "append_plan_events": {
        const rpcParams = params as RpcParams["append_plan_events"];
        const planId = rpcParams.plan_id;
        const baseVersion = Number(rpcParams.base_version ?? 0);
        const events: EventInput[] = rpcParams.events ?? [];

        if (planId !== this.plan.plan_id) {
          return { data: null, error: new Error("Unknown plan") };
        }
        if (baseVersion !== this.currentVersion) {
          return {
            data: {
              version: this.currentVersion,
              inserted_events: [] as EventRow[],
            },
            error: null,
          };
        }

        const inserted: EventRow[] = events.map((event: EventInput) => {
          this.currentVersion += 1;
          const stored: EventRow = {
            event_id: event.id,
            plan_id: planId,
            version: this.currentVersion,
            event_type: event.type,
            payload: event.payload,
            created_at: new Date().toISOString(),
            actor_id: DEFAULT_OWNER_ID,
          };
          this.plan.events.push(stored);
          return stored;
        });

        const snapshot = this.plan.snapshots[0];
        snapshot.version = this.currentVersion;
        if (rpcParams.snapshot_state) {
          snapshot.state = rpcParams.snapshot_state;
        }
        snapshot.updated_at = new Date().toISOString();

        return {
          data: {
            version: this.currentVersion,
            inserted_events: inserted,
          },
          error: null,
        };
      }
      case "add_plan_member_by_email": {
        const rpcParams = params as RpcParams["add_plan_member_by_email"];
        const trimmedEmail = rpcParams._email.trim();
        const [slug] = trimmedEmail.split("@");
        const userId = `user-${slug}`;
        if (!this.profiles.some((profile) => profile.id === userId)) {
          this.profiles.push({
            id: userId,
            slug,
            display_name: slug,
            avatar_url: null,
          });
        }
        if (
          !this.planMembers.some(
            (member) => member.plan_id === rpcParams._plan_id && member.user_id === userId
          )
        ) {
          this.planMembers.push({
            plan_id: rpcParams._plan_id,
            user_id: userId,
            tier: rpcParams._tier ?? "member",
            created_at: new Date().toISOString(),
          });
        }
        return { data: [{ user_id: userId, tier: rpcParams._tier }], error: null };
      }
      case "get_user_plan_summaries": {
        const planIds = this.planMembers
          .filter((member) => member.user_id === DEFAULT_OWNER_ID)
          .map((member) => member.plan_id);

        const result = this.plans
          .filter(({ id }) => planIds.includes(id))
          .map((plan) => ({
            id: plan.id,
            title: plan.title,
            start_date: plan.start_date,
            end_date: plan.end_date,
            cover_image: plan.cover_image,
            destination_name: plan.destination_name,
            destination_country: plan.destination_country,
            activity_count:
              this.plan.snapshots
                .at(-1)
                ?.state.days.reduce((total, day) => total + day.activities.length, 0) ?? 0,
          }));

        return { data: result, error: null };
      }
      default:
        return { data: null, error: new Error(`Unsupported RPC: ${name}`) };
    }
  }

  from(table: TableName) {
    return new MockQueryBuilder(table, this);
  }

  channel() {
    return new MockRealtimeChannel();
  }

  queryTable(table: TableName, eq: EqFilters, gt: GtFilters) {
    switch (table) {
      case "plan_snapshots": {
        const rows = applyEqFilters(this.plan.snapshots, eq);
        return rows.map((row) => ({ ...row }));
      }
      case "plan_events": {
        let rows = applyEqFilters(this.plan.events, eq);
        if (gt.version != null) {
          rows = rows.filter((row) => row.version > gt.version);
        }
        return rows.map((row) => ({ ...row }));
      }
      case "plans": {
        const rows = applyEqFilters(this.plans, eq);
        return rows.map((row) => ({
          ...row,
          plan_members: this.planMembers.filter((member) => member.plan_id === row.id),
        }));
      }
      case "plan_members": {
        const rows = applyEqFilters(this.planMembers, eq);
        return rows.map((row) => ({
          ...row,
          profiles: this.profiles.find((profile) => profile.id === row.user_id) ?? null,
        }));
      }
      case "profiles": {
        const rows = applyEqFilters(this.profiles, eq);
        return rows.map((row) => ({ ...row }));
      }
      case "budget_entries": {
        const rows = applyEqFilters(this.budgetEntries, eq);
        return rows.map((row) => ({ ...row }));
      }
      default:
        return [];
    }
  }
}

const GLOBAL_KEY = "__E2E_SUPABASE_CLIENT__";

type SupabaseMockGlobal = typeof globalThis & {
  [GLOBAL_KEY]?: SupabaseClient<Database>;
};

export function getSupabaseMock(): SupabaseClient<Database> {
  const globalScope = globalThis as SupabaseMockGlobal;
  globalScope[GLOBAL_KEY] ??= new MockSupabaseClientImpl() as unknown as SupabaseClient<Database>;
  return globalScope[GLOBAL_KEY];
}
