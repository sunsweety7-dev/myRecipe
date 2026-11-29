"use client";

import {useEffect,useRef,useState} from "react";
import type {User} from "@supabase/supabase-js";
import {dataSchema,readCloud,supabase,type MealData} from "./cloud";

export function useCloudUser(){
  const [user,setUser]=useState<User|null>(null);
  useEffect(()=>{
    if(!supabase)return;
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>setUser(session?.user??null));
    return ()=>subscription.unsubscribe();
  },[]);
  return user;
}

export function useCloudState(user:User|null){
  const [record,setRecord]=useState<Awaited<ReturnType<typeof readCloud>>|null>(null);
  const [household,setHousehold]=useState<string|null>(null);
  const [error,setError]=useState("");
  const [generation,setGeneration]=useState(0);
  const writing=useRef(false);
  const userId=user?.id;

  useEffect(()=>{
    if(!userId||!supabase)return;
    let cancelled=false;
    const client=supabase;
    async function load(){
      try{
        const {data,error}=await client.rpc("ensure_recipe_household");
        if(error||typeof data!=="string")throw error??new Error("Missing household");
        const snapshot=await readCloud(data);
        if(cancelled)return;
        setHousehold(data);
        setRecord(snapshot);
        setError("");
      }catch{
        if(!cancelled)setError("가족 데이터를 불러오지 못했어요.");
      }
    }
    void load();
    return ()=>{cancelled=true;};
  },[userId,generation]);

  function retry(){
    setRecord(null);
    setError("");
    setGeneration(n=>n+1);
  }
  async function save(next:MealData){
    if(!household||!record||writing.current||!supabase)return "불러오기 또는 저장이 진행 중이에요. 잠시 후 다시 시도해 주세요.";
    const payload=dataSchema.safeParse(next);
    if(!payload.success)return "저장할 데이터의 형식을 확인해 주세요.";
    writing.current=true;
    try{
      const {data,error}=await supabase.rpc("write_recipe_state",{target:household,expected_revision:record.revision,payload:payload.data});
      if(error?.code==="40001"){
        retry();
        return "다른 기기에서 변경한 내용을 불러오는 중이에요. 최신 내용을 확인한 뒤 다시 시도해 주세요.";
      }
      if(error||typeof data!=="number"){
        retry();
        return "저장 여부를 확인할 수 없어 최신 내용을 다시 불러와요.";
      }
      setRecord({revision:data,data:payload.data});
      return "";
    }catch{
      retry();
      return "연결을 확인해 주세요. 가족 데이터를 다시 불러와요.";
    }finally{writing.current=false;}
  }
  return {record,error,retry,save};
}
