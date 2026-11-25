import xmlQuery from "xml-query";

import type { NamespaceReference, SchemaNode, XsiType } from "../../types/matrikkel.js";
import type { XmlNode } from "../../types/xmlNode.js";
import { listFiles, readParsedFile } from "./wsdlFiles.js";

/**
 * Functions for parsing and resolving wsdl and xsd-files to resolve class-names and data types.
 * The purpose of this is that the Matrikkel documentation can be hard to read or have missing information.
 * This client makes it possible to specify resolve=true in the requests.
 * This will make the API resolve any type information in the response.
 */

type XmlQuery = ReturnType<typeof xmlQuery>;
type SchemaValue = SchemaNode[string];

const MATRIKKEL_NAMESPACE_PREFIX = "http://matrikkel";
const XMLNS_ATTRIBUTE_PREFIX = "xmlns:";

const getAttributes = (query: XmlQuery): Record<string, string> => {
  const attributes: string | Record<string, string> | undefined = query.attr();

  return typeof attributes === "object" && attributes !== null ? attributes : {};
};

const getAttribute = (query: XmlQuery, name: string): string | undefined => {
  const attribute: string | Record<string, string> | undefined = query.attr(name);

  return typeof attribute === "string" ? attribute : undefined;
};

// Mirrors object spread semantics: objects copy their own keys, strings copy each character by index, other primitives copy nothing
const spreadAsInherited = (value: SchemaValue): SchemaNode => {
  const inheritedNode: SchemaNode = {
    $inherited: true
  };

  if (typeof value === "string") {
    Array.from({ length: value.length }).forEach((_: unknown, index: number): void => {
      inheritedNode[String(index)] = value[index];
    });

    return inheritedNode;
  }

  if (typeof value === "object") {
    Object.assign(inheritedNode, value);
  }

  return inheritedNode;
};

/**
 * Get all namespaces and schema locations used in a xsd-file
 */
const getNamespacesAndSchemaLocations = (parsedXML: XmlNode): NamespaceReference[] => {
  const schemaAttributes: Record<string, string> = getAttributes(xmlQuery(parsedXML).find("xs:schema"));
  const namespaces: NamespaceReference[] = Object.keys(schemaAttributes)
    .filter((attributeName: string): boolean => attributeName.startsWith(XMLNS_ATTRIBUTE_PREFIX))
    .map(
      (attributeName: string): NamespaceReference => ({
        id: attributeName.split(":")[1] ?? "",
        namespace: schemaAttributes[attributeName] ?? ""
      })
    );

  const imports: XmlQuery = xmlQuery(parsedXML).find("xs:import");
  imports.each((element: XmlNode): void => {
    const importedNamespace: string | undefined = element.attributes?.namespace;
    const schemaLocation: string | undefined = element.attributes?.schemaLocation;
    if (!(importedNamespace && schemaLocation)) {
      return;
    }

    namespaces.forEach((namespaceReference: NamespaceReference): void => {
      if (namespaceReference.namespace === importedNamespace) {
        namespaceReference.schemaLocation = schemaLocation;
      }
    });
  });

  return namespaces;
};

/**
 * Returns the schema file matching the provided namespace.
 * Files whose name starts with the last namespace segment are searched first, and the last matching file wins.
 */
const findSchemaForNamespace = (namespace: string): string => {
  if (!namespace.includes("/")) {
    throw new Error(`Cannot find schema for namespace "${namespace}": the namespace is not a valid url`);
  }

  const files: string[] = listFiles();
  const fileHint: string = namespace.substring(namespace.lastIndexOf("/") + 1).toLowerCase();
  const firstSearchFiles: string[] = files.filter((file: string): boolean => file.toLowerCase().startsWith(fileHint));
  const orderedFiles: string[] = firstSearchFiles.concat(files.filter((file: string): boolean => !firstSearchFiles.includes(file)));

  const matchingFiles: string[] = orderedFiles.filter((file: string): boolean => getAttribute(xmlQuery(readParsedFile(file)).find("xs:schema"), "targetNamespace") === namespace);
  const foundFile: string | undefined = matchingFiles.at(-1);
  if (!foundFile) {
    throw new Error(`Cannot find schema for namespace "${namespace}": no wsdl/xsd file has it as targetNamespace`);
  }

  return foundFile;
};

const collectXsiType = (typesArray: XsiType[], namespaces: NamespaceReference[], qualifiedName: string): void => {
  const [typeNamespaceId, typeName] = qualifiedName.split(":");
  const typeNamespace: string | undefined = namespaces.find((namespaceReference: NamespaceReference): boolean => namespaceReference.id === typeNamespaceId)?.namespace;
  if (!typeNamespace || typeName === undefined) {
    return;
  }

  const isAlreadyAdded: boolean = typesArray.some((xsiType: XsiType): boolean => xsiType.type === typeName && xsiType.namespace === typeNamespace);
  if (!isAlreadyAdded) {
    typesArray.push({
      type: typeName,
      namespace: typeNamespace
    });
  }
};

