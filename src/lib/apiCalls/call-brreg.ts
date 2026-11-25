import { logger } from "@vestfoldfylke/loglady";
import { brreg } from "../../config.js";
import type { XmlJsonObject } from "../../types/xmlJson.js";
import { isJsonObject } from "../helpers/xmlJson.js";

const callBrreg = async (url: string): Promise<XmlJsonObject | null> => {
  try {
    const response: Response = await fetch(url, {
      method: "GET"
    });

    if (!response.ok) {
      const errorData: string = await response.text();
      logger.error("Brreg API call to {URL} failed with status: {Status} : {StatusText} : {ErrorData}", url, response.status, response.statusText, errorData);

      return null;
    }

    const data: unknown = await response.json();
    if (!isJsonObject(data)) {
      logger.error("Brreg API call to {URL} returned an unexpected response body. Expected a JSON object", url);

      return null;
    }

    return data;
  } catch (error) {
    logger.errorException(error, "Error occurred while calling Brreg API at {URL}", url);

    return null;
  }
};

/**
 * @param {string} orgNr - OrgNr til den organisasjonen/bedriften du ønsker å søke opp
 */
export const brregByOrgNr = async (orgNr: string): Promise<XmlJsonObject | null> => {
  logger.info("Calling Brreg using the main api url for OrgNr: {OrgNr}", orgNr);
  const businessResponse: XmlJsonObject | null = await callBrreg(`${brreg.main}/${orgNr}`);
  if (businessResponse) {
    logger.info("Got info from Brreg using the main api url for OrgNr: {OrgNr}", orgNr);

    return businessResponse;
  }

  logger.info("Calling Brreg using the sub api url for OrgNr: {OrgNr}", orgNr);
  const branchResponse: XmlJsonObject | null = await callBrreg(`${brreg.sub}/${orgNr}`);
  if (branchResponse) {
    logger.info("Got info from Brreg using the sub api url for OrgNr: {OrgNr}", orgNr);

    return branchResponse;
  }

  return null;
};
