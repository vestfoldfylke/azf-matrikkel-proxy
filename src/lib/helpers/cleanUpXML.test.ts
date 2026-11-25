import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cleanUpXML } from "./cleanUpXML.js";

describe("cleanUpXML", () => {
  it("removes single letter namespace prefixes from tags", () => {
    const result: string = cleanUpXML("<a:item><b:value>1</b:value></a:item>");

    assert.equal(result, "<item><value>1</value></item>");
  });

  it("keeps numbered namespace prefixes unless full cleanup is requested", () => {
    const result: string = cleanUpXML("<ns2:item>1</ns2:item>");

    assert.equal(result, "<ns2:item>1</ns2:item>");
  });

  it("removes numbered namespace prefixes when full cleanup is requested", () => {
    const result: string = cleanUpXML("<ns2:item>1</ns2:item>", true);

    assert.equal(result, "<item>1</item>");
  });

  it("keeps multi letter prefixes without digits such as soap", () => {
    const result: string = cleanUpXML("<soap:Body></soap:Body>", true);

    assert.equal(result, "<soap:Body></soap:Body>");
  });
});
