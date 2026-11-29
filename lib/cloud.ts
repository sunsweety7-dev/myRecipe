import {createClient} from "@supabase/supabase-js";
import {z} from "zod";
import {recipeSchema} from "./recipes";

export const dataSchema=z.object({
  recipes:recipeSchema.array(),
  favorites:z.uuid().array(),
  days:z.record(z.iso.date(),z.object({ids:z.uuid().array().max(3),selected:z.uuid().optional()})),
});
export type MealData=z.infer<typeof dataSchema>;
const cloudSnapshot=z.object({revision:z.number().int().nonnegative(),data:dataSchema});
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const supabase=url && key ? createClient(url,key) : null;

export async function readCloud(household:string){
  const {data,error}=await supabase!.rpc("read_recipe_state",{target:household});
  if(error) throw error;
  return cloudSnapshot.parse(data);
}
