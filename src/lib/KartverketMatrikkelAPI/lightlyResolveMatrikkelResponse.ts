import XmlReader from "xml-reader";

import type { LightlyResolveDependencies, XsiType } from "../../types/matrikkel.js";
import type { XmlJsonContainer, XmlJsonObject, XmlJsonValue } from "../../types/xmlJson.js";
import { brregByOrgNr } from "../apiCalls/call-brreg.js";
import { fregBySSN } from "../apiCalls/call-freg.js";
import { getChild, getXsiTypeAttribute, isXmlJsonContainer, isXmlJsonObject, mergeIntoObject, setChild } from "../helpers/xmlJson.js";
import { findAllXsiTypesInXml } from "../WSDLClient/WSDLClient.js";

type LightlyResolveContext = {
  xsiTypes: XsiType[];
  dependencies: LightlyResolveDependencies;
  brregCache: Map<string, XmlJsonObject>;
  fregCache: Map<string, XmlJsonObject>;
};

const DEFAULT_DEPENDENCIES: LightlyResolveDependencies = {
  brregLookup: brregByOrgNr,
  fregLookup: (ssn: string): Promise<XmlJsonObject> => fregBySSN(ssn, false, true)
};

const ILLEGAL_ADDRESS_GRADINGS: string[] = ["fortrolig", "strengtFortrolig", "klientadresse"];
const INACTIVE_STATUS = "inaktiv";

const getParentTarget = (parent: XmlJsonContainer | undefined, key: string | undefined): XmlJsonObject | null => {
  if (!parent || key === undefined) {
    return null;
  }

  const target: XmlJsonValue = getChild(parent, key);

  return isXmlJsonObject(target) ? target : null;
};

const resolveJuridiskPerson = async (context: LightlyResolveContext, item: XmlJsonObject, orgNr: string, target: XmlJsonObject | null): Promise<void> => {
  const cachedCompany: XmlJsonObject | undefined = context.brregCache.get(orgNr);
  if (cachedCompany) {
    item.brreg = cachedCompany;
    return;
  }

  try {
    const company: XmlJsonObject | null = await context.dependencies.brregLookup(orgNr);
    if (!company) {
      if (target) {
        target.avviklet = true;
      }

      return;
    }

    if (company.slettedato && target) {
      target.avviklet = true;
    }

    context.brregCache.set(orgNr, company);
    item.brreg = company;
  } catch (error) {
    const message: string = error instanceof Error ? error.message : String(error);
    throw new Error(`Kunne ikke koble til Brønnøysund registeret\n${message}`);
  }
};

const markContactRestrictions = (item: XmlJsonObject, person: XmlJsonObject): void => {
  if (person.kanKontaktes === false) {
    item.kanIkkeKontaktes = true;
    return;
  }

  if (person.kanKontaktes !== true) {
    return;
  }

  if (person.status === INACTIVE_STATUS) {
    // Person with inactive D-number must be handled manually
    item.handleManually = true;
    return;
  }

  const bostedsadresse: XmlJsonValue = person.bostedsadresse;
  const addressGrading: XmlJsonValue = isXmlJsonObject(bostedsadresse) ? bostedsadresse.adressegradering : undefined;
  if (typeof addressGrading === "string" && ILLEGAL_ADDRESS_GRADINGS.includes(addressGrading)) {
    item.handleManually = true;
    // Delete the matrikkel address info
    delete item.bostedsadresse;
    delete item.postadresse;
  }
};

const resolveFysiskPerson = async (context: LightlyResolveContext, item: XmlJsonObject, ssn: string): Promise<void> => {
  const cachedPerson: XmlJsonObject | undefined = context.fregCache.get(ssn);
  if (cachedPerson) {
    // Every occurrence must get the same restrictions, otherwise confidential addresses leak on repeated persons
    item.freg = cachedPerson;
    markContactRestrictions(item, cachedPerson);
    return;
  }

  const person: XmlJsonObject = await context.dependencies.fregLookup(ssn);
  context.fregCache.set(ssn, person);

  if (!person) {
    return;
  }

  item.freg = person;
  markContactRestrictions(item, person);
};

