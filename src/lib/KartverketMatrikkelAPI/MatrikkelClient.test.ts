import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import Sjablong from "@vtfk/sjablong";

import { matrikkelApi } from "../../config.js";
import type { MatrikkelApiConfig } from "../../types/config.js";
import type { MatrikkelRequestOptions } from "../../types/matrikkel.js";
import type { XmlJsonValue } from "../../types/xmlJson.js";
import { getTemplate } from "../TemplateClient/TemplateClient.js";
import { MatrikkelClient } from "./MatrikkelClient.js";
// Expected values were captured by running the pre-TypeScript implementation against the same responses.
// The soap: variants keep the soap prefix after cleanup, the S: variants (JAX-WS default) get it stripped.
import testData from "./MatrikkelClient.test-data.json" with { type: "json" };

type MockResponses = {
  store: string;
  polygon: string;
};

const BRREG_COMPANY: XmlJsonValue = testData.brregCompany;
const EXPECTED_STORE_REQUEST_BODY: string = testData.expectedStoreRequestBody;
const EXPECTED_POLYGON_REQUEST_BODY: string = testData.expectedPolygonRequestBody;
const EXPECTED_SOAP_RESOLVED_STORE_RESPONSE: XmlJsonValue[] = testData.expectedSoapResolvedStoreResponse;
const EXPECTED_SOAP_FLATTENED_POLYGON_RESPONSE: XmlJsonValue[] = testData.expectedSoapFlattenedPolygonResponse;
const EXPECTED_S_RESOLVED_STORE_RESPONSE: XmlJsonValue[] = testData.expectedSResolvedStoreResponse;
const EXPECTED_S_FLATTENED_STORE_RESPONSE: XmlJsonValue[] = testData.expectedSFlattenedStoreResponse;
const EXPECTED_S_FLATTENED_POLYGON_RESPONSE: XmlJsonValue[] = testData.expectedSFlattenedPolygonResponse;
const SOAP_STORE_RESPONSE_XML: string = testData.soapStoreResponseXml;
const SOAP_POLYGON_RESPONSE_XML: string = testData.soapPolygonResponseXml;
const S_STORE_RESPONSE_XML: string = testData.sStoreResponseXml;
const S_POLYGON_RESPONSE_XML: string = testData.sPolygonResponseXml;

const SOAP_RESPONSES: MockResponses = {
  store: SOAP_STORE_RESPONSE_XML,
  polygon: SOAP_POLYGON_RESPONSE_XML
};

const S_RESPONSES: MockResponses = {
  store: S_STORE_RESPONSE_XML,
  polygon: S_POLYGON_RESPONSE_XML
};

const config: MatrikkelApiConfig = {
  ...matrikkelApi,
  MATRIKKELAPI_BASEURL: "https://matrikkel.test/"
};

const buildOptions = (shouldFlatten: boolean): MatrikkelRequestOptions => ({
  matrikkelContext: Sjablong.replacePlaceholders(getTemplate("matrikkelContext.xml"), {
    koordinatsystemKodeId: 25
  }),
  shouldResolve: false,
  shouldFlatten
});

const getRequestUrl = (input: string | URL | Request): string => (input instanceof Request ? input.url : String(input));

