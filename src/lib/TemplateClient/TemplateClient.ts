import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TEMPLATE_DIRECTORY: string = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "templates");

/**
 * Gets a template from the filesystem
 *
 * @param {string} filename - The name of the template file
 * @returns {string} The template content
 */
export const getTemplate = (filename: string): string => {
  const fullFilePath: string = path.resolve(TEMPLATE_DIRECTORY, filename);
  if (!fs.existsSync(fullFilePath)) {
    throw new Error(`Template "${filename}" could not be found at location: ${fullFilePath}. Make sure the build copied the templates folder next to TemplateClient.js`);
  }

  return fs.readFileSync(fullFilePath, { encoding: "utf-8" });
};
