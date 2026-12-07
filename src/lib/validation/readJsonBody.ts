import type { HttpRequest } from "@azure/functions";

import type { Result } from "../../types/result.js";

export const readJsonBody = async (request: HttpRequest): Promise<Result<unknown, string>> => {
  try {
    return {
      ok: true,
      value: await request.json()
    };
  } catch (error) {
    const reason: string = error instanceof Error ? error.message : String(error);

    return {
      ok: false,
      error: `Request body is not valid JSON (${reason}). Send a JSON body with Content-Type: application/json`
    };
  }
};
