import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router } from "./_core/trpc";
import { learningRouter } from "./routers/learning";
import { socialRouter } from "./routers/social";
import { dictionaryRouter } from "./routers/dictionary";
import { lexicalCoverageRouter } from "./lexicalCoverage";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => { const options = getSessionCookieOptions(ctx.req); ctx.res.clearCookie(COOKIE_NAME, { ...options, maxAge: -1 }); return { success: true } as const; }),
  }),
  learning: learningRouter,
  dictionary: dictionaryRouter,
  lexicalCoverage: lexicalCoverageRouter,
  social: socialRouter,
});

export type AppRouter = typeof appRouter;
