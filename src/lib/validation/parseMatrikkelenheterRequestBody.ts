import type { MatrikkelenheterRequestBody, PolygonPoint } from "../../types/matrikkel.js";
import type { Result } from "../../types/result.js";
import { isCoordinate, isOptionalCoordinate, isOptionalMatrikkelContext, isRecord } from "./guards.js";

const MIN_POINT_DIMENSIONS = 2;

const isPolygonPoint = (value: unknown): value is PolygonPoint => Array.isArray(value) && value.length >= MIN_POINT_DIMENSIONS && value.every(isCoordinate);

export const parseMatrikkelenheterRequestBody = (body: unknown): Result<MatrikkelenheterRequestBody, string> => {
  if (!isRecord(body)) {
    return {
      ok: false,
      error: "Request body must be a JSON object with a polygon property"
    };
  }

  const { polygon, koordinatsystemKodeId, matrikkelContext } = body;
  if (!Array.isArray(polygon) || polygon.length === 0 || !polygon.every(isPolygonPoint)) {
    return {
      ok: false,
      error: "polygon must be a non-empty array of points, where each point is an array of at least two coordinates ([x, y])"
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
      polygon,
      koordinatsystemKodeId,
      matrikkelContext: matrikkelContext ?? {}
    }
  };
};
