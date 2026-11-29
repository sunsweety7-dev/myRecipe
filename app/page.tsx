"use client";

import Image from "next/image";
import {useEffect,useState,useSyncExternalStore,type FormEvent} from "react";
import {ArrowUpRight, CalendarDays, Clock3, CookingPot, Heart, House, Plus, Refrigerator, RotateCw, ShoppingBasket, Sparkles, UserRound, UsersRound, X, Search, BookOpen, Leaf, ChevronRight} from "lucide-react";
import type {User} from "@supabase/supabase-js";
import {supabase,type MealData} from "../lib/cloud";
import {useCloudState,useCloudUser} from "../lib/use-cloud";
import seed from "../data/recipes.json";
import {countries,duplicate,fromText,recipeSchema,recommended,scaled,seoulDay,times,type Recipe} from "../lib/recipes";

const sample=recipeSchema.array().parse(seed);
const key="family-meal-planner-v1";
const tabs=[["홈",House],["레시피",BookOpen],["냉장고",Refrigerator],["장보기",ShoppingBasket],["식단",CalendarDays]] as const;
type Tab=typeof tabs[number][0];
type Day={ids:string[];selected?:string};
type Data=MealData;
const empty:Data={recipes:sample,favorites:[],days:{}};
const subscribe=(callback:()=>void)=>{
  window.addEventListener("storage",callback);
  window.addEventListener(key,callback);
  return ()=>{window.removeEventListener("storage",callback);window.removeEventListener(key,callback);};
};
const serverSnapshot=()=>"";
const subscribeDay=(callback:()=>void)=>{
  const interval=window.setInterval(callback,30000);
  window.addEventListener("focus",callback);
  return ()=>{window.clearInterval(interval);window.removeEventListener("focus",callback);};
};
const snapshot=()=>{try{return localStorage.getItem(key)??"";}catch{return "";}};
const statusLabels={structural:"구조 검증",review:"검토 대기",cooked:"조리 검증"};
const sourceLabels={sample:"샘플",manual:"직접 등록",json:"JSON 가져오기",text:"텍스트 가져오기",ai:"AI"};
const reasons=["간장 양념으로 온 가족이 먹기 편해요.","생선과 채소를 한 끼에 챙길 수 있어요.","메인과 채소를 한 번에 준비해요."];
function draft():Recipe{
  const now=new Date().toISOString();
  return {id:crypto.randomUUID(),name:"",main:"",side:"",country:"한식",description:"",portions:4,prep:5,difficulty:"쉬움",protein:"",vegetables:[],method:"",ingredients:[],steps:[],equipment:[],tips:"",kids:"",nutrition:"",substitutions:"",leftovers:"",allergens:[],safety:"",image:"",source:"manual",status:"review",created:now,updated:now};
}
function KoreanDate({day}:{day:string}){
  if(!day)return <>서울 기준</>;
  return <>{new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",month:"long",day:"numeric",weekday:"long"}).format(new Date(day+"T12:00:00+09:00")).replace("일 ","일 · ")}</>;
}
export default function Page(){
  const user=useCloudUser();
  return <Planner key={user?.id??"demo"} user={user}/>;
}
function Planner({user}:{user:User|null}){
  const cloud=useCloudState(user);
  const raw=useSyncExternalStore(subscribe,snapshot,serverSnapshot);
  let data=empty;
  try{if(!user&&raw)data=JSON.parse(raw) as Data;}catch{}
  if(user&&cloud.record){
    const remote=cloud.record.data;
    data=cloud.record.revision===0&&!remote.recipes.length?{...remote,recipes:sample}:remote;
  }
  const [tab,setTab]=useState<Tab>("홈");
  const day=useSyncExternalStore(subscribeDay,seoulDay,serverSnapshot);
  const [active,setActive]=useState<Recipe|null>(null);
  const [editor,setEditor]=useState<Recipe|null>(null);
  const [panel,setPanel]=useState<"import"|"profile"|null>(null);
  const [portions,setPortions]=useState(4);
  const [query,setQuery]=useState("");
  const [country,setCountry]=useState("전체");
  const [duration,setDuration]=useState("");
  const [difficulty,setDifficulty]=useState("");
  const [method,setMethod]=useState("");
  const [onlyFavorites,setOnlyFavorites]=useState(false);
  const [notice,setNotice]=useState("");
  const [input,setInput]=useState("");
  const [editingJson,setEditingJson]=useState("");
  const [error,setError]=useState("");
  const [confirmDelete,setConfirmDelete]=useState(false);

  async function save(next:Data){
    if(user){
      const result=await cloud.save(next);
      if(result){
        if(active||editor||panel)setError(result);
        else setNotice(result);
      }
      return !result;
    }
    try{localStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new Event(key));return true;}
    catch{setNotice("브라우저에 저장할 수 없어요. 저장 공간을 확인해 주세요.");return false;}
  }
  useEffect(()=>{
    if(!day||user)return;
    try{
      const state=JSON.parse(localStorage.getItem(key)??JSON.stringify(empty)) as Data;
      if(!state.days[day]){
        localStorage.setItem(key,JSON.stringify({...state,days:{...state.days,[day]:{ids:recommended(state.recipes)}}}));
        window.dispatchEvent(new Event(key));
      }
    }catch{/* The menu remains available in memory if browser storage is blocked. */}
  },[day,user]);
  useEffect(()=>{
    if(!notice)return;
    const timer=setTimeout(()=>setNotice(""),4200);
    return ()=>clearTimeout(timer);
  },[notice]);

  const today=data.days[day]??{ids:recommended(data.recipes)};
  const picks=today.ids.map(id=>data.recipes.find(r=>r.id===id)).filter((r):r is Recipe=>!!r&&r.status!=="review");
  const filtered=data.recipes.filter(r=>(country==="전체"||r.country===country)
    &&(!duration||times(r).total<=Number(duration))&&(!difficulty||r.difficulty===difficulty)
    &&(!method||r.method===method)&&(!onlyFavorites||data.favorites.includes(r.id))
    &&[r.name,r.main,r.side,...r.ingredients.map(i=>i.name)].some(s=>s.toLowerCase().includes(query.toLowerCase().trim())));
  function setToday(next:Day){return save({...data,days:{...data.days,[day]:next}});}
  async function refresh(id?:string){
    const alternatives=recommended(data.recipes,today.ids);
    if(!alternatives.length){setNotice("새로 추천할 수 있는 레시피가 없어요.");return;}
    const ids=id?today.ids.map(item=>item===id?alternatives[0]:item):[...alternatives,...today.ids].slice(0,3);
    if(await setToday({...today,ids}))setNotice("오늘의 추천을 업데이트했어요.");
  }
  async function favorite(id:string){
    const existed=data.favorites.includes(id);
    if(await save({...data,favorites:existed?data.favorites.filter(x=>x!==id):[...data.favorites,id]}))
      setNotice(existed?"즐겨찾기에서 뺐어요.":"즐겨찾기에 담았어요.");
  }
  async function select(id:string){
    if(await setToday({...today,selected:id}))setNotice("오늘 저녁으로 저장했어요.");
  }
  function show(recipe:Recipe){setError("");setActive(recipe);setPortions(recipe.portions);setConfirmDelete(false);}
  function openEditor(recipe:Recipe){
    setEditingJson(JSON.stringify(recipe,null,2));setError("");setPanel(null);setActive(null);setEditor(recipe);
  }
  function updateField<K extends keyof Recipe>(field:K,value:Recipe[K]){
    if(!editor)return;
    try{
      const next={...JSON.parse(editingJson),[field]:value};
      setEditor({...editor,[field]:value});
      setEditingJson(JSON.stringify(next,null,2));
      setError("");
    }catch{setError("아래 JSON 형식을 먼저 수정해 주세요.");}
  }
  async function storeRecipes(event:FormEvent){
    event.preventDefault();
    try{
      const value=JSON.parse(editingJson);
      for(const field of ["vegetables","equipment","allergens"]) if(Array.isArray(value[field])) value[field]=value[field].filter((entry:unknown)=>typeof entry!=="string"||entry.trim());
      const recipe=recipeSchema.parse({...value,id:editor!.id,created:editor!.created,updated:new Date().toISOString(),source:editor!.source,status:"review"});
      if(duplicate(recipe,data.recipes))throw new Error("이름이나 메인·사이드 조합이 같은 레시피가 있어요.");
      if(!await save({...data,recipes:[...data.recipes.filter(r=>r.id!==recipe.id),recipe]}))return;
      setEditor(null);setTab("레시피");setNotice("검토 대기 레시피로 저장했어요.");
    }catch(e){setError(e instanceof SyntaxError?"JSON 형식을 확인해 주세요.":e instanceof Error?e.message:"저장할 수 없어요.");}
  }
  async function importJSON(){
    try{
      const value=JSON.parse(input);
      const records=Array.isArray(value)?value:[value];
      if(!records.length)throw new Error("가져올 레시피가 없어요.");
      const recipes=[...data.recipes];
      for(const record of records){
        if(typeof record!=="object"||record===null)throw new Error("레시피 객체를 입력해 주세요.");
        const fresh=draft();
        const recipe=recipeSchema.parse({...record,id:fresh.id,created:fresh.created,updated:fresh.updated,source:"json",status:"review"});
        if(duplicate(recipe,recipes))throw new Error(recipe.name+" 레시피가 이미 있어요.");
        recipes.push(recipe);
      }
      if(!await save({...data,recipes}))return;
      setPanel(null);setTab("레시피");setNotice("검토 대기 레시피를 가져왔어요.");
    }catch(e){setError(e instanceof Error?e.message:"가져오기에 실패했어요.");}
  }
  function download(){
    const blob=new Blob([JSON.stringify(data.recipes,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download="family-recipes.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function remove(){
    if(!active)return;
    const id=active.id;
    const days=Object.fromEntries(Object.entries(data.days).map(([date,d])=>[date,{ids:d.ids.filter(x=>x!==id),selected:d.selected===id?undefined:d.selected}]));
    if(await save({recipes:data.recipes.filter(r=>r.id!==id),favorites:data.favorites.filter(x=>x!==id),days})){
      setActive(null);setNotice("레시피를 삭제했어요.");
    }
  }
  function card(r:Recipe,index:number,home:boolean){
    return <article className="meal" key={r.id}>
      <div className="meal-photo">
        <button type="button" className="photo-open" aria-label={r.name+" 상세 보기"} onClick={()=>show(r)}>
          <CookingPot aria-hidden="true" size={44}/>
          {r.image && <Image unoptimized fill sizes="(max-width: 540px) 100vw, (max-width: 850px) 50vw, 33vw" src={r.image} alt={r.name} onError={e=>{e.currentTarget.hidden=true;}}/>}
        </button>
        <span className="cuisine">{r.country}</span>
        <button className={"heart "+(data.favorites.includes(r.id)?"hearted":"")} aria-label={r.name+" 즐겨찾기"} aria-pressed={data.favorites.includes(r.id)} onClick={()=>favorite(r.id)}><Heart size={19}/></button>
      </div>
      <div className="meal-body">
        <button className="meal-title" onClick={()=>show(r)}>{r.name}<ArrowUpRight size={16}/></button>
        <p className="side">+ {r.side}</p>
        <div className="meta"><span><Clock3 size={15}/> {times(r).total}분</span><span><UsersRound size={16}/> {r.portions}인분</span></div>
        {home?<><p className="reason"><Sparkles size={15}/> {r.source==="sample"&&sample.findIndex(s=>s.id===r.id)<3?reasons[sample.findIndex(s=>s.id===r.id)]:r.description}</p>
          <div className="card-actions"><button className={"choose "+(today.selected===r.id?"selected":"")} onClick={()=>select(r.id)}>{today.selected===r.id?"오늘 저녁으로 선택됨":"오늘 저녁으로 선택"}</button><button className="rotate" aria-label={`${index+1}번 메뉴 다시 추천`} onClick={()=>refresh(r.id)}><RotateCw size={17}/></button></div></>
          :<p className="provenance">{sourceLabels[r.source]} · {statusLabels[r.status]}</p>}
      </div>
    </article>;
  }
  const selected=data.recipes.find(r=>r.id===today.selected);
  const navigate=(next:Tab)=>{setTab(next);setOnlyFavorites(false);};
  return <>
    <header className="top"><div className="top-inner"><button className="brand" onClick={()=>navigate("홈")}><span><CookingPot size={22}/></span>마이레시피(myRecipe)</button><button className="profile" onClick={()=>setPanel("profile")} aria-label="가족 프로필"><UserRound size={20}/></button></div></header>
    <main>
      {user&&!cloud.record&&<div className="empty" role="status">{cloud.error||"가족 데이터를 불러오는 중이에요."} {cloud.error&&<button className="outline" onClick={cloud.retry}>다시 연결</button>}</div>}
      {(!user||cloud.record)&&tab==="홈"&&<>
        <section className="intro"><div className="date"><CalendarDays size={17}/> <KoreanDate day={day}/></div><h1>오늘 저녁, 뭐 먹지?</h1><p>우리 가족을 위한 따뜻한 저녁 식단을 골라보세요.</p></section>
        <section aria-labelledby="recommend-title">
          <div className="section-top"><div><h2 id="recommend-title">오늘의 추천 식단</h2><p>메인과 사이드를 함께, 30분 안에 준비해요.</p></div><button className="outline" onClick={()=>refresh()}><RotateCw size={16}/> <span>전체 다시 추천</span></button></div>
          {picks.length<3&&<p className="empty" role="status">추천 가능한 메뉴가 {picks.length}개예요. 레시피 목록을 확인해 주세요.</p>}
          <div className="meal-grid">{picks.map((r,i)=>card(r,i,true))}</div>
        </section>
        <section className="tiles" aria-label="장보기와 레시피">
          <button className="tile pantry-tile" onClick={()=>navigate("냉장고")}><span className="tile-icon"><Leaf size={23}/></span><span><strong>냉장고 속 식재료</strong><small>소비기한과 보유 재료를 한곳에서</small></span><ChevronRight size={19}/></button>
          <button className="tile recipe-tile" onClick={()=>navigate("레시피")}><span className="tile-icon"><BookOpen size={22}/></span><span><strong>우리 집 레시피</strong><small>라이브러리에 {data.recipes.length}개의 레시피가 있어요</small></span><ChevronRight size={19}/></button>
        </section>
        <button className="outline new-home" onClick={()=>openEditor(draft())}><Plus size={18}/> 레시피 등록</button>
      </>}
      {(!user||cloud.record)&&tab==="레시피"&&<>
        <section className="intro"><div className="date"><BookOpen size={17}/> 레시피 라이브러리</div><h1>우리 집 레시피</h1><p>메뉴를 검색하거나 새로운 레시피를 모아보세요.</p></section>
        <div className="library-actions"><button className="primary" onClick={()=>openEditor(draft())}><Plus size={18}/> 레시피 등록</button><button className="outline" onClick={()=>{setPanel("import");setInput("");setError("");}}>가져오기</button><button className="outline" onClick={download}>JSON 내보내기</button></div>
        <div className="filters"><label className="search"><Search size={19}/><input placeholder="메뉴 또는 식재료 검색" aria-label="메뉴 또는 식재료 검색" value={query} onChange={e=>setQuery(e.target.value)}/></label>
          <select aria-label="요리 국가" value={country} onChange={e=>setCountry(e.target.value)}>{["전체",...countries].map(c=><option key={c}>{c}</option>)}</select>
          <select aria-label="조리시간" value={duration} onChange={e=>setDuration(e.target.value)}><option value="">시간 전체</option><option value="20">20분 이하</option><option value="30">30분 이하</option></select>
          <select aria-label="난이도" value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option value="">난이도 전체</option>{["쉬움","보통","어려움"].map(x=><option key={x}>{x}</option>)}</select>
          <select aria-label="조리 방법" value={method} onChange={e=>setMethod(e.target.value)}><option value="">방법 전체</option>{[...new Set(data.recipes.map(r=>r.method))].map(m=><option key={m}>{m}</option>)}</select>
          <button className="outline" aria-pressed={onlyFavorites} onClick={()=>setOnlyFavorites(!onlyFavorites)}><Heart size={16}/> 즐겨찾기</button></div>
        <p className="count">{filtered.length}개 레시피</p>
        {filtered.length?<div className="meal-grid">{filtered.map((r,i)=>card(r,i,false))}</div>:<p className="empty">조건에 맞는 레시피가 없어요.</p>}
      </>}
      {(!user||cloud.record)&&tab==="식단"&&<><section className="intro"><div className="date"><CalendarDays size={17}/> <KoreanDate day={day}/></div><h1>오늘 저녁 식단</h1></section>{selected?<div className="meal-grid">{card(selected,0,false)}</div>:<p className="empty">홈에서 오늘 저녁 메뉴를 선택해 주세요.</p>}<h2 className="archive-title">날짜별 추천 기록</h2><div className="history">{Object.entries(data.days).sort(([a],[b])=>b.localeCompare(a)).map(([date,record])=><details key={date}><summary><KoreanDate day={date}/></summary><ul>{record.ids.flatMap(id=>{const recipe=data.recipes.find(r=>r.id===id);return recipe?[<li key={id}><button onClick={()=>show(recipe)}>{recipe.name}</button></li>]:[];})}</ul></details>)}</div></>}
      {(tab==="냉장고"||tab==="장보기")&&<><section className="intro"><h1>{tab}</h1></section><div className="empty"><p>{tab==="냉장고"?"식재료 등록과 소비기한 관리는 Phase 3에서 제공할 예정이에요.":"선택한 식단의 장보기 목록은 Phase 3에서 제공할 예정이에요."}</p><button className="outline" onClick={()=>navigate("홈")}>홈으로 돌아가기</button></div></>}
    </main>
    <nav aria-label="하단 메뉴"><div>{tabs.map(([label,Icon])=><button key={label} aria-current={tab===label?"page":undefined} onClick={()=>navigate(label)}><Icon size={22}/><span>{label}</span></button>)}</div></nav>
    {notice&&<div className="toast" role="status">{notice}</div>}
    {(active||editor||panel)&&<Modal title={active?.name??(editor?"레시피 편집":panel==="profile"?"가족 프로필":"레시피 가져오기")} close={()=>{setActive(null);setEditor(null);setPanel(null);setError("");}}>
      {active&&<>
        {error&&<p role="alert">{error}</p>}
        <p className="provenance">{sourceLabels[active.source]} · {statusLabels[active.status]}</p>
        <p>{active.description}</p><p><strong>{active.main}</strong> + {active.side} · {active.country}</p>
        <p>준비 {active.prep}분 · 조리 {times(active).cook}분 · 전체 {times(active).total}분 · {active.difficulty} · {active.method}</p>
        <p>단백질 {active.protein} · 채소 {active.vegetables.join(", ")||"미입력"}</p>
        <p>조리기구 {active.equipment.join(", ")||"미입력"}</p>
        <h3>식재료</h3><label>인분 <input type="number" min="1" max="100" value={portions} onChange={e=>{const value=e.target.valueAsNumber;if(Number.isInteger(value)&&value>=1&&value<=100)setPortions(value);}}/></label>
        <ul>{active.ingredients.map((item,i)=><li key={i}>{item.name} {scaled(item.amount,active.portions,portions)} {item.unit}{item.seasoning?" (양념)":""}</li>)}</ul>
        <h3>조리 단계</h3><ol>{active.steps.map((step,i)=><li key={i}>{step.text} · {step.minutes}분{step.parallelGroup?" · 병렬 그룹 "+step.parallelGroup:""}</li>)}</ol>
        <h3>알레르기 및 식품 안전</h3><p>{active.allergens.length?active.allergens.join(", "):"등록된 알레르기 정보 없음"} · {active.safety}</p>
        {([["시간 절약",active.tips],["아이 참여",active.kids],["영양 포인트",active.nutrition],["재료 대체",active.substitutions],["남은 음식",active.leftovers]]).map(([title,value])=>value&&<p key={title}><strong>{title}</strong> · {value}</p>)}
        <p className="provenance">등록 {seoulDay(new Date(active.created))} · 수정 {seoulDay(new Date(active.updated))}</p>
        <div className="library-actions"><button className="outline" onClick={()=>openEditor(active)}>수정</button><button className="outline" onClick={()=>{const copy=draft();openEditor({...active,id:copy.id,created:copy.created,name:active.name+" (복사)",main:active.main+" (복사)",source:"manual",status:"review"});}}>복제</button><button className="outline" onClick={()=>setConfirmDelete(true)}>삭제</button></div>
        {confirmDelete&&<p role="alert">이 레시피와 추천 기록의 연결을 삭제할까요? <button className="outline" onClick={remove}>삭제 확인</button> <button className="outline" onClick={()=>setConfirmDelete(false)}>취소</button></p>}
      </>}
      {editor&&<form onSubmit={storeRecipes}><p>새 레시피와 수정본은 검토 대기로 저장됩니다.</p>
        {(["name","main","side","description","protein","method","safety","image","tips","kids","nutrition","substitutions","leftovers"] as const).map((field,i)=><label className="field" key={field}>{["식단명","메인 요리","사이드·국","설명","주요 단백질","조리 방법","식품 안전","이미지 HTTPS 주소","시간 절약","아이 참여","영양 포인트","재료 대체","남은 음식"][i]}<input value={editor[field]} onChange={e=>updateField(field,e.target.value)}/></label>)}
        <div className="form-grid">
          <label className="field">요리 국가<select value={editor.country} onChange={e=>updateField("country",e.target.value as Recipe["country"])}>{countries.map(c=><option key={c}>{c}</option>)}</select></label>
          <label className="field">난이도<select value={editor.difficulty} onChange={e=>updateField("difficulty",e.target.value as Recipe["difficulty"])}>{["쉬움","보통","어려움"].map(d=><option key={d}>{d}</option>)}</select></label>
          <label className="field">기본 인분<input type="number" min="1" max="100" value={editor.portions||""} onChange={e=>updateField("portions",Number(e.target.value))}/></label>
          <label className="field">준비시간 (분)<input type="number" min="1" max="720" value={editor.prep||""} onChange={e=>updateField("prep",Number(e.target.value))}/></label>
        </div>
        {(["vegetables","equipment","allergens"] as const).map((field,i)=><label className="field" key={field}>{["주요 채소","조리기구","알레르기"][i]}<input placeholder="쉼표로 구분" value={editor[field].join(",")} onChange={e=>updateField(field,e.target.value?e.target.value.split(","):[])}/></label>)}
        <h3>식재료</h3>
        {editor.ingredients.map((item,i)=><div className="form-grid" key={i}>
          <label className="field">재료명<input value={item.name} onChange={e=>updateField("ingredients",editor.ingredients.map((current,j)=>j===i?{...current,name:e.target.value}:current))}/></label>
          <label className="field">수량<input type="number" min="0" step="any" value={item.amount||""} onChange={e=>updateField("ingredients",editor.ingredients.map((current,j)=>j===i?{...current,amount:Number(e.target.value)}:current))}/></label>
          <label className="field">단위<input value={item.unit} onChange={e=>updateField("ingredients",editor.ingredients.map((current,j)=>j===i?{...current,unit:e.target.value}:current))}/></label>
          <label className="check-field"><input type="checkbox" checked={item.seasoning} onChange={e=>updateField("ingredients",editor.ingredients.map((current,j)=>j===i?{...current,seasoning:e.target.checked}:current))}/> 양념</label>
          <button type="button" className="outline" onClick={()=>updateField("ingredients",editor.ingredients.filter((_,j)=>j!==i))}>{i+1}번째 재료 빼기</button>
        </div>)}
        <button type="button" className="outline" onClick={()=>updateField("ingredients",[...editor.ingredients,{name:"",amount:0,unit:"",seasoning:false}])}>재료 추가</button>
        <h3>조리 단계</h3>
        {editor.steps.map((step,i)=><div className="form-grid" key={i}>
          <label className="field">{i+1}번째 단계<input value={step.text} onChange={e=>updateField("steps",editor.steps.map((current,j)=>j===i?{...current,text:e.target.value}:current))}/></label>
          <label className="field">소요시간 (분)<input type="number" min="1" value={step.minutes||""} onChange={e=>updateField("steps",editor.steps.map((current,j)=>j===i?{...current,minutes:Number(e.target.value)}:current))}/></label>
          <label className="field">병렬 그룹 번호<input type="number" min="1" value={step.parallelGroup??""} onChange={e=>updateField("steps",editor.steps.map((current,j)=>j===i?{...current,parallelGroup:Number(e.target.value)||undefined}:current))}/></label>
          <button type="button" className="outline" onClick={()=>updateField("steps",editor.steps.filter((_,j)=>j!==i))}>{i+1}번째 단계 빼기</button>
        </div>)}
        <button type="button" className="outline" onClick={()=>updateField("steps",[...editor.steps,{text:"",minutes:0}])}>단계 추가</button>
        <details className="json-editor"><summary>전체 레시피 JSON 편집</summary><label className="field">전체 레시피 JSON<textarea rows={14} value={editingJson} onChange={e=>{setEditingJson(e.target.value);try{const parsed=recipeSchema.safeParse(JSON.parse(e.target.value));if(parsed.success)setEditor(parsed.data);}catch{}}}/></label></details>
        {error&&<pre role="alert">{error}</pre>}<button className="primary">저장</button></form>}
      {panel==="import"&&<><p>레시피 JSON 또는 제목과 재료·단계를 줄 단위로 붙여넣으세요.</p><p className="provenance">예시 형식 · 양파 100g / 1. 양파를 볶아요 (5분)</p><label className="field">가져올 내용<textarea rows={10} value={input} onChange={e=>setInput(e.target.value)}/></label><label className="field">JSON 파일 선택<input type="file" accept=".json,application/json" onChange={async e=>{const file=e.target.files?.[0];if(file)try{setInput(await file.text());}catch{setError("파일을 읽지 못했어요.");}}}/></label>{error&&<pre role="alert">{error}</pre>}
        <div className="library-actions"><button className="primary" onClick={importJSON}>JSON 가져오기</button><button className="outline" onClick={()=>{const parsed=fromText(input);if(!parsed.name){setError("제목과 레시피를 입력해 주세요.");return;}const recipe=draft();openEditor({...recipe,name:parsed.name,main:parsed.name,ingredients:parsed.ingredients,steps:parsed.steps,tips:parsed.unparsed.join("\n"),source:"text"});}}>텍스트 구조화</button></div></>}
      {panel==="profile"&&<><p>기본 4인분 · Asia/Seoul</p><CloudProfile user={user}/><button className="outline" onClick={()=>{setTab("레시피");setOnlyFavorites(true);setPanel(null);}}><Heart size={16}/> 즐겨찾기 보기</button></>}
    </Modal>}
  </>;
}
function CloudProfile({user}:{user:User|null}){
  const [email,setEmail]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function signIn(event:FormEvent){
    event.preventDefault();
    if(!supabase||busy)return;
    setBusy(true);
    try{
      const {error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:window.location.origin+"/"}});
      setMessage(error?"로그인 링크를 보내지 못했어요. 이메일과 연결 상태를 확인해 주세요.":"이메일로 보낸 로그인 링크를 이 브라우저에서 열어 주세요.");
    }catch{setMessage("연결에 실패했어요. 잠시 후 다시 시도해 주세요.");}
    finally{setBusy(false);}
  }
  const client=supabase;
  if(!client)return <p>체험 데이터는 이 브라우저에 저장돼요.</p>;
  if(user)return <><p>{user.email} · 가족 데이터는 계정에 저장돼요.</p><button className="outline" disabled={busy} onClick={async()=>{
    setBusy(true);
    try{const {error}=await client.auth.signOut({scope:"local"});if(error)setMessage("로그아웃을 완료하지 못했어요.");}
    catch{setMessage("로그아웃을 완료하지 못했어요.");}
    finally{setBusy(false);}
  }}>로그아웃</button>{message&&<p role="status">{message}</p>}</>;
  return <form onSubmit={signIn}>
    <p>로그인하면 가족 데이터를 다른 기기에서도 볼 수 있어요. 체험 데이터는 이 브라우저에 따로 보관돼요.</p>
    <label className="field">이메일<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
    <button className="primary" disabled={busy}>로그인 링크 받기</button>
    {message&&<p role="status">{message}</p>}
  </form>;
}
function Modal({title,close,children}:{title:string;close:()=>void;children:React.ReactNode}){
  return <dialog ref={node=>{if(node&&!node.open)node.showModal();}} onCancel={e=>{e.preventDefault();close();}} aria-labelledby="modal-title">
    <div className="dialog-title"><h2 id="modal-title">{title}</h2><button className="profile" aria-label="닫기" onClick={close}><X size={22}/></button></div>{children}
  </dialog>;
}
