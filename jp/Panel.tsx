import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Box,Button,TextField} from '@mui/material';
import {contextualTerm,corrected,notation,renderReading,type Token,type Preferences} from './Readings';
import {emptyStudy,noteFields,parseStudy,prompt,type Study} from './Study';
export type Service=(message:any)=>Promise<any>;
type Props={sentence:string; initialTerm:string; prefs:Preferences; save:(p:Preferences)=>void; service:Service;
    relay?:(v:{provider:string;prompt:string})=>Promise<{ok:boolean;response?:string;error?:string}>;
    onFields:(fields:Record<string,string>|null)=>void};
const saved=(k:string,d:string)=>{try{return localStorage.getItem(k)||d;}catch{return d;}};
function preference(k:string,v:string){try{localStorage.setItem(k,v);}catch{/* private browsing */}}
const choices=(items:string[])=>items.map(t=><option key={t}>{t}</option>);
export default function Panel({sentence,initialTerm,prefs,save,service,relay,onFields}:Props) {
    const [termsText,setTerms]=useState(initialTerm), [focus,setFocus]=useState<Study['focus']>('vocabulary');
    const language=prefs.definition || saved('asb-json-definition-language','pt-BR');
    const [provider,setProvider]=useState(()=>saved('asb-json-relay-provider','chatgpt'));
    const [mode,setMode]=useState(()=>saved('asb-json-relay-mode','manual'));
    const [production,setProduction]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
    const [input,setInput]=useState(''),[showPrompt,setShowPrompt]=useState(false);
    const [draft,setDraft]=useState<Study>(()=>emptyStudy(sentence));
    const [local,setLocal]=useState<{key:string;values:Token[][]}>({key:'',values:[]});
    const terms=useMemo(()=>Array.from(new Set(termsText.split('\n').map(t=>t.trim()).filter(Boolean))),[termsText]);
    const key=JSON.stringify([sentence,...terms]);
    const requestKey=JSON.stringify([key,focus,language,provider,mode]);
    const active=useRef('');active.current=requestKey;
    useEffect(()=>()=>{active.current='';},[]);
    useEffect(()=>{
        let current=true;
        const timer=setTimeout(()=>{service({op:'read',texts:[sentence,...terms]}).then(r=>{
            if(!current)return;
            if(!r.tokens)throw Error(r.error||'Offline readings unavailable.');
            const [line,...isolated]=r.tokens as Token[][];
            setLocal({key,values:[line,...terms.map((term,i)=>contextualTerm(line,term,isolated[i]))]});
        }).catch(e=>{if(current)setError(String(e.message||e));});},150);
        return ()=>{current=false;clearTimeout(timer);};
    },[service,key]);
    const modelPrompt=prompt(sentence,terms,focus,language);
    const tokens=key===local.key?local.values:[];
    const entries=terms.map((term,i)=>draft.entries.find(e=>e.term===term)??{term,furigana:'',meaning:'',classification:''});
    const updateEntry=(i:number,field:'meaning'|'furigana'|'classification',value:string)=>setDraft(d=>({...d,entries:entries.map((e,j)=>i===j?{...e,[field]:value}:e)}));
    const study={...draft,focus,sentence,entries};
    function preview(raw:string,annotated:string,localTokens:Token[]|undefined) {
        try {return {html:renderReading(corrected(raw,annotated,localTokens||[{text:raw}]),prefs),error:''};}
        catch(e){return {html:'',error:(e as Error).message};}
    }
    const sentencePreview=preview(sentence,draft.furigana,tokens[0]);
    const termViews=entries.map((e,i)=>preview(e.term,e.furigana,tokens[i+1]));
    const readingError=sentencePreview.error || termViews.find(v=>v.error)?.error;
    const fields=useMemo(()=>{
        if(readingError||!sentence.trim()||!entries.length||!study.translation.trim()||entries.some(e=>!e.meaning.trim()))return null;
        if(!tokens.length && (!study.furigana || entries.some(e=>!e.furigana)))return null;
        return noteFields(study,prefs,production,corrected(sentence,draft.furigana,tokens[0]||[{text:sentence}]),
            entries.map((e,i)=>corrected(e.term,e.furigana,tokens[i+1]||[{text:e.term}])));
    },[draft,terms,focus,sentence,prefs,production,local]);
    useEffect(()=>{onFields(fields);return ()=>onFields(null);},[fields,onFields]);
    function apply(raw:string) {const parsed=parseStudy(raw,sentence,terms,focus);setDraft(parsed);setInput(JSON.stringify(parsed,null,2));setError('');}
    async function fill() {
        const signature=requestKey;setBusy(true);setError('');
        try{if(!relay)throw Error('Automatic mode requires the extension editor.');
            const r=await relay({provider,prompt:modelPrompt});if(active.current!==signature)return;
            if(!r.ok)throw Error(r.error||'Relay failed.');apply(r.response||'');
        }catch(e){if(active.current===signature)setError((e as Error).message);}finally{if(active.current)setBusy(false);}
    }
    const field=(label:string,value:string,change:(v:string)=>void,lines=false)=><TextField size="small" fullWidth multiline={lines} label={label} value={value} onChange={e=>change(e.target.value)}/>;
    const ruby=(html:string)=><div lang="ja" style={{fontSize:'1.35em',whiteSpace:'pre-wrap'}} dangerouslySetInnerHTML={{__html:html}}/>;
    return <Box sx={{display:'grid',gap:1.5,my:2}}>
        <div><label>Study focus <select value={focus} onChange={e=>setFocus(e.target.value as Study['focus'])}>{choices(['vocabulary','grammar'])}</select></label>{' '}
        <label>Definition language <select value={language} onChange={e=>{save({...prefs,definition:e.target.value as Preferences['definition']});preference('asb-json-definition-language',e.target.value);}}>
        <option value="pt-BR">Português (BR)</option><option value="en-US">English (US)</option></select></label></div>
        <div><label>Furigana <select value={prefs.mode} onChange={e=>save({...prefs,mode:e.target.value as Preferences['mode']})}><option value="off">Off</option><option value="kanji">Kanji only</option><option value="full">Full word</option></select></label>{' '}
        <label>Reading size <input type="number" min="25" max="100" value={prefs.size} onChange={e=>save({...prefs,size:Number(e.target.value)})}/>%</label>{' '}
        <label>Reading color <input type="color" value={prefs.color||'#888888'} onChange={e=>save({...prefs,color:e.target.value})}/></label>{' '}
        <Button size="small" onClick={()=>save({...prefs,color:''})}>Use text color</Button></div>
        {ruby(sentencePreview.html)}
        {field('Sentence furigana',draft.furigana||notation(tokens[0]||[]),v=>setDraft({...draft,furigana:v}))}
        {field('Natural translation',draft.translation,v=>setDraft({...draft,translation:v}))}
        {field('Words or structures (one per line)',termsText,setTerms,true)}
        {entries.map((e,i)=><Box key={e.term} sx={{display:'grid',gap:1}}>{ruby(termViews[i].html)}
        {field('Furigana',e.furigana||notation(tokens[i+1]||[]),v=>updateEntry(i,'furigana',v))}
        {field('Grammatical classification',e.classification,v=>updateEntry(i,'classification',v))}
        {field('Contextual meaning',e.meaning,v=>updateEntry(i,'meaning',v))}</Box>)}
        <div><label>AI mode <select value={mode} onChange={e=>{setMode(e.target.value);preference('asb-json-relay-mode',e.target.value);}}>{choices(['manual','automatic'])}</select></label>{' '}
        {mode==='automatic'?<><label>Provider <select value={provider} onChange={e=>{setProvider(e.target.value);preference('asb-json-relay-provider',e.target.value);}}><option value="chatgpt">ChatGPT</option><option value="gemini">Gemini</option></select></label>
        <Button disabled={busy||!terms.length} onClick={fill}>{busy?'Waiting…':'Fill'}</Button></>:<Button disabled={!terms.length} onClick={async()=>{try{await navigator.clipboard.writeText(modelPrompt);}catch{setShowPrompt(true);}}}>Copy prompt</Button>}</div>
        {showPrompt&&field('Copy this prompt',modelPrompt,()=>{},true)}
        <details open={mode==='manual'||undefined}><summary>Import or edit Japanese JSON</summary>
        {field('Japanese JSON',input,setInput,true)}<Button onClick={()=>{try{apply(input);}catch(e){setError((e as Error).message);}}}>Apply JSON</Button></details>
        {!fields && <small>Enter a translation and a contextual meaning for each selected term before exporting.</small>}
        <label><input type="checkbox" checked={production} onChange={e=>setProduction(e.target.checked)}/> Include production card</label>
        {(error||readingError)&&<div role="alert">{error||readingError}</div>}
    </Box>;
}
