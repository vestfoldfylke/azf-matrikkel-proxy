import { logger } from "@vestfoldfylke/loglady";
import Sjablong from "@vtfk/sjablong";
import prettifyXml from "prettify-xml";
import xml2js from "xml2js";

import type { MatrikkelApiConfig } from "../../types/config.js";
import type { Coordinate, MatrikkelRequestOptions, NamespaceReference, PolygonPoint, StoreServiceItem } from "../../types/matrikkel.js";
import type { XmlJsonValue } from "../../types/xmlJson.js";
import { cleanUpXML } from "../helpers/cleanUpXML.js";
import { flattenObject } from "../helpers/flattenObject.js";
import { getPath, isXmlJsonObject } from "../helpers/xmlJson.js";
import { getTemplate } from "../TemplateClient/TemplateClient.js";
import { lightlyResolveMatrikkelResponse } from "./lightlyResolveMatrikkelResponse.js";
import { resolveMatrikkelResponse } from "./resolveMatrikkelResponse.js";

// The Matrikkel API returns status 200 and HTML if the request is unauthenticated or unauthorized
const NOT_OK_CONTENT: string[] = ["<!DOCTYPE HTML", "401 Unauthorized"];
const XSI_NAMESPACE_DECLARATION = 'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"';
const XML_INDENT = 2;

// Strips away all metadata, boilerplate, etc. so we are left with only the data items
const extractItems = (responseBody: XmlJsonValue[]): XmlJsonValue[] =>
  responseBody.flatMap((response: XmlJsonValue): XmlJsonValue[] => {
    const responseItem: XmlJsonValue = getPath(response, "item");
    if (responseItem) {
      return Array.isArray(responseItem) ? responseItem : [responseItem];
    }

    const responseItems: XmlJsonValue = getPath(response, "items");
    if (responseItems) {
      return [responseItems];
    }

    const firstKey: string | undefined = isXmlJsonObject(response) ? Object.keys(response)[0] : undefined;
    const firstProperty: XmlJsonValue = firstKey === undefined ? undefined : getPath(response, firstKey);
    if (!getPath(firstProperty, "return")) {
      return [response];
    }

    const returnItem: XmlJsonValue = getPath(firstProperty, "return", "item");
    if (!returnItem) {
      return [];
    }

    if (!Array.isArray(returnItem)) {
      return [returnItem];
    }

    return returnItem.map((item: XmlJsonValue): XmlJsonValue => {
      const isValueOnly: boolean = isXmlJsonObject(item) && Boolean(item.value) && Object.keys(item).length === 1;

      return isValueOnly && isXmlJsonObject(item) ? item.value : item;
    });
  });

const findOrRegisterNamespace = (namespaces: NamespaceReference[], item: StoreServiceItem): NamespaceReference => {
  const existingNamespace: NamespaceReference | undefined = namespaces.find(
    (namespaceReference: NamespaceReference): boolean => namespaceReference.namespace === item.namespace || namespaceReference.namespace === item._namespace
  );
  if (existingNamespace) {
    return existingNamespace;
  }

  const newNamespace: NamespaceReference = {
    id: `ns${namespaces.length + 1}`,
    namespace: item.namespace || item._namespace || ""
  };

  namespaces.push(newNamespace);

  return newNamespace;
};

/**
 * A class for contacting the Matrikkel
 * If the response contains persons FREG will be contacted, used to be DSF.
 * If the response contains businesses Brreg will be contacted
 * A lot of code has to do with cleaning up and simplifying the response.
 * There is also a lot of code to match the data with wsdl-schemas to resolve type-information.
 */
export class MatrikkelClient {
  private readonly config: MatrikkelApiConfig;
  private readonly endpoint: string;

  constructor(config: MatrikkelApiConfig, endpointPath: string) {
    if (!endpointPath) {
      throw new Error("Cannot create MatrikkelClient: endpoint path must be specified");
    }

    if (endpointPath.startsWith("http")) {
      throw new Error(`Cannot create MatrikkelClient: endpoint path "${endpointPath}" must be relative to MATRIKKELAPI_BASEURL, not a complete url`);
    }

    this.config = config;
    this.endpoint = `${config.MATRIKKELAPI_BASEURL}${endpointPath}`;
  }

