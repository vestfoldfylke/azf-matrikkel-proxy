import type { Coordinate, MatrikkelContextInput } from "../../types/matrikkel.js";

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

export const isCoordinate = (value: unknown): value is Coordinate => (typeof value === "number" && Number.isFinite(value)) || (typeof value === "string" && value.trim() !== "");

export const isOptionalCoordinate = (value: unknown): value is Coordinate | null | undefined => value === undefined || value === null || isCoordinate(value);

export const isOptionalMatrikkelContext = (value: unknown): value is MatrikkelContextInput | undefined | null => value === undefined || value === null || isRecord(value);
