import { pathwayCatalog } from "../src/lib/health-pathways/catalog";

console.log(
  `Health pathways validated: ${pathwayCatalog.list().length} public pathways`,
);
