import React,{useEffect,useState} from 'react';
import {contextualTerm,corrected,han,renderReading,type Preferences,type Token} from './Readings';
import type {Service} from './Panel';

export function useReadings(texts:string[], service?:Service) {
    const key=JSON.stringify(Array.from(new Set(texts.filter(t=>han.test(t)))));
    const [table,setTable]=useState<Map<string,Token[]>>(new Map());
    useEffect(()=>{
        let active=true;
        async function read(){
            if(!service)return;
            const lines:string[]=JSON.parse(key), next=new Map<string,Token[]>();
            for(let i=0;i<lines.length&&active;i+=64){
                const batch=lines.slice(i,i+64);
                const result=await service({op:'read',texts:batch});
                batch.forEach((text,j)=>{
                    const tokens:Token[]|undefined=result?.tokens?.[j];
                    if(tokens?.map(t=>t.text).join('')===text)next.set(text,tokens);
                });
            }
            if(active)setTable(next);
        }
        void read().catch(()=>{}); // Raw Japanese remains readable if the dictionary is unavailable.
        return ()=>{active=false;};
    },[key,service]);
    return table;
}
export function Annotated({text,prefs,service,context,correction}:{text:string;prefs:Preferences;service:Service;context?:string;correction?:string}){
    const table=useReadings(context?[context,text]:[text],service);
    let tokens=table.get(text);
    if(context){
        try{
            const sentence=corrected(context,correction||'',table.get(context)||[]);
            tokens=contextualTerm(sentence,text,tokens||[{text}]);
        }catch{/* An unfinished correction still allows the isolated reading. */}
    }
    return tokens?<span lang="ja" dangerouslySetInnerHTML={{__html:renderReading(tokens,prefs)}}/>:<span lang="ja">{text}</span>;
}

// The player is shared with the standalone app. Only the extension sidebar supplies this context.
export const SidebarReadings=React.createContext<((text:string)=>string|undefined)|undefined>(undefined);
