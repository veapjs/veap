import { AppError } from "../errors/app-error.js";
import { ok, type Result } from "../errors/result.js";

export interface ValidationIssue {
  path: string;
  message: string;
}

export interface SafeParseSchema<T> {
  safeParse(input: unknown):
    | { success: true; data: T }
    | {
        success: false;
        error: {
          issues?: Array<{
            path?: Array<string | number>;
            message: string;
          }>;
          message?: string;
        };
      };
}

export interface StandardSchemaLike<T> {
  "~standard": {
    validate(value: unknown):
      | Promise<
          | { value: T; issues?: undefined }
          | {
              issues: ReadonlyArray<{
                message: string;
                path?: ReadonlyArray<PropertyKey | { key: PropertyKey }>;
              }>;
            }
        >
      | { value: T; issues?: undefined }
      | {
          issues: ReadonlyArray<{
            message: string;
            path?: ReadonlyArray<PropertyKey | { key: PropertyKey }>;
          }>;
        };
  };
}

export type SchemaValidator<T> =
  | SafeParseSchema<T>
  | StandardSchemaLike<T>
  | ((
      input: unknown,
    ) =>
      | { success: true; data: T }
      | { success: false; issues: ValidationIssue[] });

function formatPath(
  rawPath?: ReadonlyArray<PropertyKey | { key: PropertyKey }>,
): string {
  if (!rawPath || rawPath.length === 0) return "";
  return rawPath
    .map((segment) =>
      typeof segment === "object" && segment !== null && "key" in segment
        ? String(segment.key)
        : String(segment),
    )
    .join(".");
}

/**
 * Validates unknown input (JSON body, Server Action payload, or FormData)
 * against a Zod-like `safeParse` schema, a Standard Schema v1 validator, or a
 * custom validator function, returning a Veap {@link Result}.
 */
export async function validateInput<T>(
  schema: SchemaValidator<T>,
  input: unknown,
): Promise<Result<T>> {
  if (typeof schema === "function") {
    const res = schema(input);
    if (res.success) {
      return ok(res.data);
    }
    return AppError.Validation("Validation failed", res.issues).toJSON();
  }

  if ("~standard" in schema) {
    const res = await schema["~standard"].validate(input);
    if (!res.issues || res.issues.length === 0) {
      return ok((res as { value: T }).value);
    }
    const issues: ValidationIssue[] = res.issues.map((issue) => ({
      path: formatPath(issue.path),
      message: issue.message,
    }));
    return AppError.Validation("Validation failed", issues).toJSON();
  }

  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return ok(parsed.data);
  }

  const issues: ValidationIssue[] = parsed.error.issues
    ? parsed.error.issues.map((issue) => ({
        path: formatPath(issue.path),
        message: issue.message,
      }))
    : [{ path: "", message: parsed.error.message || "Validation failed" }];

  return AppError.Validation("Validation failed", issues).toJSON();
}

/**
 * Converts a `FormData` instance into a plain object, preserving repeated keys
 * as string arrays.
 */
export function formDataToObject(
  formData: FormData,
): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const [key, value] of formData.entries()) {
    const serialized = typeof value === "string" ? value : value.name;
    const existing = result[key];
    if (existing === undefined) {
      result[key] = serialized;
    } else if (Array.isArray(existing)) {
      existing.push(serialized);
    } else {
      result[key] = [existing, serialized];
    }
  }
  return result;
}
