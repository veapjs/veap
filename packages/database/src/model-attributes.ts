import { toCamelCase, toSnakeCase } from "./utils.js";

/**
 * Determines whether an attribute key may be mass-assigned given the model's
 * `fillable` and `guarded` configuration.
 */
export function isAttributeFillable(
  key: string,
  fillable: readonly string[] = [],
  guarded: readonly string[] = [],
): boolean {
  const snake = toSnakeCase(key);
  const camel = toCamelCase(key);

  const isInList = (list: readonly string[]) =>
    list.includes(key) || list.includes(snake) || list.includes(camel);

  if (guarded.includes("*")) {
    return false;
  }

  if (fillable.length > 0) {
    return isInList(fillable);
  }

  if (guarded.length > 0) {
    return !isInList(guarded);
  }

  return true;
}

interface JsonSerializable {
  toJSON?: () => unknown;
}

/**
 * Serializes model attributes and loaded relations into a plain JSON object
 * with camelCase aliases, stripping any attributes listed in `hidden`.
 */
export function serializeModelToJson(
  attributes: Record<string, unknown>,
  relations: Record<string, unknown>,
  hidden: readonly string[] = [],
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const [k, v] of Object.entries(attributes)) {
    result[k] = v;
    const camel = toCamelCase(k);
    if (camel !== k) {
      result[camel] = v;
    }
  }

  for (const [relName, relValue] of Object.entries(relations)) {
    if (Array.isArray(relValue)) {
      result[relName] = relValue.map((item) => {
        const serializable = item as JsonSerializable | null | undefined;
        return typeof serializable?.toJSON === "function"
          ? serializable.toJSON()
          : item;
      });
    } else {
      const serializable = relValue as JsonSerializable | null | undefined;
      if (serializable && typeof serializable.toJSON === "function") {
        result[relName] = serializable.toJSON();
      } else {
        result[relName] = relValue;
      }
    }
  }

  for (const h of hidden) {
    delete result[h];
    delete result[toCamelCase(h)];
    delete result[toSnakeCase(h)];
  }

  return result;
}
