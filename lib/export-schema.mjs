import {writeFileSync} from "node:fs";
import {toJSONSchema} from "zod";
import {recipeSchema} from "./recipes.ts";

const schema=toJSONSchema(recipeSchema);
writeFileSync(new URL("../data/recipe-schema.json",import.meta.url),JSON.stringify(schema,null,2)+"\n");
