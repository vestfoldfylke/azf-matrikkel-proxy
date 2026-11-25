import type { XmlJsonContainer, XmlJsonValue } from "../../types/xmlJson.js";
import { deleteChild, getChild, isXmlJsonContainer, setChild } from "./xmlJson.js";

const ATTRIBUTES_KEY = "$";
const METADATA_KEY = "metadata";

const flatten = (current: XmlJsonValue, currentKey: string, parent: XmlJsonContainer): void => {
  if (!current || currentKey === ATTRIBUTES_KEY) {
    return;
  }

  if (currentKey === METADATA_KEY) {
    deleteChild(parent, currentKey);
    return;
  }

  if (!isXmlJsonContainer(current)) {
    return;
  }

  Object.keys(current).forEach((key: string): void => {
    flatten(getChild(current, key), key, current);
  });

  const childKeys: string[] = Object.keys(current);
  const [firstChildKey] = childKeys;
  if (childKeys.length === 1 && firstChildKey !== undefined) {
    if (firstChildKey !== ATTRIBUTES_KEY) {
      setChild(parent, currentKey, getChild(current, firstChildKey));
    }

    return;
  }

  if (childKeys.length !== 2 || getChild(current, ATTRIBUTES_KEY) === undefined) {
    return;
  }

  const valueKey: string | undefined = childKeys.find((key: string): boolean => key !== ATTRIBUTES_KEY);
  if (valueKey && typeof getChild(current, valueKey) !== "object") {
    setChild(parent, currentKey, getChild(current, valueKey));
  }
};

// Recursively makes an object as flat as possible
// Example: If a key contains only one child key, containing a string. Bring that string directly to the parent key
// This is to make the data easier to work with not having an unnecessary deep objects
export const flattenObject = <T extends XmlJsonValue>(obj: T): T => {
  const copy: T = JSON.parse(JSON.stringify(obj));
  if (!isXmlJsonContainer(copy)) {
    return copy;
  }

  Object.keys(copy).forEach((key: string): void => {
    flatten(getChild(copy, key), key, copy);
  });

  return copy;
};
