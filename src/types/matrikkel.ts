import type { XmlJsonObject } from "./xmlJson.js";

export type Coordinate = number | string;

export type PolygonPoint = [Coordinate, Coordinate, ...Coordinate[]];

export type MatrikkelContextInput = {
  [key: string]: unknown;
};

export type MatrikkelenheterRequestBody = {
  polygon: PolygonPoint[];
  koordinatsystemKodeId: Coordinate | null | undefined;
  matrikkelContext: MatrikkelContextInput;
};

export type StoreServiceItem = {
  type: string;
  value: Coordinate;
  namespace: string | undefined;
  _namespace: string | undefined;
};

export type StoreServiceRequestBody = {
  items: StoreServiceItem[];
  koordinatsystemKodeId: Coordinate | null | undefined;
  matrikkelContext: MatrikkelContextInput;
};

export type MatrikkelRequestOptions = {
  matrikkelContext: string;
  shouldResolve: boolean;
  shouldFlatten: boolean;
};

export type XsiType = {
  type: string;
  namespace: string;
  schema?: SchemaNode;
};

export type NamespaceReference = {
  id: string;
  namespace: string;
  schemaLocation?: string;
};

export type SchemaNode = {
  [key: string]: SchemaNode | string | boolean | undefined;
};

export type LightlyResolveDependencies = {
  brregLookup: (orgNr: string) => Promise<XmlJsonObject | null>;
  fregLookup: (ssn: string) => Promise<XmlJsonObject>;
};

export type ReturnTypeCount = {
  [type: string]: number;
};
