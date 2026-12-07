import assert from "node:assert/strict";
import { describe, it } from "node:test";
import XmlReader from "xml-reader";

import type { XsiType } from "../../types/matrikkel.js";
import { findAllXsiTypesInXml } from "./WSDLClient.js";

const RESPONSE_XML: string = `<Envelope><Body><ns2:getObjectsResponse xmlns:ns2="http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/service/store" xmlns:ns3="http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/matrikkelenhet" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><ns2:return><item xsi:type="ns3:Grunneiendom"/><item xsi:type="ns3:Grunneiendom"/><item xsi:type="ns3:Seksjon"/><item xsi:type="unknown:Type"/></ns2:return></ns2:getObjectsResponse></Body></Envelope>`;

describe("findAllXsiTypesInXml", () => {
  it("returns the response type and each unique xsi type with its namespace from a prefix-stripped body", () => {
    const result: XsiType[] = findAllXsiTypesInXml(XmlReader.parseSync(RESPONSE_XML));

    assert.deepEqual(result, [
      {
        type: "getObjectsResponse",
        namespace: "http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/service/store"
      },
      {
        type: "Grunneiendom",
        namespace: "http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/matrikkelenhet"
      },
      {
        type: "Seksjon",
        namespace: "http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/matrikkelenhet"
      }
    ]);
  });
});
