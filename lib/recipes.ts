import {z} from "zod";

export const countries = ["한식","일식","양식","중식","인도식","동남아시아식"] as const;
const line = z.string().trim().min(1);
const time = z.number().int().min(1).max(720);
export const recipeSchema = z.object({
  id:z.uuid(), name:line, main:line, side:line,country:z.enum(countries),description:line,
  portions:z.number().int().min(1).max(100),prep:time,difficulty:z.enum(["쉬움","보통","어려움"]),
  protein:line,vegetables:z.array(line),method:line,
  ingredients:z.array(z.object({name:line,amount:z.number().positive(),unit:line,seasoning:z.boolean().default(false)})).min(1),
  steps:z.array(z.object({text:line,minutes:time,parallelGroup:z.number().int().positive().optional()})).min(1),
  equipment:z.array(line),tips:z.string(),kids:z.string(),nutrition:z.string(),substitutions:z.string(),leftovers:z.string(),
  allergens:z.array(line),safety:line,image:z.string().refine(value=> !value || /^\/meals\/\d\.webp$/.test(value) || /^https:\/\//.test(value)),
  source:z.enum(["sample","manual","json","text","ai"]),status:z.enum(["review","structural","cooked"]),
  created:z.iso.datetime(),updated:z.iso.datetime()
}).superRefine(({steps},ctx)=>{
  const completed = new Set<number>();
  let previous: number | undefined;
  steps.forEach(({parallelGroup},index)=>{
    if(previous !== parallelGroup && previous !== undefined) completed.add(previous);
    if(parallelGroup !== undefined && completed.has(parallelGroup))
      ctx.addIssue({code:"custom",path:["steps",index,"parallelGroup"],message:"같은 병렬 그룹의 단계는 연속으로 배치해 주세요."});
    previous=parallelGroup;
  });
});
export type Recipe=z.infer<typeof recipeSchema>;
export function times(recipe:Recipe){
  let cook=0;
  const groups=new Map<number,number>();
  for(const step of recipe.steps){
    if(step.parallelGroup===undefined) cook+=step.minutes;
    else groups.set(step.parallelGroup,Math.max(step.minutes,groups.get(step.parallelGroup)??0));
  }
  for(const minutes of groups.values()) cook+=minutes;
  return {cook,total:recipe.prep+cook};
}
export const normalize=(value:string)=>value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
export function duplicate(recipe:Recipe, recipes:Recipe[]){
  return recipes.find(candidate=>candidate.id!==recipe.id && (
    normalize(candidate.name)===normalize(recipe.name) ||
    (normalize(candidate.main)===normalize(recipe.main)&&normalize(candidate.side)===normalize(recipe.side))
  ));
}
export function seoulDay(date=new Date()){
  return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Seoul",dateStyle:"short"}).format(date);
}
export function scaled(amount:number,from:number,to:number){
  return new Intl.NumberFormat("ko-KR",{maximumSignificantDigits:5}).format(amount*to/from);
}
export function fromText(text:string){
  const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  const ingredients:Recipe["ingredients"]=[];
  const steps:Recipe["steps"]=[];
  const unparsed:string[]=[];
  for(const line of lines.slice(1)){
    const items=line.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(g|kg|ml|L|개|큰술|작은술|컵|모|쪽)$/i);
    const step=line.match(/^\d+[.)]\s*(.+?)\s*\((\d+)\s*분\)$/);
    if(items) ingredients.push({name:items[1],amount:Number(items[2]),unit:items[3],seasoning:false});
    else if(step) steps.push({text:step[1],minutes:Number(step[2])});
    else unparsed.push(line);
  }
  return {name:lines[0]??"",ingredients,steps,unparsed};
}
export function recommended(recipes:Recipe[],excluded:string[]=[]){
  return recipes.filter(r=>r.status!=="review"&&times(r).total<=30&&!excluded.includes(r.id)).slice(0,3).map(r=>r.id);
}
