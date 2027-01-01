import definitions from "./definitions.json";
import released from "./released.json";
import { createPathwayCatalog } from "./index";

export const pathwayCatalog = createPathwayCatalog(definitions, released);
