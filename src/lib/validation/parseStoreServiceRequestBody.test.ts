import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { StoreServiceRequestBody } from "../../types/matrikkel.js";
import type { Result } from "../../types/result.js";
import { parseStoreServiceRequestBody } from "./parseStoreServiceRequestBody.js";

const MATRIKKELENHET_NAMESPACE = "http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/matrikkelenhet";

describe("parseStoreServiceRequestBody", () => {
  it("accepts items with either namespace or _namespace", () => {
    const result: Result<StoreServiceRequestBody, string> = parseStoreServiceRequestBody({
      items: [
        {
          type: "MatrikkelenhetId",
          value: 1,
          namespace: MATRIKKELENHET_NAMESPACE
        },
        {
          type: "MatrikkelenhetId",
          value: "2",
          _namespace: MATRIKKELENHET_NAMESPACE
        }
      ],
      koordinatsystemKodeId: null
    });

    assert.deepEqual(result, {
      ok: true,
      value: {
        items: [
          {
            type: "MatrikkelenhetId",
            value: 1,
            namespace: MATRIKKELENHET_NAMESPACE,
            _namespace: undefined
          },
          {
            type: "MatrikkelenhetId",
            value: "2",
            namespace: undefined,
            _namespace: MATRIKKELENHET_NAMESPACE
          }
        ],
        koordinatsystemKodeId: null,
        matrikkelContext: {}
      }
    });
  });

  it("names the index of the first invalid item", () => {
    const result: Result<StoreServiceRequestBody, string> = parseStoreServiceRequestBody({
      items: [
        {
          type: "MatrikkelenhetId",
          value: 1,
          namespace: MATRIKKELENHET_NAMESPACE
        },
        {
          type: "MatrikkelenhetId",
          value: 2
        }
      ]
    });

    assert.match(result.ok ? "" : result.error, /^items\[1\] is invalid/);
  });

  it("rejects a body where items is not an array", () => {
    const result: Result<StoreServiceRequestBody, string> = parseStoreServiceRequestBody({
      items: "MatrikkelenhetId"
    });

    assert.equal(result.ok, false);
  });
});
