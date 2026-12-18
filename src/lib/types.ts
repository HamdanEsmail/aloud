import type { FunctionReturnType } from "convex/server";
import type { api } from "../../convex/_generated/api";

/**
 * These types are read straight off the backend functions, so if a function
 * starts returning something different, the pages that use it stop compiling.
 */
export type Session = NonNullable<FunctionReturnType<typeof api.sessions.get>>;
export type Idea = Session["concepts"][number];
export type Flag = Session["flags"][number];
export type Live = NonNullable<FunctionReturnType<typeof api.live.get>>;
export type Exam = NonNullable<FunctionReturnType<typeof api.exams.get>>;
export type Summary = FunctionReturnType<typeof api.sessions.summaries>[number];
