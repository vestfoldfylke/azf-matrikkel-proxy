import { logger } from "@vestfoldfylke/loglady";

import type { XmlJsonValue } from "../../types/xmlJson.js";
import { isXmlJsonObject } from "../helpers/xmlJson.js";

/**
 * Removes eierforhold of the given types from every returned item in a store response
 */
export const sanitizeMatrikkelStoreResponse = (body: XmlJsonValue[], ignoredEierforholdTypes: string[]): XmlJsonValue[] => {
  const [firstResponse] = body;
  const soapBody: XmlJsonValue = isXmlJsonObject(firstResponse) ? firstResponse["soap:Body"] : undefined;
  if (body.length !== 1 || !isXmlJsonObject(soapBody) || !Array.isArray(soapBody.return)) {
    logger.info("sanitizeMatrikkelStoreResponse: Response body is not in expected format. Returning original body");

    return body;
  }

  if (ignoredEierforholdTypes.length === 0) {
    logger.info("sanitizeMatrikkelStoreResponse: No eierforhold types configured to ignore. Returning original body.");

    return body;
  }

  logger.info("sanitizeMatrikkelStoreResponse: Sanitizing response body by filtering out the following eierforhold types: {@Types}", ignoredEierforholdTypes);
  soapBody.return = soapBody.return.map((item: XmlJsonValue): XmlJsonValue => {
    if (isXmlJsonObject(item) && Array.isArray(item.eierforhold)) {
      item.eierforhold = item.eierforhold.filter((eier: XmlJsonValue): boolean => !(isXmlJsonObject(eier) && typeof eier._type === "string" && ignoredEierforholdTypes.includes(eier._type)));
    }

    return item;
  });

  return body;
};
