import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ConfigValidationError, validateConfig } from "./index.js";

describe("validateConfig", () => {
  it("returns parsed environment values", () => {
    const schema = z.object({ PORT: z.coerce.number().int().positive() });
    expect(validateConfig(schema, { PORT: "50051" })).toEqual({ PORT: 50051 });
  });

  it("throws with validation issues for invalid environment", () => {
    const schema = z.object({ NODE_ENV: z.enum(["development", "production"]) });
    expect(() =>
      validateConfig(schema, { NODE_ENV: "staging" }),
    ).toThrow(ConfigValidationError);
  });
});
