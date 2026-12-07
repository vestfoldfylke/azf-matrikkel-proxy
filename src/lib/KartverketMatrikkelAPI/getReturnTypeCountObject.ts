import { logger } from "@vestfoldfylke/loglady";

import type { ReturnTypeCount } from "../../types/matrikkel.js";
import type { XmlJsonValue } from "../../types/xmlJson.js";
import { getPath, isXmlJsonObject } from "../helpers/xmlJson.js";

const UNKNOWN_TYPE = "unknown";

/**
 * Counts the number of returned items per _type in a store response
 */
export const getReturnTypeCountObject = (body: XmlJsonValue): ReturnTypeCount => {
  if (!Array.isArray(body)) {
    logger.error("Body is not an array. Returning empty object.");

    return {};
  }

  const typeCount: ReturnTypeCount = {};
  body.forEach((item: XmlJsonValue): void => {
    const returnArray: XmlJsonValue = getPath(item, "soap:Body", "return");
    if (!Array.isArray(returnArray)) {
      return;
    }

    returnArray.forEach((returnObject: XmlJsonValue): void => {
      const typeValue: XmlJsonValue = isXmlJsonObject(returnObject) ? returnObject._type : undefined;
      const type: string = typeValue ? String(typeValue) : UNKNOWN_TYPE;
      typeCount[type] = (typeCount[type] ?? 0) + 1;
    });
  });

  return typeCount;
};
