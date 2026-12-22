import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const directory = dirname(fileURLToPath(import.meta.url));
const newMigrationName = "20261210000001_indexes.sql";

function migrationFiles(): string[] {
  return readdirSync(directory)
    .filter(name => /^\d{14}_.+\.sql$/i.test(name))
    .sort((left, right) => left.localeCompare(right));
}

describe("migraciones SQL locales", () => {
  it("incluye la migración de índices y mantiene timestamps únicos y crecientes", () => {
    const files = migrationFiles();
    const timestamps = files.map(file => file.slice(0, 14));
    const ordered = [...timestamps].sort((left, right) => left.localeCompare(right));

    expect(files).toContain(newMigrationName);
    expect(new Set(timestamps).size).toBe(timestamps.length);
    expect(timestamps).toEqual(ordered);
  });

  it("no introduce operaciones destructivas de tablas o columnas", () => {
    const sql = readFileSync(join(directory, newMigrationName), "utf8");

    expect(sql).not.toMatch(/\bdrop\s+table\b/i);
    expect(sql).not.toMatch(/\balter\s+table\b[\s\S]*?\bdrop\s+(?:column|constraint)\b/i);
  });

  it("crea índices solo sobre tablas definidas en migraciones previas", () => {
    const files = migrationFiles();
    const previousFiles = files.filter(file => file < newMigrationName);
    const previousTables = new Set(
      previousFiles.flatMap(file => {
        const sql = readFileSync(join(directory, file), "utf8");
        return [...sql.matchAll(/^\s*create\s+table\s+(?:if\s+not\s+exists\s+)?public\.([a-z_][a-z0-9_]*)/gim)]
          .map(match => match[1]);
      }),
    );
    const sql = readFileSync(join(directory, newMigrationName), "utf8");
    const indexes = [...sql.matchAll(/^\s*create\s+(?:unique\s+)?index\s+if\s+not\s+exists\s+[a-z_][a-z0-9_]*\s+on\s+public\.([a-z_][a-z0-9_]*)/gim)];

    expect(indexes.length).toBeGreaterThan(0);
    for (const index of indexes) {
      expect(previousTables, `La tabla public.${index[1]} debe existir antes de ${newMigrationName}`).toContain(index[1]);
    }
  });
});
