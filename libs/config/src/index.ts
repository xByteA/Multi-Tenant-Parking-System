import { z } from "zod";

export class ConfigValidationError extends Error {
  public readonly issues: z.ZodIssue[];

  public constructor(issues: z.ZodIssue[]) {
    super("Invalid environment configuration");
    this.name = "ConfigValidationError";
    this.issues = issues;
  }
}

export function validateConfig<TSchema extends z.ZodType>(
  schema: TSchema,
  env: NodeJS.ProcessEnv = process.env,
): z.infer<TSchema> {
  const result = schema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  throw new ConfigValidationError(result.error.issues);
}

export function loadConfig<TSchema extends z.ZodType>(
  schema: TSchema,
): z.infer<TSchema> {
  try {
    return validateConfig(schema);
  } catch (error: unknown) {
    if (error instanceof ConfigValidationError) {
      process.stderr.write(
        `Invalid environment configuration:\n${JSON.stringify(error.issues, null, 2)}\n`,
      );
    } else {
      process.stderr.write("Failed to load environment configuration\n");
    }
    process.exit(1);
  }
}
