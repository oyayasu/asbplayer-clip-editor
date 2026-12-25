import React,{useEffect,useState} from 'react';
import {contextualTerm,corrected,displayTokens,han,type Preferences,type Token} from './Readings';
import type {Service} from './Panel';

const emptyReadings=new Map<string,Token[]>();

export function useReadingBatch(texts:string[], service?:Service) {
    const key=JSON.stringify(Array.from(new Set(texts.filter(t=>han.test(t)))));
    const [result,setResult]=useState({key:'[]',table:emptyReadings,unavailable:false});
    useEffect(()=>{
        let active=true;
        async function read(){
            if(!service||key==='[]')return;
            const lines:string[]=JSON.parse(key), next=new Map<string,Token[]>();
            for(let i=0;i<lines.length&&active;i+=64){
                const batch=lines.slice(i,i+64);
                const result=await service({op:'read',texts:batch});
                if(!Array.isArray(result?.tokens))throw Error('Offline readings unavailable.');
                batch.forEach((text,j)=>{
                    const tokens:Token[]|undefined=result?.tokens?.[j];
                    if(tokens?.map(t=>t.text).join('')===text)next.set(text,tokens);
                });
            }
            if(active)setResult({key,table:next,unavailable:false});
        }
        void read().catch(()=>{if(active)setResult({key,table:emptyReadings,unavailable:true});});
        return ()=>{active=false;};
    },[key,service]);
    const pending=!!service && key!=='[]' && key!==result.key;
    return {table:result.key===key?result.table:emptyReadings,pending,unavailable:result.key===key&&result.unavailable};
}
export function useReadings(texts:string[],service?:Service) {
    return useReadingBatch(texts,service).table;
}
// The editor lives inside a video site's about:blank frame. A host can require
// Trusted Types there. Build real nodes and keep every subtitle fragment text.
export function Reading({tokens,prefs}:{tokens:Token[];prefs:Preferences}) {
    const style = {fontSize:prefs.size+'%',color:prefs.color || undefined};
    return <>{displayTokens(tokens,prefs).map(({text,reading},i)=>
        reading ? <ruby key={i}>{text}<rt style={style}>{reading}</rt></ruby> : text
    )}</>;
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
    return <span lang="ja">{tokens ? <Reading tokens={tokens} prefs={prefs}/> : text}</span>;
}

// The player is shared with the standalone app. Only the extension sidebar supplies this context.
export const SidebarReadings=React.createContext<((text:string)=>string|undefined)|undefined>(undefined);
