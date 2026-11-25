import { logger } from "@vestfoldfylke/loglady";
import XmlReader from "xml-reader";

import type { SchemaNode, XsiType } from "../../types/matrikkel.js";
import type { XmlJsonContainer, XmlJsonObject, XmlJsonValue } from "../../types/xmlJson.js";
import type { XmlNode } from "../../types/xmlNode.js";
import { brregByOrgNr } from "../apiCalls/call-brreg.js";
import { getChild, getPath, getXsiTypeAttribute, isXmlJsonContainer, isXmlJsonObject, mergeIntoObject, setChild } from "../helpers/xmlJson.js";
import { findAllXsiTypesInXml, findElementTypeInOtherType } from "../WSDLClient/WSDLClient.js";
import { loadAllFiles } from "../WSDLClient/wsdlFiles.js";

type SchemaValue = SchemaNode[string];

type ResolveContext = {
  xsiTypes: XsiType[];
  brregCache: Map<string, XmlJsonObject>;
};

const UNRESOLVED = "unresolved";
const SKIPPED_KEYS: string[] = ["brreg", "dsf"];

const getSchemaChild = (schema: SchemaValue, key: string): SchemaValue => (typeof schema === "object" ? schema[key] : undefined);

const getSchemaString = (schema: SchemaValue, key: string): string => {
  const value: SchemaValue = getSchemaChild(schema, key);

  return typeof value === "string" && value !== "" ? value : UNRESOLVED;
};

const attachBrregInfo = async (current: XmlJsonObject, brregCache: Map<string, XmlJsonObject>): Promise<void> => {
  const orgNr: XmlJsonValue = current.nummer;
  if (typeof orgNr !== "string" || !orgNr) {
    return;
  }

  const cachedCompany: XmlJsonObject | undefined = brregCache.get(orgNr);
  if (cachedCompany) {
    current.brreg = cachedCompany;
    return;
  }

  try {
    const company: XmlJsonObject | null = await brregByOrgNr(orgNr);
    if (company) {
      brregCache.set(orgNr, company);
      current.brreg = company;
    }
  } catch (error) {
    logger.errorException(error, "Failed to connect to Brønnøysund registeret");
  }
};

// Updates JSON data with information from the generated schemas. This has to be done from top to bottom
const updateJSON = async (
  context: ResolveContext,
  parent: XmlJsonContainer,
  currentValue: XmlJsonValue,
  currentKey: string,
  initialSchema: SchemaValue,
  schemaKey: string | undefined,
  childIndex: number | undefined
): Promise<XmlJsonObject | undefined> => {
  if (!currentValue || SKIPPED_KEYS.includes(currentKey)) {
    return undefined;
  }

  let schema: SchemaValue = initialSchema;
  const xsiType: string | undefined = getXsiTypeAttribute(currentValue)?.split(":")[1];
  const xsiSchema: SchemaNode | undefined = context.xsiTypes.find((type: XsiType): boolean => type.type === xsiType)?.schema;
  if (xsiSchema) {
    schema = xsiSchema;
  }

  if (schema && currentKey !== schemaKey && getSchemaChild(schema, currentKey)) {
    schema = getSchemaChild(schema, currentKey);
  }

  if (xsiType === "JuridiskPerson" && isXmlJsonObject(currentValue)) {
    await attachBrregInfo(currentValue, context.brregCache);
  }

  const typeInfo: XmlJsonObject = {
    _type: schema ? getSchemaString(schema, "_type") : UNRESOLVED,
    _namespace: schema ? getSchemaString(schema, "_namespace") : UNRESOLVED
  };

  const isWrappedPrimitive: boolean = !isXmlJsonContainer(currentValue);
  const current: XmlJsonObject = isXmlJsonContainer(currentValue)
    ? mergeIntoObject(typeInfo, currentValue)
    : {
        ...typeInfo,
        value: currentValue
      };

  const existingValue: XmlJsonValue = getChild(parent, currentKey);
  if (Array.isArray(existingValue)) {
    setChild(existingValue, String(childIndex), current);
  } else {
    setChild(parent, currentKey, current);
  }

  const childKeys: string[] = Object.keys(current).filter((key: string): boolean => !key.startsWith("$") && !(isWrappedPrimitive && key === "value"));
  for (const key of childKeys) {
    const nextSchema: SchemaValue = getSchemaChild(schema, key) || undefined;
    const child: XmlJsonValue = current[key];
    if (!Array.isArray(child)) {
      await updateJSON(context, current, child, key, nextSchema, key, 0);
      continue;
    }

    for (let index = 0; index < child.length; index++) {
      await updateJSON(context, current, child[index], key, nextSchema, key, index);
    }
  }

  return current;
};

const buildXsiSchemas = (xsiTypes: XsiType[]): void => {
  xsiTypes.forEach((type: XsiType): void => {
    const resolved: SchemaNode | undefined = findElementTypeInOtherType(type.namespace, type.type);
    if (resolved) {
      type.schema = {
        _type: type.type,
        _namespace: type.namespace,
        ...resolved
      };
    }
  });
};

// Without a resolved schema the matching XsiType itself is used as schema, as the original implementation did
const findResponseSchema = (xsiTypes: XsiType[], responseName: string): SchemaValue => {
  const xsiType: XsiType | undefined = xsiTypes.find((type: XsiType): boolean => type.type === responseName);
  if (!xsiType) {
    return undefined;
  }

  return (
    xsiType.schema ?? {
      type: xsiType.type,
      namespace: xsiType.namespace
    }
  );
};

/**
 * Fully resolves every part of the response using the wsdl/xsd schemas.
 *
 * NOTE: This always ends in "RangeError: Maximum call stack size exceeded" since updateJSON recurses into the _type/_namespace keys it adds itself.
 * This was the behaviour before the TypeScript migration as well, and has deliberately been kept as is.
 */
// TODO: Remove this later since it's dead
export const resolveMatrikkelResponse = async (rawXML: string, parsedJSON: XmlJsonValue): Promise<XmlJsonValue> => {
  if (!rawXML || !parsedJSON) {
    return parsedJSON;
  }

  loadAllFiles();

  const parsedXML: XmlNode = XmlReader.parseSync(rawXML);
  const xsiTypes: XsiType[] = findAllXsiTypesInXml(parsedXML);
  buildXsiSchemas(xsiTypes);

  const envelopeBody: XmlJsonValue = getPath(parsedJSON, "Envelope", "Body");
  const body: XmlJsonValue = envelopeBody || parsedJSON;
  const jsonBody: XmlJsonValue[] = Array.isArray(body) ? body : [body];
  const context: ResolveContext = {
    xsiTypes,
    brregCache: new Map<string, XmlJsonObject>()
  };

  for (let index = 0; index < jsonBody.length; index++) {
    const response: XmlJsonValue = jsonBody[index];
    if (!isXmlJsonContainer(response)) {
      continue;
    }

    const [name] = Object.keys(response);
    if (name === undefined) {
      continue;
    }

    const data: XmlJsonValue = getChild(response, name);
    if (!isXmlJsonContainer(data)) {
      continue;
    }

    const schema: SchemaValue = findResponseSchema(xsiTypes, name);
    const childKeys: string[] = Object.keys(data).filter((key: string): boolean => !key.startsWith("$"));
    for (const key of childKeys) {
      const updatedData: XmlJsonObject | undefined = await updateJSON(context, data, getChild(data, key), key, schema, undefined, undefined);
      if (updatedData) {
        jsonBody[index] = updatedData;
      }
    }
  }

  return jsonBody;
};
