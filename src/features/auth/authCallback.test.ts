import { describe, expect, it } from "vitest";
import { authUrlErrorMessage, captureAuthParams, parseAuthUrl, stripAuthParams } from "@/features/auth/authCallback";
describe("auth callback URL", () => {
  it("lee parámetros de query y hash", () => { expect(parseAuthUrl("https://app.test/auth/callback?code=abc#type=recovery")).toMatchObject({ code: "abc", type: "recovery" }); });
  it("captura de forma testeable los parámetros antes de limpiar la URL", () => { expect(captureAuthParams("https://app.test/auth/callback#error=access_denied&error_code=otp_expired").error?.code).toBe("otp_expired"); });
  it("convierte errores conocidos sin mostrar su descripción", () => { expect(authUrlErrorMessage(parseAuthUrl("https://app.test/#error=access_denied&error_code=otp_expired").error!.code)).toContain("expiró"); });
  it("quita parámetros sensibles tanto de query como hash", () => { expect(stripAuthParams("https://app.test/login?code=a&keep=b#error=access_denied&access_token=x")).toBe("https://app.test/login?keep=b"); });
});
