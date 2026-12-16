import { initTRPC } from "@trpc/server";
import superjson from "superjson";

import type { createTRPCInnerContext } from "./createContext";

export const tRPCContext = initTRPC.context<typeof createTRPCInnerContext>().create({
  // Messages can hold IDs and database details. The browser gets the code and onErrorHandler logs the rest.
  errorFormatter: ({ shape }) => ({ ...shape, message: shape.data.code }),
  transformer: superjson,
});

export const router = tRPCContext.router;
export const middleware = tRPCContext.middleware;
export const createCallerFactory = tRPCContext.createCallerFactory;
