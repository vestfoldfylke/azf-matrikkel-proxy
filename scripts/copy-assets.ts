import fs from "node:fs";

// Non-TypeScript files the compiled code reads at runtime, relative to the repository root
type AssetDirectory = {
  source: string;
  destination: string;
};

const ASSET_DIRECTORIES: AssetDirectory[] = [
  {
    source: "src/lib/TemplateClient/templates",
    destination: "dist/src/lib/TemplateClient/templates"
  },
  {
    source: "src/lib/WSDLClient/wsdl",
    destination: "dist/src/lib/WSDLClient/wsdl"
  }
];

ASSET_DIRECTORIES.forEach((assetDirectory: AssetDirectory): void => {
  fs.cpSync(assetDirectory.source, assetDirectory.destination, {
    recursive: true
  });
});
