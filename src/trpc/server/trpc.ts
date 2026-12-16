import { initTRPC } from "@trpc/server";
import superjson from "superjson";

import type { createTRPCInnerContext } from "./createContext";

export const tRPCContext = initTRPC.context<typeof createTRPCInnerContext>().create({
  // Keeps IDs and database details out of the response.
  errorFormatter: ({ shape }) => ({ ...shape, message: shape.data.code }),
  transformer: superjson,
});

export const router = tRPCContext.router;
export const middleware = tRPCContext.middleware;
export const createCallerFactory = tRPCContext.createCallerFactory;
