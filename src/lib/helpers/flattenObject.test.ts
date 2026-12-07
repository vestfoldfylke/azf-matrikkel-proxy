import assert from "node:assert/strict";
import { describe, it } from "node:test";

import type { XmlJsonObject } from "../../types/xmlJson.js";
import { flattenObject } from "./flattenObject.js";

describe("flattenObject", () => {
  it("lifts the value of an object with a single child up to the parent key", () => {
    const input: XmlJsonObject = {
      id: {
        value: "1"
      }
    };

    const result: XmlJsonObject = flattenObject(input);

    assert.deepEqual(result, {
      id: "1"
    });
  });

  it("lifts a primitive value next to xml attributes up to the parent key", () => {
    const input: XmlJsonObject = {
      nummer: {
        $: {
          "xsi:type": "ns3:Nummer"
        },
        _: "42"
      }
    };

    const result: XmlJsonObject = flattenObject(input);

    assert.deepEqual(result, {
      nummer: "42"
    });
  });

  it("removes metadata fields", () => {
    const input: XmlJsonObject = {
      item: {
        id: "1",
        metadata: {
          versjon: "3"
        }
      }
    };

    const result: XmlJsonObject = flattenObject(input);

    assert.deepEqual(result, {
      item: "1"
    });
  });

  it("unwraps arrays with a single element", () => {
    const input: XmlJsonObject = {
      items: ["only"]
    };

    const result: XmlJsonObject = flattenObject(input);

    assert.deepEqual(result, {
      items: "only"
    });
  });

  it("does not mutate the input", () => {
    const input: XmlJsonObject = {
      id: {
        value: "1"
      }
    };

    flattenObject(input);

    assert.deepEqual(input, {
      id: {
        value: "1"
      }
    });
  });

  it("returns primitive values unchanged", () => {
    const result: string = flattenObject("111");

    assert.equal(result, "111");
  });
});
