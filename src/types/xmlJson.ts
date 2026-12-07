// JSON produced by xml2js from Matrikkel SOAP responses. The shape is dynamic and depends on the requested service.
export type XmlJsonValue = string | number | boolean | null | undefined | XmlJsonObject | XmlJsonValue[];

export type XmlJsonObject = {
  [key: string]: XmlJsonValue;
};

export type XmlJsonContainer = XmlJsonObject | XmlJsonValue[];
