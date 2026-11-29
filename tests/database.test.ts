import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {expect,it} from "vitest";

it("isolates households and enforces daily and recipe uniqueness in PostgreSQL",async()=>{
  const db=new PGlite();
  const alice="10000000-0000-4000-8000-000000000001";
  const bob="10000000-0000-4000-8000-000000000002";
  const first="20000000-0000-4000-8000-000000000001";
  const second="20000000-0000-4000-8000-000000000002";
  try{
    await db.exec(`create schema auth; create table auth.users(id uuid primary key);
      create role authenticated; create role anon;
      create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      grant usage on schema auth to authenticated,anon;
      grant execute on function auth.uid() to authenticated,anon;
      alter default privileges grant select,insert,update,delete on tables to authenticated,anon;`);
    await db.exec(readFileSync(new URL("../supabase/migrations/202611290001_foundation.sql",import.meta.url),"utf8"));
    await db.exec(`insert into auth.users values ('${alice}'),('${bob}');
      insert into public.users(id,display_name) values ('${alice}','A'),('${bob}','B');
      insert into public.households(id,name) values ('${first}','A'),('${second}','B');
      insert into public.household_members(household_id,user_id) values ('${first}','${alice}'),('${second}','${bob}');
      insert into public.recipes(household_id,details,source) values
      ('${first}','{"name":"A","main":"A","side":"AA"}','sample'),
      ('${second}','{"name":"B","main":"B","side":"BB"}','sample');
      set role authenticated;
      select set_config('request.jwt.claim.sub','${alice}',false);`);
    expect((await db.query("select name from public.recipes")).rows).toEqual([{name:"A"}]);
    await expect(db.query("insert into public.daily_recommendations(household_id,meal_date) values ($1,'2026-11-29')",[second])).rejects.toMatchObject({code:"42501"});
    await db.query("insert into public.daily_recommendations(household_id,meal_date) values ($1,'2026-11-29')",[first]);
    await expect(db.query("insert into public.daily_recommendations(household_id,meal_date) values ($1,'2026-11-29')",[first])).rejects.toMatchObject({code:"23505"});
    await expect(db.query("insert into public.recipes(household_id,details,source) values ($1,$2,'manual')",[first,JSON.stringify({name:" a ",main:"Other",side:"New"})])).rejects.toMatchObject({code:"23505"});
    await db.exec("reset role; set role anon;");
    expect((await db.query("select name from public.recipes")).rows).toEqual([]);
    await db.exec("reset role;");
    await db.exec(readFileSync(new URL("../supabase/migrations/202611290002_cloud_sync.sql",import.meta.url),"utf8"));
    const third="10000000-0000-4000-8000-000000000003";
    await db.exec(`insert into auth.users values ('${third}'); set role authenticated;
      select set_config('request.jwt.claim.sub','${third}',false);`);
    const created=await db.query<{id:string}>("select public.ensure_recipe_household() as id");
    const household=created.rows[0].id;
    expect((await db.query("select public.ensure_recipe_household() as id")).rows).toEqual(created.rows);
    const recipe={id:"30000000-0000-4000-8000-000000000001",name:"저녁",main:"메인",side:"국",source:"manual",status:"review",created:"2026-11-29T00:00:00Z",updated:"2026-11-29T00:00:00Z"};
    const data={recipes:[recipe],favorites:[recipe.id],days:{"2026-11-29":{ids:[recipe.id],selected:recipe.id}}};
    const write=(id:string,revision:number,contents:unknown)=>db.query("select public.write_recipe_state($1,$2,$3) as revision",[id,revision,JSON.stringify(contents)]);
    expect((await write(household,0,data)).rows).toEqual([{revision:1}]);
    expect((await db.query("select public.read_recipe_state($1) as state",[household])).rows).toEqual([{state:{revision:1,data}}]);
    await expect(write(household,0,data)).rejects.toMatchObject({code:"40001"});
    await expect(write(household,1,{...data,favorites:[alice]})).rejects.toMatchObject({code:"23503"});
    expect((await db.query("select public.read_recipe_state($1) as state",[household])).rows).toEqual([{state:{revision:1,data}}]);
    await expect(db.query("delete from public.recipes")).rejects.toMatchObject({code:"42501"});
    await expect(write(first,0,data)).rejects.toMatchObject({code:"42501"});
    expect((await db.query("select public.read_recipe_state($1) as state",[first])).rows).toEqual([{state:null}]);
    await db.exec("reset role; set role anon;");
    await expect(db.query("select public.ensure_recipe_household()")).rejects.toMatchObject({code:"42501"});
  }finally{await db.close();}
},20000);
