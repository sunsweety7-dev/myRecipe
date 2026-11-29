import {describe,expect,it} from "vitest";
import {duplicate,fromText,recipeSchema,recommended,scaled,seoulDay,times} from "../lib/recipes";
import seed from "../data/recipes.json";
const samples=recipeSchema.array().parse(seed);
describe("Phase 1 recipe domain",()=>{
  it("counts parallel steps once and includes prep",()=>expect(times(samples[0])).toEqual({cook:15,total:20}));
  it("rejects repeated parallel groups that are not contiguous",()=>expect(recipeSchema.safeParse({...samples[0],steps:[samples[0].steps[0],{text:"다음",minutes:3},samples[0].steps[1]]}).success).toBe(false));
  it("scales amount without changing recipe duration",()=>{expect(scaled(500,4,2)).toBe("250");expect(times(samples[0]).total).toBe(20);});
  it("detects duplicate dishes by normalized names",()=>expect(duplicate({...samples[0],id:"copy",name:" 간장 닭다리살 덮밥!"},samples)?.id).toBe(samples[0].id));
  it("extracts known recipe lines and preserves unmatched notes",()=>expect(fromText("새 레시피\n양파 100g\n1. 볶아요 (5분)\n소금 약간")).toEqual({name:"새 레시피",ingredients:[{name:"양파",amount:100,unit:"g",seasoning:false}],steps:[{text:"볶아요",minutes:5}],unparsed:["소금 약간"]}));
  it("rolls over at Seoul midnight",()=>{expect(seoulDay(new Date("2026-11-29T14:59:00Z"))).toBe("2026-11-29");expect(seoulDay(new Date("2026-11-29T15:00:00Z"))).toBe("2026-11-30");});
  it("excludes unreviewed and overlength recipes",()=>expect(recommended([{...samples[0],status:"review"},{...samples[1],prep:45},samples[2]])).toEqual([samples[2].id]));
});
