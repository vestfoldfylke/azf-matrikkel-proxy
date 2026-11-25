import type { XmlJsonContainer, XmlJsonObject, XmlJsonValue } from "../../types/xmlJson.js";

// Accessors for xml2js output. Arrays and objects are both treated as keyed containers, mirroring how plain JS indexes them.

export const isXmlJsonObject = (value: XmlJsonValue): value is XmlJsonObject => typeof value === "object" && value !== null && !Array.isArray(value);

// Only valid for values produced by JSON.parse / response.json(), where every nested value is already a JSON value
export const isJsonObject = (value: unknown): value is XmlJsonObject => typeof value === "object" && value !== null && !Array.isArray(value);

export const isXmlJsonContainer = (value: XmlJsonValue): value is XmlJsonContainer => typeof value === "object" && value !== null;

export const getChild = (container: XmlJsonContainer, key: string): XmlJsonValue => {
  if (Array.isArray(container)) {
    return container[Number(key)];
  }

  return container[key];
};

export const setChild = (container: XmlJsonContainer, key: string, value: XmlJsonValue): void => {
  if (Array.isArray(container)) {
    container[Number(key)] = value;
    return;
  }

  container[key] = value;
};

export const deleteChild = (container: XmlJsonContainer, key: string): void => {
  if (Array.isArray(container)) {
    delete container[Number(key)];
    return;
  }

  delete container[key];
};

// Mirrors `{ ...base, ...source }`, where source can be an object or an array
export const mergeIntoObject = (base: XmlJsonObject, source: XmlJsonContainer): XmlJsonObject => {
  const merged: XmlJsonObject = { ...base };
  Object.keys(source).forEach((key: string): void => {
    merged[key] = getChild(source, key);
  });

  return merged;
};

// Safely walks down the given keys, returning undefined as soon as a non-container is hit
export const getPath = (value: XmlJsonValue, ...keys: string[]): XmlJsonValue =>
  keys.reduce((current: XmlJsonValue, key: string): XmlJsonValue => (isXmlJsonContainer(current) ? getChild(current, key) : undefined), value);

// Returns the xsi:type attribute xml2js puts under "$", e.g. "ns3:JuridiskPerson"
export const getXsiTypeAttribute = (value: XmlJsonValue): string | null => {
  if (!isXmlJsonObject(value)) {
    return null;
  }

  const attributes: XmlJsonValue = value.$;
  if (!isXmlJsonObject(attributes)) {
    return null;
  }

  const xsiType: XmlJsonValue = attributes["xsi:type"];

  return typeof xsiType === "string" && xsiType !== "" ? xsiType : null;
};
