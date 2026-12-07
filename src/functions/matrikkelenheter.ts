import { app, type HttpRequest, type HttpResponseInit } from "@azure/functions";
import { logger } from "@vestfoldfylke/loglady";
import Sjablong from "@vtfk/sjablong";

import { matrikkelApi } from "../config.js";
import { getPath } from "../lib/helpers/xmlJson.js";
import { MatrikkelClient } from "../lib/KartverketMatrikkelAPI/MatrikkelClient.js";
import { getTemplate } from "../lib/TemplateClient/TemplateClient.js";
import { isCoordinate } from "../lib/validation/guards.js";
import { parseMatrikkelenheterRequestBody } from "../lib/validation/parseMatrikkelenheterRequestBody.js";
import { readJsonBody } from "../lib/validation/readJsonBody.js";
import type { Coordinate, MatrikkelenheterRequestBody, MatrikkelRequestOptions } from "../types/matrikkel.js";
import type { Result } from "../types/result.js";
import type { XmlJsonValue } from "../types/xmlJson.js";

type Units = XmlJsonValue[] | "";

const MATRIKKELENHET_SERVICE_PATH = "matrikkelapi/wsapi/v1/MatrikkelenhetServiceWS";

const getUnitValue = (unit: XmlJsonValue): XmlJsonValue => getPath(unit, "value");

// NOTE: return.item will be an object IF only one item is returned, otherwise it will be an array
const extractUnits = (result: XmlJsonValue[]): Units | undefined => {
  const [firstResponse] = result;
  const returnValue: XmlJsonValue = getPath(firstResponse, "soap:Envelope", "soap:Body", "findMatrikkelenheterResponse", "return");
  if (returnValue === undefined) {
    const items: XmlJsonValue = getPath(firstResponse, "findMatrikkelenheterResponse", "return", "item");

    return Array.isArray(items) ? items.map(getUnitValue) : undefined;
  }

  const items: XmlJsonValue = getPath(returnValue, "item");
  if (Array.isArray(items)) {
    return items.map(getUnitValue);
  }

  const singleUnit: XmlJsonValue = getUnitValue(items);

  return singleUnit === undefined ? "" : [singleUnit];
};

const getKoordinatsystemKodeId = (requestBody: MatrikkelenheterRequestBody): Coordinate | null | undefined => {
  const contextKoordinatsystemKodeId: unknown = requestBody.matrikkelContext.koordinatsystemKodeId;

  return requestBody.koordinatsystemKodeId || (isCoordinate(contextKoordinatsystemKodeId) ? contextKoordinatsystemKodeId : undefined);
};

const matrikkelEnheter = async (request: HttpRequest): Promise<HttpResponseInit> => {
  logger.logConfig({
    prefix: "matrikkelenheter"
  });

  const jsonBody: Result<unknown, string> = await readJsonBody(request);
  const parsedBody: Result<MatrikkelenheterRequestBody, string> = jsonBody.ok
    ? parseMatrikkelenheterRequestBody(jsonBody.value)
    : {
        ok: false,
        error: jsonBody.error
      };
  if (!parsedBody.ok) {
    logger.warn("Invalid matrikkelenheter request: {Reason}", parsedBody.error);

    return {
      status: 400,
      jsonBody: {
        error: parsedBody.error
      }
    };
  }

  const requestBody: MatrikkelenheterRequestBody = parsedBody.value;
  if (requestBody.koordinatsystemKodeId !== undefined) {
    requestBody.matrikkelContext.koordinatsystemKodeId = requestBody.koordinatsystemKodeId;
  }

  try {
    const options: MatrikkelRequestOptions = {
      matrikkelContext: Sjablong.replacePlaceholders(getTemplate("matrikkelContext.xml"), requestBody.matrikkelContext),
      shouldResolve: Boolean(request.query.get("resolve")),
      shouldFlatten: Boolean(request.query.get("flatten"))
    };

    const client: MatrikkelClient = new MatrikkelClient(matrikkelApi, MATRIKKELENHET_SERVICE_PATH);
    const result: XmlJsonValue[] = await client.getMatrikkelPolygon(requestBody.polygon, getKoordinatsystemKodeId(requestBody), options);

    const units: Units | undefined = extractUnits(result);
    if (units === undefined) {
      logger.error("Did not find any units inside the provided polygon");

      // NOTE: Should this be a 404 or a 200 with an empty array? It depends on how we want to handle this case in the frontend
      return {
        status: 500,
        jsonBody: {
          error: "Fant ingen enheter innenfor polygonet"
        }
      };
    }

    logger.info("Got {MatrikkelUnitCount} units from matrikkel MatrikkelenhetServiceWS", units.length);

    return {
      status: 200,
      jsonBody: {
        units,
        koordinatsystemKodeId: requestBody.koordinatsystemKodeId
      }
    };
  } catch (error) {
    logger.errorException(error, "Error occured in matrikkelEnheter");

    return {
      status: 500,
      jsonBody: {
        error: error instanceof Error ? error.message : String(error)
      }
    };
  }
};

app.http("matrikkelEnheter", {
  authLevel: "function",
  handler: matrikkelEnheter,
  methods: ["POST"],
  route: "matrikkelenheter"
});
