declare module "prettify-xml" {
  type PrettifyXmlOptions = {
    indent?: number;
    newline?: string;
  };

  const prettifyXml: (xml: string, options?: PrettifyXmlOptions) => string;
  export = prettifyXml;
}
