import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XmlReader from "xml-reader";

import type { XmlNode } from "../../types/xmlNode.js";

const WSDL_DIRECTORY: string = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "wsdl");

// Parsed wsdl/xsd files, keyed by filename. Insertion order follows the directory listing.
const parsedFileCache: Map<string, XmlNode> = new Map<string, XmlNode>();

const readParsedFileFromDisk = (filename: string): XmlNode => {
  const fullFilePath: string = path.resolve(WSDL_DIRECTORY, filename);
  if (!fs.existsSync(fullFilePath)) {
    throw new Error(`The WSDL/XSD file "${fullFilePath}" could not be found. Make sure the build copied the wsdl folder next to wsdlFiles.js`);
  }

  return XmlReader.parseSync(fs.readFileSync(fullFilePath, "utf-8"));
};

/**
 * Loads and parses all wsdl/xsd files into memory once
 */
export const loadAllFiles = (): void => {
  if (parsedFileCache.size > 0) {
    return;
  }

  if (!fs.existsSync(WSDL_DIRECTORY)) {
    throw new Error(`WSDL directory could not be found: ${WSDL_DIRECTORY}. Make sure the build copied the wsdl folder next to wsdlFiles.js`);
  }

  fs.readdirSync(WSDL_DIRECTORY).forEach((filename: string): void => {
    parsedFileCache.set(filename, readParsedFileFromDisk(filename));
  });
};

/**
 * Lists all loaded wsdl/xsd filenames
 */
export const listFiles = (): string[] => {
  loadAllFiles();

  return [...parsedFileCache.keys()];
};

/**
 * Returns a parsed wsdl/xsd file, reading it from disk if it is not cached
 */
export const readParsedFile = (filename: string): XmlNode => {
  const cachedFile: XmlNode | undefined = parsedFileCache.get(filename);
  if (cachedFile) {
    return cachedFile;
  }

  const parsedFile: XmlNode = readParsedFileFromDisk(filename);
  parsedFileCache.set(filename, parsedFile);

  return parsedFile;
};
