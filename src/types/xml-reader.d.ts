declare module "xml-reader" {
  import type xmlQuery from "xml-query";

  type XmlReader = {
    parseSync: (xml: string) => xmlQuery.XmlNode;
  };

  const xmlReader: XmlReader;
  export = xmlReader;
}
