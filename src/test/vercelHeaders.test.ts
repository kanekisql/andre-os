import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const vercelConfig = JSON.parse(
  readFileSync("vercel.json", "utf8"),
) as {
  rewrites: Array<{ source: string; destination: string }>;
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
};

describe("cabeceras de Vercel", () => {
  it("conserva el rewrite SPA", () => {
    expect(vercelConfig.rewrites).toContainEqual({ source: "/(.*)", destination: "/index.html" });
  });

  it("define CSP Report-Only con directivas restrictivas", () => {
    const csp = vercelConfig.headers
      .flatMap((entry) => entry.headers)
      .find((header) => header.key === "Content-Security-Policy-Report-Only")?.value;

    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toMatch(/script-src\s+(?![^;]*\*)[^;]+/);
    expect(csp).toMatch(/connect-src\s+(?![^;]*\*)[^;]+/);
  });

  it("incluye las cuatro cabeceras de seguridad aplicadas", () => {
    const keys = vercelConfig.headers.flatMap((entry) => entry.headers.map((header) => header.key));
    expect(keys).toEqual(
      expect.arrayContaining([
        "X-Content-Type-Options",
        "Referrer-Policy",
        "X-Frame-Options",
        "Permissions-Policy",
      ]),
    );
  });
});