const getTypeName = (xsiTypeAttribute: string): string => (xsiTypeAttribute.includes(":") ? (xsiTypeAttribute.split(":")[1] ?? "") : xsiTypeAttribute);

const resolveXsiTypedItem = async (context: LightlyResolveContext, item: XmlJsonObject, xsiTypeAttribute: string, key: string | undefined, parent: XmlJsonContainer | undefined): Promise<void> => {
  const type: string = getTypeName(xsiTypeAttribute);
  const updatedTypeInfo: XmlJsonObject = {
    _type: type
  };

  const nummer: XmlJsonValue = item.nummer;
  if (type === "JuridiskPerson" && typeof nummer === "string" && nummer) {
    await resolveJuridiskPerson(context, item, nummer, getParentTarget(parent, key));
  } else if (type === "FysiskPerson" && typeof nummer === "string" && nummer) {
    await resolveFysiskPerson(context, item, nummer);
  }

  const xsiMatch: XsiType | undefined = context.xsiTypes.find((xsiType: XsiType): boolean => xsiType.type === type);
  if (xsiMatch?.namespace) {
    updatedTypeInfo._namespace = xsiMatch.namespace;
  }

  const target: XmlJsonValue = parent && key !== undefined ? getChild(parent, key) : undefined;
  if (parent && key !== undefined && target && isXmlJsonContainer(target)) {
    setChild(parent, key, mergeIntoObject(updatedTypeInfo, target));
  }
};

// Strips away the "$" property if all necessary information has been retrieved
const stripAttributes = (item: XmlJsonObject, key: string | undefined, parent: XmlJsonContainer | undefined): void => {
  const attributes: XmlJsonValue = item.$;
  if (!isXmlJsonObject(attributes) || Object.keys(attributes).length > 2) {
    return;
  }

  const target: XmlJsonObject | null = getParentTarget(parent, key);
  if (target) {
    delete target.$;
  }
};

// Recursively resolves the xsi-types. Arrays are visited both as arrays and as keyed objects, as the original implementation did
const lightlyResolve = async (context: LightlyResolveContext, item: XmlJsonValue, key: string | undefined, parent: XmlJsonContainer | undefined): Promise<void> => {
  if (!item) {
    return;
  }

  if (Array.isArray(item)) {
    for (let index = 0; index < item.length; index++) {
      await lightlyResolve(context, item[index], key, item);
    }
  }

  if (isXmlJsonContainer(item)) {
    for (const childKey of Object.keys(item)) {
      await lightlyResolve(context, getChild(item, childKey), childKey, item);
    }
  }

  const xsiTypeAttribute: string | null = getXsiTypeAttribute(item);
  if (!xsiTypeAttribute || !isXmlJsonObject(item)) {
    return;
  }

  await resolveXsiTypedItem(context, item, xsiTypeAttribute, key, parent);
  stripAttributes(item, key, parent);
};

/**
 * Resolves just the items that have a specified xsi type, moving the type to _type (and _namespace when known).
 * Persons are enriched with FREG data and businesses with Brreg data.
 */
export const lightlyResolveMatrikkelResponse = async (
  rawXML: string,
  parsedJSON: XmlJsonValue,
  dependencies: LightlyResolveDependencies = DEFAULT_DEPENDENCIES
): Promise<XmlJsonValue[] | undefined> => {
  if (!rawXML || !parsedJSON) {
    return undefined;
  }

  const xsiTypes: XsiType[] = findAllXsiTypesInXml(XmlReader.parseSync(rawXML));
  const copy: XmlJsonValue = JSON.parse(JSON.stringify(parsedJSON));
  const items: XmlJsonValue[] = Array.isArray(copy) ? copy : [copy];
  const context: LightlyResolveContext = {
    xsiTypes,
    dependencies,
    brregCache: new Map<string, XmlJsonObject>(),
    fregCache: new Map<string, XmlJsonObject>()
  };

  for (const item of items) {
    await lightlyResolve(context, item, undefined, undefined);
  }

  return items;
};
