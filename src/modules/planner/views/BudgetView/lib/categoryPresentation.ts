import type { CategoryKey } from "@/features/budget/types";
import { Bus, FileText, Hotel, ShoppingCart, Ticket, Utensils } from "@/ui/components/display";

export const CATEGORY_META = {
  transport: { labelKey: "categoryTransport", icon: Bus, color: "var(--chart-1)" },
  lodging: { labelKey: "categoryLodging", icon: Hotel, color: "var(--chart-2)" },
  food: { labelKey: "categoryFood", icon: Utensils, color: "var(--chart-3)" },
  activities: { labelKey: "categoryActivities", icon: Ticket, color: "var(--chart-4)" },
  shopping: { labelKey: "categoryShopping", icon: ShoppingCart, color: "var(--chart-5)" },
  documents: { labelKey: "categoryDocuments", icon: FileText, color: "var(--chart-6)" },
} as const satisfies Record<CategoryKey, unknown>;
