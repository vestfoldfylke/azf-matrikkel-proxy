// Removes namespace prefixes from tags to make parsing easier.
// Single-letter prefixes (e.g. "<a:") are always removed. When full is true, prefixes like "<ns2:" are removed as well.
export const cleanUpXML = (xml: string, full: boolean = false): string => {
  let cleanedXml: string = xml.replace(/<[a-zA-Z]:/g, "<");
  cleanedXml = cleanedXml.replace(/<\/[a-zA-Z]:/g, "</");

  if (!full) {
    return cleanedXml;
  }

  cleanedXml = cleanedXml.replace(/<[a-zA-Z]+[0-9]+:/g, "<");

  return cleanedXml.replace(/<\/[a-zA-Z]+[0-9]+:/g, "</");
};
