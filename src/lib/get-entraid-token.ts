import { type AccessToken, DefaultAzureCredential } from "@azure/identity";

const credential: DefaultAzureCredential = new DefaultAzureCredential({});

export default async (scope: string): Promise<string> => {
  if (!process.env.AZURE_CLIENT_ID || !process.env.AZURE_CLIENT_SECRET || !process.env.AZURE_TENANT_ID) {
    throw new Error("AZURE_TENANT_ID, AZURE_CLIENT_ID, and AZURE_CLIENT_SECRET must be set in environment variables");
  }

  const accessToken: AccessToken = await credential.getToken(scope);
  return accessToken.token;
};
