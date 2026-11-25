import { app, type HttpRequest, type HttpResponseInit } from "@azure/functions";
import { logger } from "@vestfoldfylke/loglady";
import Sjablong from "@vtfk/sjablong";

import { matrikkelApi } from "../config.js";
import { flattenObject } from "../lib/helpers/flattenObject.js";
import { arrayifyStoreResponseBody } from "../lib/KartverketMatrikkelAPI/arrayifyStoreResponseBody.js";
import { getReturnTypeCountObject } from "../lib/KartverketMatrikkelAPI/getReturnTypeCountObject.js";
import { MatrikkelClient } from "../lib/KartverketMatrikkelAPI/MatrikkelClient.js";
import { sanitizeMatrikkelStoreResponse } from "../lib/KartverketMatrikkelAPI/sanitizeMatrikkelStoreResponse.js";
import { getTemplate } from "../lib/TemplateClient/TemplateClient.js";
import { parseStoreServiceRequestBody } from "../lib/validation/parseStoreServiceRequestBody.js";
import { readJsonBody } from "../lib/validation/readJsonBody.js";
import type { MatrikkelRequestOptions, ReturnTypeCount, StoreServiceRequestBody } from "../types/matrikkel.js";
import type { Result } from "../types/result.js";
import type { XmlJsonValue } from "../types/xmlJson.js";

const STORE_SERVICE_PATH = "matrikkelapi/wsapi/v1/StoreServiceWS";

const storeService = async (request: HttpRequest): Promise<HttpResponseInit> => {
  logger.logConfig({
    prefix: "storeService"
  });

  const jsonBody: Result<unknown, string> = await readJsonBody(request);
  const parsedBody: Result<StoreServiceRequestBody, string> = jsonBody.ok
    ? parseStoreServiceRequestBody(jsonBody.value)
    : {
        ok: false,
        error: jsonBody.error
      };
  if (!parsedBody.ok) {
    logger.warn("Invalid storeService request: {Reason}", parsedBody.error);

    return {
      status: 400,
      jsonBody: {
        error: parsedBody.error
      }
    };
  }

  const requestBody: StoreServiceRequestBody = parsedBody.value;
  if (requestBody.koordinatsystemKodeId !== undefined) {
    requestBody.matrikkelContext.koordinatsystemKodeId = requestBody.koordinatsystemKodeId;
  }

  try {
    const options: MatrikkelRequestOptions = {
      matrikkelContext: Sjablong.replacePlaceholders(getTemplate("matrikkelContext.xml"), requestBody.matrikkelContext),
      shouldResolve: Boolean(request.query.get("resolve")),
      shouldFlatten: Boolean(request.query.get("flatten"))
    };

    const client: MatrikkelClient = new MatrikkelClient(matrikkelApi, STORE_SERVICE_PATH);
    const store: XmlJsonValue[] = await client.callStoreService(requestBody.items, options);

    const flatStore: XmlJsonValue[] = arrayifyStoreResponseBody(flattenObject(store));
    const sanitizedStore: XmlJsonValue[] = sanitizeMatrikkelStoreResponse(flatStore, matrikkelApi.MATRIKKELAPI_IGNORE_EIERFORHOLD);
    const returnTypeCount: ReturnTypeCount = getReturnTypeCountObject(sanitizedStore);
    logger.info("Got data from matrikkel StoreServiceWS: {@Data}", returnTypeCount);

    return {
      status: 200,
      jsonBody: {
        store: sanitizedStore
      }
    };
  } catch (error) {
    logger.errorException(error, "Error occured in storeService");

    return {
      status: 500,
      jsonBody: {
        error: error instanceof Error ? error.message : String(error)
      }
    };
  }
};

app.http("storeService", {
  authLevel: "function",
  handler: storeService,
  methods: ["POST"],
  route: "store"
});
