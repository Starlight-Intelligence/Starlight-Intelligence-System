import { timingSafeEqual } from "node:crypto";

export const OPERATOR_TOKEN_ENV = "STARLIGHT_OPERATOR_TOKEN";

export type OperatorAuthResult =
  | { ok: true }
  | { ok: false; status: 401 | 503; error: string };

/**
 * Bearer-token gate for operator writes. Fails closed: if the server has no
 * token configured, every write is refused.
 */
export function checkOperatorAuth(
  authorization: string | null,
  expected: string | undefined = process.env[OPERATOR_TOKEN_ENV],
): OperatorAuthResult {
  if (!expected) {
    return {
      ok: false,
      status: 503,
      error: `${OPERATOR_TOKEN_ENV} is not set on the server; writes are disabled.`,
    };
  }
  const match = /^Bearer\s+(.+)$/i.exec(authorization ?? "");
  const given = Buffer.from(match ? match[1].trim() : "");
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  return { ok: true };
}
