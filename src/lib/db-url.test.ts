import { describe, expect, it } from "vitest";
import { schemaFromUrl } from "./db-url";

describe("schemaFromUrl", () => {
  it("reads an explicit schema", () => {
    expect(schemaFromUrl("postgres://u:p@h:5432/db?schema=e2e_test")).toBe("e2e_test");
  });

  it("returns undefined when no schema is given, so the default applies", () => {
    expect(schemaFromUrl("postgres://u:p@h:5432/db?sslmode=require")).toBeUndefined();
  });

  it("survives a connection string it cannot parse", () => {
    expect(schemaFromUrl("not a url")).toBeUndefined();
  });

  it("keeps other parameters out of the way", () => {
    expect(schemaFromUrl("postgres://u:p@h:5432/db?sslmode=require&schema=other")).toBe("other");
  });
});
