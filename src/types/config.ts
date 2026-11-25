export type MatrikkelApiConfig = {
  MATRIKKELAPI_BASEURL: string;
  MATRIKKELAPI_USERNAME: string;
  MATRIKKELAPI_PASSWORD: string;
  MATRIKKELAPI_IGNORE_EIERFORHOLD: string[];
};

export type FregConfig = {
  scope: string;
  url: string;
};

export type BrregConfig = {
  main: string;
  sub: string;
};

export type MiscConfig = {
  APIKEY1: string | undefined;
  APPLICATIONINSIGHTS_CONNECTION_STRING: string | undefined;
  DEBUG: string | undefined;
};
