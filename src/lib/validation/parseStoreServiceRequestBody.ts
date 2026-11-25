import type { StoreServiceItem, StoreServiceRequestBody } from "../../types/matrikkel.js";
import type { Result } from "../../types/result.js";
import { isCoordinate, isOptionalCoordinate, isOptionalMatrikkelContext, isRecord } from "./guards.js";

const getOptionalString = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined);

const parseStoreServiceItem = (value: unknown): StoreServiceItem | null => {
  if (!isRecord(value) || typeof value.type !== "string" || value.type === "" || !isCoordinate(value.value)) {
    return null;
  }

  const namespace: string | undefined = getOptionalString(value.namespace);
  const prefixedNamespace: string | undefined = getOptionalString(value._namespace);
  if (!namespace && !prefixedNamespace) {
    return null;
  }

  return {
    type: value.type,
    value: value.value,
    namespace,
    _namespace: prefixedNamespace
  };
};

export const parseStoreServiceRequestBody = (body: unknown): Result<StoreServiceRequestBody, string> => {
  if (!isRecord(body)) {
    return {
      ok: false,
      error: "Request body must be a JSON object with an items property"
    };
  }

  const { items, koordinatsystemKodeId, matrikkelContext } = body;
  if (!Array.isArray(items)) {
    return {
      ok: false,
      error: "items must be an array"
    };
  }

  const parsedItems: (StoreServiceItem | null)[] = items.map(parseStoreServiceItem);
  const invalidItemIndex: number = parsedItems.indexOf(null);
  if (invalidItemIndex !== -1) {
    return {
      ok: false,
      error: `items[${invalidItemIndex}] is invalid: each item must have a non-empty string type, a value (number or string) and a namespace or _namespace`
    };
  }

  if (!isOptionalCoordinate(koordinatsystemKodeId)) {
    return {
      ok: false,
      error: "koordinatsystemKodeId must be a number, a non-empty string or null when provided"
    };
  }

  if (!isOptionalMatrikkelContext(matrikkelContext)) {
    return {
      ok: false,
      error: "matrikkelContext must be an object when provided"
    };
  }

  return {
    ok: true,
    value: {
      items: parsedItems.filter((item: StoreServiceItem | null): item is StoreServiceItem => item !== null),
      koordinatsystemKodeId,
      matrikkelContext: matrikkelContext ?? {}
    }
  };
};
