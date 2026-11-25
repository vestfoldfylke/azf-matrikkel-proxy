import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { XmlJsonValue } from "../../types/xmlJson.js";
import { sanitizeMatrikkelStoreResponse } from "./sanitizeMatrikkelStoreResponse.js";

const buildBody = (eierforhold: XmlJsonValue[]): XmlJsonValue[] => [
  {
    "soap:Body": {
      return: [
        {
          _type: "Grunneiendom",
          eierforhold
        }
      ]
    }
  }
];

describe("sanitizeMatrikkelStoreResponse", () => {
  it("removes eierforhold of ignored types", () => {
    const body: XmlJsonValue[] = buildBody([{ _type: "TinglystEierforhold" }, { _type: "IkkeTinglystEierforhold" }]);

    const result: XmlJsonValue[] = sanitizeMatrikkelStoreResponse(body, ["IkkeTinglystEierforhold"]);

    assert.deepEqual(result, buildBody([{ _type: "TinglystEierforhold" }]));
  });

  it("keeps every eierforhold when no types are ignored", () => {
    const body: XmlJsonValue[] = buildBody([{ _type: "TinglystEierforhold" }, { _type: "IkkeTinglystEierforhold" }]);

    const result: XmlJsonValue[] = sanitizeMatrikkelStoreResponse(body, []);

    assert.deepEqual(result, buildBody([{ _type: "TinglystEierforhold" }, { _type: "IkkeTinglystEierforhold" }]));
  });

  it("returns the body untouched when return is not an array", () => {
    const body: XmlJsonValue[] = [
      {
        "soap:Body": {
          return: ""
        }
      }
    ];

    const result: XmlJsonValue[] = sanitizeMatrikkelStoreResponse(body, ["IkkeTinglystEierforhold"]);

    assert.deepEqual(result, [{ "soap:Body": { return: "" } }]);
  });
});
