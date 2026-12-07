import { logger } from "@vestfoldfylke/loglady";
import { freg } from "../../config.js";
import type { XmlJsonObject } from "../../types/xmlJson.js";
import getAccessToken from "../get-entraid-token.js";
import { isJsonObject } from "../helpers/xmlJson.js";

type FregRequestBody = {
  ssn: string;
  includeFortrolig: boolean;
  includeRawFreg: boolean;
};

/**
 * @param {string} ssn - Fødselsnummer til den du ønsker å søke opp
 * @param {boolean} raw - Ta med rå dataen som kommer fra freg API
 * @param {boolean} fortrolig - Ta med fortrolig info, nb ikke bruk denne om du ikke må
 */
export const fregBySSN = async (ssn: string, raw: boolean, fortrolig: boolean): Promise<XmlJsonObject> => {
  const fregToken: string = await getAccessToken(freg.scope);
  const fregBody: FregRequestBody = {
    ssn,
    includeFortrolig: fortrolig,
    includeRawFreg: raw
  };

  logger.info("Calling freg by SSN");
  const response: Response = await fetch(freg.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${fregToken}`
    },
    body: JSON.stringify(fregBody)
  });

  if (!response.ok) {
    const errorText: string = await response.text();
    logger.error("Freg by SSN responded with status {Status} : {StatusText} :: {ErrorText}", response.status, response.statusText, errorText);
    throw new Error(`Freg by SSN responded with status ${response.status} : ${response.statusText}`);
  }

  try {
    const data: unknown = await response.json();
    if (!isJsonObject(data)) {
      throw new Error("Freg by SSN returned an unexpected response body: expected a JSON object");
    }

    logger.info("Successfully called freg by SSN");

    return data;
  } catch (error) {
    const fregError: Error = error instanceof Error ? error : new Error(String(error));
    logger.errorException(fregError, "Failed to get freg data by SSN");
    throw new Error(`Failed to get freg data by SSN: ${fregError.message} : ${fregError.stack}`);
  }
};
