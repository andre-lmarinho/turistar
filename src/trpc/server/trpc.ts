import { initTRPC } from "@trpc/server";
import superjson from "superjson";

import type { TRPCContext } from "./createContext";

export const { procedure, router, createCallerFactory } = initTRPC.context<TRPCContext>().create({
  // Keeps IDs and database details out of the response.
  errorFormatter: ({ shape }) => ({ ...shape, message: shape.data.code }),
  transformer: superjson,
});
