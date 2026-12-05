// @ts-check
import { appRoot } from "@prisma/composer";
import { variable } from "@prisma/composer-prisma-cloud";
import { dataContract, postgres } from "@prisma/composer-prisma-cloud/orm";
import backendService from "./backend/src/service.mjs";
import frontendService from "./frontend/service.mjs";
import contractJson from "./backend/src/prisma/contract.json" with { type: "json" };

const catalogData = dataContract(contractJson);

export default appRoot("khaanawal", ({ provision }) => {
  const jwtSecret = provision(variable.secret({ name: "JWT_SECRET" })); // Signs the API's login tokens.
  const db = provision(postgres({ name: "db", contract: catalogData, config: "./prisma.config.ts" }));

  const backend = provision(backendService, { deps: { db }, input: { jwtSecret } });
  provision(frontendService, { deps: { api: backend.http } });
});
