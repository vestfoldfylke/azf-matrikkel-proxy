import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { MatrikkelenheterRequestBody } from "../../types/matrikkel.js";
import type { Result } from "../../types/result.js";
import { parseMatrikkelenheterRequestBody } from "./parseMatrikkelenheterRequestBody.js";

describe("parseMatrikkelenheterRequestBody", () => {
  it("accepts a polygon and defaults matrikkelContext to an empty object", () => {
    const result: Result<MatrikkelenheterRequestBody, string> = parseMatrikkelenheterRequestBody({
      polygon: [
        [10, 20],
        ["30.5", "40.5"]
      ],
      koordinatsystemKodeId: 25
    });

    assert.deepEqual(result, {
      ok: true,
      value: {
        polygon: [
          [10, 20],
          ["30.5", "40.5"]
        ],
        koordinatsystemKodeId: 25,
        matrikkelContext: {}
      }
    });
  });

  it("rejects a body without a polygon", () => {
    const result: Result<MatrikkelenheterRequestBody, string> = parseMatrikkelenheterRequestBody({
      koordinatsystemKodeId: 25
    });

    assert.equal(result.ok, false);
  });

  it("rejects a polygon point with less than two coordinates", () => {
    const result: Result<MatrikkelenheterRequestBody, string> = parseMatrikkelenheterRequestBody({
      polygon: [[10]]
    });

    assert.equal(result.ok, false);
  });

  it("rejects a matrikkelContext that is not an object", () => {
    const result: Result<MatrikkelenheterRequestBody, string> = parseMatrikkelenheterRequestBody({
      polygon: [[10, 20]],
      matrikkelContext: "context"
    });

    assert.equal(result.ok, false);
  });

  it("rejects a body that is not an object", () => {
    const result: Result<MatrikkelenheterRequestBody, string> = parseMatrikkelenheterRequestBody([[10, 20]]);

    assert.equal(result.ok, false);
  });
});
