import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { ReturnTypeCount } from "../../types/matrikkel.js";
import { getReturnTypeCountObject } from "./getReturnTypeCountObject.js";

describe("getReturnTypeCountObject", () => {
  it("counts returned items per _type and uses unknown for items without a type", () => {
    const result: ReturnTypeCount = getReturnTypeCountObject([
      {
        "soap:Body": {
          return: [{ _type: "Grunneiendom" }, { _type: "Grunneiendom" }, { _type: "JuridiskPerson" }, { id: "1" }]
        }
      }
    ]);

    assert.deepEqual(result, {
      Grunneiendom: 2,
      JuridiskPerson: 1,
      unknown: 1
    });
  });

  it("returns an empty object when the body is not an array", () => {
    const result: ReturnTypeCount = getReturnTypeCountObject("not an array");

    assert.deepEqual(result, {});
  });
});
