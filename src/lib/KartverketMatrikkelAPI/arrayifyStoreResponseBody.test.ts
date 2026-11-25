import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { XmlJsonValue } from "../../types/xmlJson.js";
import { arrayifyStoreResponseBody } from "./arrayifyStoreResponseBody.js";

const buildBody = (returnValue: XmlJsonValue): XmlJsonValue[] => [
  {
    "soap:Body": {
      return: returnValue
    }
  }
];

describe("arrayifyStoreResponseBody", () => {
  it("wraps a single returned item in an array", () => {
    const body: XmlJsonValue[] = buildBody({
      _type: "Grunneiendom"
    });

    const result: XmlJsonValue[] = arrayifyStoreResponseBody(body);

    assert.deepEqual(result, buildBody([{ _type: "Grunneiendom" }]));
  });

  it("wraps a single eierforhold object in an array", () => {
    const body: XmlJsonValue[] = buildBody([
      {
        eierforhold: {
          _type: "TinglystEierforhold"
        }
      }
    ]);

    const result: XmlJsonValue[] = arrayifyStoreResponseBody(body);

    assert.deepEqual(result, buildBody([{ eierforhold: [{ _type: "TinglystEierforhold" }] }]));
  });

  it("turns an empty eierforhold string into an empty array", () => {
    const body: XmlJsonValue[] = buildBody([
      {
        eierforhold: ""
      }
    ]);

    const result: XmlJsonValue[] = arrayifyStoreResponseBody(body);

    assert.deepEqual(result, buildBody([{ eierforhold: [] }]));
  });

  it("returns the body untouched when it does not contain exactly one soap body", () => {
    const body: XmlJsonValue[] = [...buildBody(""), ...buildBody("")];

    const result: XmlJsonValue[] = arrayifyStoreResponseBody(body);

    assert.deepEqual(result, [...buildBody(""), ...buildBody("")]);
  });
});
