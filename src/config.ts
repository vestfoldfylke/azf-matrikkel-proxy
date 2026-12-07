import type { BrregConfig, FregConfig, MatrikkelApiConfig } from "./types/config.js";

export const matrikkelApi: MatrikkelApiConfig = {
  MATRIKKELAPI_BASEURL: process.env.MATRIKKELAPI_BASEURL || "matrikkel base url",
  MATRIKKELAPI_USERNAME: process.env.MATRIKKELAPI_USERNAME || "matrikkel username",
  MATRIKKELAPI_PASSWORD: process.env.MATRIKKELAPI_PASSWORD || "matrikkel password",
  MATRIKKELAPI_IGNORE_EIERFORHOLD: process.env.MATRIKKELAPI_IGNORE_EIERFORHOLD?.split(",") || []
};

export const freg: FregConfig = {
  scope: process.env.AZF_FREG_SCOPE || "scope",
  url: process.env.AZF_FREG_URL || "url"
};

export const brreg: BrregConfig = {
  main: process.env.BRREG_MAIN || "main url",
  sub: process.env.BRREG_SUB || "sub url"
};