  private async fetchResponseText(body: string): Promise<string> {
    logger.info("Making Matrikkel API request to {URL}", this.endpoint);
    const basicAuth: string = Buffer.from(`${this.config.MATRIKKELAPI_USERNAME}:${this.config.MATRIKKELAPI_PASSWORD}`).toString("base64");
    const response: Response = await fetch(this.endpoint, {
      method: "POST",
      cache: "no-cache",
      redirect: "follow",
      headers: {
        "Content-Type": "text/xml;charset=UTF-8",
        "Access-Control-Allow-Origin": "*",
        Authorization: `Basic ${basicAuth}`
      },
      body: prettifyXml(body, {
        indent: XML_INDENT,
        newline: "\n"
      })
    });

    if (!response.ok) {
      const errorData: string = await response.text();
      logger.error("Matrikkel API request to {URL} failed with status: {Status} : {StatusText} :: {ErrorData}", this.endpoint, response.status, response.statusText, errorData);
      throw new Error(`Matrikkel API request failed with status ${response.status} : ${response.statusText}`);
    }

    try {
      return await response.text();
    } catch (error) {
      logger.errorException(error, "Matrikkel API request to {URL} failed", this.endpoint);
      throw error;
    }
  }

  // Makes the request to the Kartverket Matrikkel SOAP API
  private async makeRequest(body: string, options: MatrikkelRequestOptions): Promise<XmlJsonValue[]> {
    const responseText: string = await this.fetchResponseText(body);

    // Remove some unnecessary tag-info to make parsing easier
    const cleanedXml: string = cleanUpXML(responseText);
    if (NOT_OK_CONTENT.some((phrase: string): boolean => cleanedXml.includes(phrase))) {
      throw new Error(`The returned response from the Matrikkel API was invalid\r\nThe request might be unauthorized\r\n${cleanedXml}`);
    }

    const parsedJson: XmlJsonValue = await xml2js.parseStringPromise(cleanUpXML(cleanedXml, true), {
      explicitArray: false
    });
    const responseJson: XmlJsonValue = getPath(parsedJson, "Envelope", "Body") || parsedJson;

    // If resolve = true, do a full resolve of every part of the request
    // If not just lightly resolve by parsing found xsi-types and moving them to _type
    const resolvedJson: XmlJsonValue = options.shouldResolve
      ? (await resolveMatrikkelResponse(cleanedXml, responseJson)) || responseJson
      : await lightlyResolveMatrikkelResponse(cleanedXml, responseJson);
    const responseBody: XmlJsonValue[] = Array.isArray(resolvedJson) ? resolvedJson : [resolvedJson];

    if (!options.shouldFlatten) {
      return responseBody;
    }

    return extractItems(responseBody).map((item: XmlJsonValue): XmlJsonValue => flattenObject(item));
  }

  async getMatrikkelPolygon(polygon: PolygonPoint[], koordinatsystemKodeId: Coordinate | null | undefined, options: MatrikkelRequestOptions): Promise<XmlJsonValue[]> {
    const pointTemplate: string = getTemplate("geomPolygon.xml");
    const positions: string = polygon
      .map((point: PolygonPoint): string =>
        Sjablong.replacePlaceholders(pointTemplate, {
          x: point[0],
          y: point[1]
        })
      )
      .join("");

    const requestBody: string = Sjablong.replacePlaceholders(getTemplate("findMatrikkelenheterPolygon.xml"), {
      koordinatsystemKodeId,
      positions,
      matrikkelContext: options.matrikkelContext
    });

    return await this.makeRequest(requestBody, options);
  }

  async callStoreService(items: StoreServiceItem[], options: MatrikkelRequestOptions): Promise<XmlJsonValue[]> {
    // All found namespaces in the request, each with a unique generated id
    const namespaces: NamespaceReference[] = [];
    const itemTemplate: string = getTemplate("storeServiceItem.xml");
    const itemsXml: string = items
      .map((item: StoreServiceItem): string =>
        Sjablong.replacePlaceholders(itemTemplate, {
          namespaceId: findOrRegisterNamespace(namespaces, item).id,
          itemType: item.type,
          itemValue: item.value
        })
      )
      .join("");

    const namespaceString: string =
      namespaces.map((namespaceReference: NamespaceReference): string => `xmlns:${namespaceReference.id}="${namespaceReference.namespace}" `).join("") + XSI_NAMESPACE_DECLARATION;
    const requestBody: string = Sjablong.replacePlaceholders(getTemplate("storeRequest.xml"), {
      namespaceString,
      items: itemsXml,
      matrikkelContext: options.matrikkelContext
    });

    return await this.makeRequest(requestBody, options);
  }
}
