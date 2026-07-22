// Better Auth CLI entry point only. Runtime code must call the lazy getAuth() accessor.
import { getAuth } from "../src/server/auth";

export const auth = getAuth();
