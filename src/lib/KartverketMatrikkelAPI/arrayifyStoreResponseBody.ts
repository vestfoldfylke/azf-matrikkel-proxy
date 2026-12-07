import type { XmlJsonValue } from "../../types/xmlJson.js";
import { isXmlJsonObject } from "../helpers/xmlJson.js";

const SOAP_BODY_KEY = "soap:Body";

/* NOTE: eierforhold can be an:
  - object if it contains only one item
  - an empty string if it contains no items
  - an array if it contains multiple items
  😡😱🤦‍♂️ */
const arrayifyEierforhold = (item: XmlJsonValue): XmlJsonValue => {
  if (!isXmlJsonObject(item) || item.eierforhold === undefined || Array.isArray(item.eierforhold)) {
    return item;
  }

  item.eierforhold = item.eierforhold === "" ? [] : [item.eierforhold];

  return item;
};

/**
 * Makes sure soap:Body.return and every eierforhold in it are arrays
 */
export const arrayifyStoreResponseBody = (body: XmlJsonValue[]): XmlJsonValue[] => {
  const [firstResponse] = body;
  if (body.length !== 1 || !isXmlJsonObject(firstResponse)) {
    return body;
  }

  const soapBody: XmlJsonValue = firstResponse[SOAP_BODY_KEY];
  if (!soapBody || !isXmlJsonObject(soapBody)) {
    return body;
  }

  const returnItems: XmlJsonValue[] = Array.isArray(soapBody.return) ? soapBody.return : [soapBody.return];
  soapBody.return = returnItems.map(arrayifyEierforhold);

  return body;
};
