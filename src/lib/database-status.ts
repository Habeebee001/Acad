// Public-safe categories only. Never return driver messages, URLs, SQL or credentials.
export function databaseFailureCode(error: unknown): string {
 const e = error as { code?: string; message?: string; cause?: unknown } | null;
 const text = `${e?.code || ""} ${e?.message || ""}`.toLowerCase();
 if (/unauthori[sz]ed|authentication|invalid.*token|token.*expired|jwt|status.?401|status.?403/.test(text)) return "DATABASE_AUTHENTICATION";
 if (/enoent|enotdir/.test(text)) return "DATABASE_MIGRATION_FILES";
 if (/no such table|no such column|syntax error|sqlite_error/.test(text)) return "DATABASE_SCHEMA";
 if (/fetch failed|econn|enotfound|timeout|network|socket|status.?50[234]/.test(text)) return "DATABASE_CONNECTION";
 if (e?.cause && e.cause !== error) return databaseFailureCode(e.cause);
 return "DATABASE_UNAVAILABLE";
}