// Recursively search through the data for xsi types
const searchForXsiTypes = (element: XmlNode, namespaces: NamespaceReference[], typesArray: XsiType[], level: number): XsiType[] => {
  if (level === 0 && element.name?.includes(":")) {
    collectXsiType(typesArray, namespaces, element.name);
  }

  const xsiTypeAttribute: string | undefined = element.attributes?.["xsi:type"];
  if (xsiTypeAttribute?.includes(":")) {
    collectXsiType(typesArray, namespaces, xsiTypeAttribute);
  }

  if (Array.isArray(element.children)) {
    element.children.forEach((child: XmlNode): void => {
      searchForXsiTypes(child, namespaces, typesArray, level + 1);
    });
  }

  return typesArray;
};

const getResponseNamespaces = (response: XmlNode): NamespaceReference[] => {
  const attributes: Record<string, string> = response.attributes && typeof response.attributes === "object" ? response.attributes : {};

  return Object.keys(attributes).flatMap((attributeName: string): NamespaceReference[] => {
    const namespace: string = attributes[attributeName] ?? "";
    if (attributeName.startsWith(XMLNS_ATTRIBUTE_PREFIX)) {
      return [
        {
          id: attributeName.split(":")[1] ?? "",
          namespace
        }
      ];
    }

    if (attributeName === "xmlns") {
      return [
        {
          id: "ns",
          namespace
        }
      ];
    }

    return [];
  });
};

/**
 * Retrieves all XSI-types found in the provided XML
 */
export const findAllXsiTypesInXml = (parsedXML: XmlNode): XsiType[] => {
  const xsiTypes: XsiType[] = [];
  const responses: XmlQuery = xmlQuery(parsedXML).find("Body").children();

  responses.each((response: XmlNode): void => {
    const types: XsiType[] = searchForXsiTypes(response, getResponseNamespaces(response), [], 0);

    types.forEach((type: XsiType): void => {
      const isAlreadyAdded: boolean = xsiTypes.some((xsiType: XsiType): boolean => xsiType.type === type.type && xsiType.namespace === type.namespace);
      if (type.type && type.namespace && !isAlreadyAdded) {
        xsiTypes.push(type);
      }
    });
  });

  return xsiTypes;
};

/**
 * Resolves and creates an object containing all inherited properties and element-types for a given root-type.
 * Returns undefined if an inherited property starting with "$" is encountered.
 */
const resolveType = (currentObject: SchemaNode, typeName: string | undefined, namespace: string | undefined): SchemaNode | undefined => {
  if (!typeName || !namespace) {
    return currentObject;
  }

  const parsed: XmlNode = readParsedFile(findSchemaForNamespace(namespace));
  const namespaces: NamespaceReference[] = getNamespacesAndSchemaLocations(parsed);

  let foundType: XmlNode | undefined;
  xmlQuery(parsed)
    .find("xs:complexType")
    .each((type: XmlNode): void => {
      if (type.attributes?.name === typeName) {
        foundType = type;
      }
    });

  if (!foundType) {
    return currentObject;
  }

  const extensionBase: string | undefined = getAttribute(xmlQuery(foundType).find("xs:extension"), "base");
  if (extensionBase) {
    const [extensionNamespaceId, extensionType] = extensionBase.split(":");
    const extensionNamespace: string | undefined = namespaces.find((namespaceReference: NamespaceReference): boolean => namespaceReference.id === extensionNamespaceId)?.namespace || undefined;
    const extensionObject: SchemaNode | undefined = resolveType(currentObject, extensionType, extensionNamespace);

    for (const key of Object.keys(extensionObject ?? {})) {
      if (key.startsWith("$")) {
        return undefined;
      }

      currentObject[key] = spreadAsInherited(extensionObject?.[key]);
    }
  }

  xmlQuery(foundType)
    .find("xs:element")
    .each((element: XmlNode): void => {
      const elementName: string | undefined = element.attributes?.name;
      const elementType: string | undefined = element.attributes?.type;
      if (!(elementName && elementType)) {
        return;
      }

      const [namespaceId, type] = elementType.split(":");
      const elementNode: SchemaNode = {
        _type: type,
        _namespaceId: namespaceId
      };

      const elementNamespace: string | undefined = namespaces.find((namespaceReference: NamespaceReference): boolean => namespaceReference.id === namespaceId)?.namespace;
      if (elementNamespace) {
        elementNode._namespace = elementNamespace;
      }

      currentObject[elementName] = elementNode;

      if (elementNamespace?.startsWith(MATRIKKEL_NAMESPACE_PREFIX)) {
        resolveType(elementNode, type, elementNamespace);
      }
    });

  return currentObject;
};

/**
 * Resolves the full schema (including inherited elements) for a type in a namespace
 */
export const findElementTypeInOtherType = (namespace: string, typeName: string): SchemaNode | undefined => {
  if (!namespace || !typeName) {
    return undefined;
  }

  return resolveType({}, typeName, namespace);
};