describe("MatrikkelClient", () => {
  let sentBodies: string[] = [];
  let responses: MockResponses = SOAP_RESPONSES;

  beforeEach(() => {
    sentBodies = [];
    responses = SOAP_RESPONSES;
    mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      if (getRequestUrl(input).startsWith("main url/")) {
        return new Response(JSON.stringify(BRREG_COMPANY), {
          status: 200
        });
      }

      const body: string = String(init?.body);
      sentBodies.push(body);

      return new Response(body.includes("findMatrikkelenheter") ? responses.polygon : responses.store, {
        status: 200
      });
    });
  });

  afterEach(() => {
    mock.restoreAll();
  });

  it("refuses an endpoint path that is a complete url", () => {
    assert.throws(() => new MatrikkelClient(config, "https://matrikkel.test/StoreServiceWS"), /must be relative to MATRIKKELAPI_BASEURL/);
  });

  it("sends the store request with one namespace declaration per unique namespace", async () => {
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/StoreServiceWS");

    await client.callStoreService(
      [
        {
          type: "MatrikkelenhetId",
          value: 1,
          namespace: "http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/matrikkelenhet",
          _namespace: undefined
        },
        {
          type: "PersonId",
          value: "99",
          namespace: undefined,
          _namespace: "http://matrikkel.statkart.no/matrikkelapi/wsapi/v1/domain/person"
        }
      ],
      buildOptions(false)
    );

    assert.equal(sentBodies[0], EXPECTED_STORE_REQUEST_BODY);
  });

  it("sends the polygon request with one position item per polygon point", async () => {
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/MatrikkelenhetServiceWS");

    await client.getMatrikkelPolygon(
      [
        [10, 20],
        ["30.5", "40.5"]
      ],
      25,
      buildOptions(false)
    );

    assert.equal(sentBodies[0], EXPECTED_POLYGON_REQUEST_BODY);
  });

  it("moves xsi types to _type and adds brreg data to juridiske personer in soap: prefixed responses", async () => {
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/StoreServiceWS");

    const result: XmlJsonValue[] = await client.callStoreService([], buildOptions(false));

    assert.deepEqual(result, EXPECTED_SOAP_RESOLVED_STORE_RESPONSE);
  });

  it("flattens single child objects in soap: prefixed responses when flatten is requested", async () => {
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/MatrikkelenhetServiceWS");

    const result: XmlJsonValue[] = await client.getMatrikkelPolygon([[1, 2]], 25, buildOptions(true));

    assert.deepEqual(result, EXPECTED_SOAP_FLATTENED_POLYGON_RESPONSE);
  });

  it("unwraps the envelope and adds _type and _namespace in S: prefixed responses", async () => {
    responses = S_RESPONSES;
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/StoreServiceWS");

    const result: XmlJsonValue[] = await client.callStoreService([], buildOptions(false));

    assert.deepEqual(result, EXPECTED_S_RESOLVED_STORE_RESPONSE);
  });

  it("returns only the data items of S: prefixed store responses when flatten is requested", async () => {
    responses = S_RESPONSES;
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/StoreServiceWS");

    const result: XmlJsonValue[] = await client.callStoreService([], buildOptions(true));

    assert.deepEqual(result, EXPECTED_S_FLATTENED_STORE_RESPONSE);
  });

  it("returns only the unit values of S: prefixed polygon responses when flatten is requested", async () => {
    responses = S_RESPONSES;
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/MatrikkelenhetServiceWS");

    const result: XmlJsonValue[] = await client.getMatrikkelPolygon([[1, 2]], 25, buildOptions(true));

    assert.deepEqual(result, EXPECTED_S_FLATTENED_POLYGON_RESPONSE);
  });

  it("throws when the matrikkel api answers with an html page instead of soap", async () => {
    mock.restoreAll();
    mock.method(
      globalThis,
      "fetch",
      async (): Promise<Response> =>
        new Response("<!DOCTYPE HTML><html>401 Unauthorized</html>", {
          status: 200
        })
    );
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/StoreServiceWS");

    await assert.rejects(client.callStoreService([], buildOptions(false)), /The request might be unauthorized/);
  });

  it("throws with the status when the matrikkel api answers with an error status", async () => {
    mock.restoreAll();
    mock.method(
      globalThis,
      "fetch",
      async (): Promise<Response> =>
        new Response("boom", {
          status: 503,
          statusText: "Service Unavailable"
        })
    );
    const client: MatrikkelClient = new MatrikkelClient(config, "matrikkelapi/wsapi/v1/StoreServiceWS");

    await assert.rejects(client.callStoreService([], buildOptions(false)), /failed with status 503 : Service Unavailable/);
  });
});
