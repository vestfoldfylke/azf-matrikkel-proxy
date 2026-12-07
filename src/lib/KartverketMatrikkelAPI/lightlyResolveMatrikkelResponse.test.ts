import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import xml2js from "xml2js";

import type { LightlyResolveDependencies } from "../../types/matrikkel.js";
import type { XmlJsonObject, XmlJsonValue } from "../../types/xmlJson.js";
import { getPath } from "../helpers/xmlJson.js";
import { lightlyResolveMatrikkelResponse } from "./lightlyResolveMatrikkelResponse.js";

const SSN = "44444444444";

const buildOwnerXml = (id: string): string =>
  `<ns4:item xsi:type="ns3:Grunneiendom"><ns4:id>${id}</ns4:id><ns3:eier xsi:type="ns5:FysiskPerson"><ns5:nummer>${SSN}</ns5:nummer><ns5:bostedsadresse>Hemmelig vei 1</ns5:bostedsadresse><ns5:postadresse>Postboks 1</ns5:postadresse></ns3:eier></ns4:item>`;

// Same person owns two properties in one store response
const RESPONSE_XML: string = `<Envelope><Body><ns2:getObjectsResponse xmlns:ns2="http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/service/store" xmlns:ns3="http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/matrikkelenhet" xmlns:ns4="http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain" xmlns:ns5="http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/person" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><ns2:return>${buildOwnerXml("1")}${buildOwnerXml("2")}</ns2:return></ns2:getObjectsResponse></Body></Envelope>`;

const STRENGT_FORTROLIG_PERSON: XmlJsonObject = {
  kanKontaktes: true,
  status: "bosatt",
  bostedsadresse: {
    adressegradering: "strengtFortrolig"
  }
};

const parseResponse = async (): Promise<XmlJsonValue> =>
  await xml2js.parseStringPromise(RESPONSE_XML.replace(/<[a-zA-Z]+[0-9]+:/g, "<").replace(/<\/[a-zA-Z]+[0-9]+:/g, "</"), {
    explicitArray: false
  });

const getOwners = (result: XmlJsonValue[] | undefined): XmlJsonValue[] => {
  const properties: XmlJsonValue = getPath(result?.[0], "Envelope", "Body", "getObjectsResponse", "return", "item");

  return Array.isArray(properties) ? properties.map((property: XmlJsonValue): XmlJsonValue => getPath(property, "eier")) : [];
};

describe("lightlyResolveMatrikkelResponse", () => {
  it("removes the addresses and marks every occurrence for manual handling when the same person with a confidential address appears more than once", async () => {
    const dependencies: LightlyResolveDependencies = {
      brregLookup: mock.fn(async (): Promise<XmlJsonObject | null> => null),
      fregLookup: mock.fn(async (): Promise<XmlJsonObject> => STRENGT_FORTROLIG_PERSON)
    };

    const result: XmlJsonValue[] | undefined = await lightlyResolveMatrikkelResponse(RESPONSE_XML, await parseResponse(), dependencies);

    const owners: XmlJsonValue[] = getOwners(result);
    assert.equal(owners.length, 2);
    owners.forEach((owner: XmlJsonValue): void => {
      assert.equal(getPath(owner, "handleManually"), true);
      assert.equal(getPath(owner, "bostedsadresse"), undefined);
      assert.equal(getPath(owner, "postadresse"), undefined);
    });
  });

  it("looks up each person in FREG only once per response", async () => {
    const fregLookup = mock.fn(async (): Promise<XmlJsonObject> => STRENGT_FORTROLIG_PERSON);
    const dependencies: LightlyResolveDependencies = {
      brregLookup: mock.fn(async (): Promise<XmlJsonObject | null> => null),
      fregLookup
    };

    await lightlyResolveMatrikkelResponse(RESPONSE_XML, await parseResponse(), dependencies);

    assert.equal(fregLookup.mock.callCount(), 1);
  });
});
