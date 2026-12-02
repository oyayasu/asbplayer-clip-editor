import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Box,Button,TextField} from '@mui/material';
import {contextualTerm,corrected,notation,renderReading,type Token,type Preferences} from './Readings';
import {blank,contract,exercise,type Identity,type Study} from './Contract';
import {focusTerms,parseStudy,prompt} from './Study';
import {japaneseModel,noteFields,preview,decks} from './Cards';
import {Fields} from './Fields';
import type {AudioClip} from '@project/common/audio-clip';
import type {MediaFragment} from '@project/common';
import {escapeHtml} from './Readings';
export type Service=(message:any)=>Promise<any>;
type MediaProps={audioClip?:AudioClip;image?:MediaFragment;fileBacked?:boolean;source?:string};
type Props=MediaProps & {sentence:string;initialTerm:string;prefs:Preferences;save:(p:Preferences)=>void;service:Service;
    relay?:(v:{provider:string;prompt:string})=>Promise<{ok:boolean;response?:string;error?:string}>;
    onFields:(fields:Record<string,string>|null)=>void};
function saved(k:string,d:string){try{return localStorage.getItem(k)||d;}catch{return d;}}
function persist(k:string,v:string){try{localStorage.setItem(k,v);}catch{/* private browsing */}}
export default function Panel(props:Props){
    const {sentence,initialTerm,prefs,save}=props;
    const [focus,setFocus]=useState(initialTerm);
    const terms=useMemo(()=>focusTerms(focus),[focus]);
    const definitionLanguage=prefs.definition??(saved('asb-json-definition-language','pt-BR')==='en-US'?'en-US':'pt-BR');
    const identity=useMemo(()=>({sentence,focusTerms:terms,definitionLanguage}),[sentence,terms,definitionLanguage]);
    const [mode,setMode]=useState(()=>saved('asb-json-relay-mode','manual'));
    const [provider,setProvider]=useState(()=>saved('asb-json-relay-provider','chatgpt'));
    const [notice,setNotice]=useState('');
    const invalidate=()=>setNotice('Capture settings changed. Review a new analysis before exporting.');
    const lastSentence=useRef(sentence);
    useEffect(()=>{
        if(lastSentence.current!==sentence){
            lastSentence.current=sentence;
            setNotice('Sentence changed. Review a new analysis before exporting.');
        }
    },[sentence]);
    return <Box sx={{display:'grid',gap:1.5,my:2}}>
        <label>Definition language <select value={definitionLanguage} onChange={e=>{invalidate();persist('asb-json-definition-language',e.target.value);save({...prefs,definition:e.target.value as Preferences['definition']});}}>
            <option value="pt-BR">Português (BR)</option><option value="en-US">English (US)</option></select></label>
        <TextField multiline size="small" label="Optional focus (one per line)" value={focus} onChange={e=>{invalidate();setFocus(e.target.value);}}/>
        <div><label>Furigana <select value={prefs.mode} onChange={e=>save({...prefs,mode:e.target.value as Preferences['mode']})}><option value="off">Off</option><option value="kanji">Kanji only</option><option value="full">Full word</option></select></label>{' '}
            <label>Size <input type="number" min={25} max={100} value={prefs.size} onChange={e=>save({...prefs,size:Number(e.target.value)})}/>%</label>{' '}
            <label>Color <input type="color" value={prefs.color||'#888888'} onChange={e=>save({...prefs,color:e.target.value})}/></label>
            <Button onClick={()=>save({...prefs,color:''})}>Use text color</Button></div>
        <div><label>AI mode <select value={mode} onChange={e=>{invalidate();setMode(e.target.value);persist('asb-json-relay-mode',e.target.value);}}>
            <option value="manual">Manual</option><option value="automatic">Automatic</option></select></label>{' '}
            {mode==='automatic'&&<label>Provider <select value={provider} onChange={e=>{invalidate();setProvider(e.target.value);persist('asb-json-relay-provider',e.target.value);}}>
            <option value="chatgpt">ChatGPT</option><option value="gemini">Gemini</option></select></label>}</div>
        {notice && <small role="status">{notice}</small>}
        <Analysis key={JSON.stringify([identity,mode,provider])} {...props} id={identity} mode={mode} provider={provider} applied={()=>setNotice('')}/>
    </Box>;
}
function Analysis({prefs,service,relay,onFields,id,mode,provider,applied,...media}:Props&{id:Identity;mode:string;provider:string;applied:()=>void}){
    const [draft,setDraft]=useState<Study>(()=>({...blank(contract),...id,chunks:[{text:id.sentence,role:'other',gloss:''}],
        focusNotes:id.focusTerms.map(term=>({term,sourceForm:'',explanation:'',reading:''}))}));
    const [local,setLocal]=useState<Token[][]>([]);
    const [production,include]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
    const [raw,setRaw]=useState(''),[showPrompt,show]=useState(false),[dirty,setDirty]=useState(false),[editingRaw,setEditingRaw]=useState(false);
    const [face,setFace]=useState(0),[back,setBack]=useState(false);
    const active=useRef(true);
    const revision=useRef(0);
    useLayoutEffect(()=>{active.current=true;return()=>{active.current=false;onFields(null);};},[onFields]);
    useEffect(()=>{let live=true;
        service({op:'read',texts:[id.sentence,...id.focusTerms]}).then(r=>{
            if(!live)return;if(!r.tokens)throw Error(r.error||'Offline readings unavailable.');
            const [line,...isolated]=r.tokens as Token[][];
            setLocal([line,...id.focusTerms.map((t,i)=>contextualTerm(line,t,isolated[i]))]);
        }).catch(e=>{if(live)setError(String(e.message||e));});return()=>{live=false;};
    },[id,service]);
    function edit<K extends keyof Study>(key:K,value:Study[K]){++revision.current;setDraft(d=>({...d,[key]:value}));setDirty(true);setError('');}
    const result=useMemo(()=>{
        try{
            if(production&&!draft.production)throw Error('production: enter an exercise or turn off production.');
            const clean=parseStudy(JSON.stringify({...draft,production:production?draft.production:null}),id);
            if(!clean.reading&&!local.length)throw Error('reading: waiting for offline readings or a manual correction.');
            return {fields:noteFields(clean,prefs,production,local[0],local.slice(1)),error:''};
        }catch(e){return {fields:null,error:(e as Error).message};}
    },[id,draft,prefs,production,local]);
    useLayoutEffect(()=>{onFields(editingRaw?null:result.fields);},[onFields,result,editingRaw]);
    function apply(input:string,comprehensionOnly=false){
        const value=comprehensionOnly?JSON.stringify({...JSON.parse(input.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')),production:null}):input;
        const s=parseStudy(value,id);
        ++revision.current;
        setDraft(s);include(!!s.production);setEditingRaw(false);setRaw('');setDirty(true);setError('');applied();
    }
    const modelPrompt=useMemo(()=>prompt(id),[id]);
    async function fill(){
        if(busy)return;const requestedRevision=revision.current;setBusy(true);setError('');
        try{if(!relay)throw Error('Automatic mode requires the extension editor.');
            const r=await relay({provider,prompt:modelPrompt});if(!active.current)return;
            if(revision.current!==requestedRevision)throw Error('The draft changed while waiting. Your edits were kept.');
            if(!r.ok)throw Error(r.error||'Relay failed');setRaw(r.response||'');setEditingRaw(true);apply(r.response||'');
        }catch(e){if(active.current)setError((e as Error).message);}finally{if(active.current)setBusy(false);}
    }
    let ruby='';try{ruby=renderReading(corrected(id.sentence,draft.reading,local[0]||[]),prefs);}catch{/* Field path is shown by validation. */}
    const fields=result.fields; const idx=production?face:0;
    const template=japaneseModel.cardTemplates[idx][back?'Back':'Front'];
    return <Box sx={{display:'grid',gap:1.3,'& fieldset':{minWidth:0,mb:1},'& .jp-label':{display:'grid',my:1},'& textarea':{maxWidth:'100%'}}}>
        <div lang="ja" style={{fontSize:'1.4em',whiteSpace:'pre-wrap'}} dangerouslySetInnerHTML={{__html:ruby}}/>
        <TextField size="small" label="Sentence furigana" value={draft.reading||notation(local[0]||[])} onChange={e=>edit('reading',e.target.value)}/>
        {draft.focusNotes.map((f,i)=><div key={f.term}><span lang="ja" dangerouslySetInnerHTML={{__html:renderReading(local[i+1]||[{text:f.term}],prefs)}}/></div>)}
        {mode==='automatic'?<Button disabled={busy||!id.sentence.trim()} onClick={fill}>{busy?'Waiting…':'Fill'}</Button>:
            <Button disabled={!id.sentence.trim()} onClick={async()=>{try{await navigator.clipboard.writeText(modelPrompt);}catch{show(true);}}}>Copy prompt</Button>}
        {showPrompt&&<TextField multiline value={modelPrompt} label="Copy this prompt"/>}
        <details><summary>Import or edit Japanese JSON</summary>
            <TextField fullWidth multiline maxRows={9} label="Japanese JSON" value={editingRaw?raw:dirty?JSON.stringify(draft,null,2):raw}
                onChange={e=>{++revision.current;setRaw(e.target.value);setEditingRaw(true);setError('');}}/>
            <Button onClick={()=>{try{apply(editingRaw?raw:JSON.stringify(draft));}catch(e){setError((e as Error).message);}}}>Apply JSON</Button>
            {error&&editingRaw&&<Button onClick={()=>{try{apply(raw,true);}catch(e){setError((e as Error).message);}}}>Import comprehension only</Button>}
            {editingRaw&&<Button onClick={()=>{setEditingRaw(false);setError('');setRaw('');}}>Discard JSON edits</Button>}
        </details>
        <TextField size="small" label="Natural translation" value={draft.translation} onChange={e=>edit('translation',e.target.value)}/>
        <details><summary>Edit comprehension</summary>
            {(['register','whenToUse','chunks','focusNotes','patterns','examples','details'] as const).map(k=>
                <Fields key={k} name={k} shape={contract.fields[k]} value={draft[k]} change={v=>edit(k,v)}/>)}</details>
        <label><input type="checkbox" checked={production} onChange={e=>{++revision.current;include(e.target.checked);if(e.target.checked&&!draft.production)edit('production',blank(exercise));}}/> Include production card</label>
        {draft.productionReason&&<small>{draft.productionReason}</small>}
        {production&&<details><summary>Edit production exercise</summary><Fields name="Production" shape={exercise} value={draft.production} change={v=>edit('production',v)}/></details>}
        {(error||editingRaw||dirty&&result.error)&&<small role="alert">{error||(editingRaw?'Apply or discard the JSON edits before exporting.':result.error)}</small>}
        <small>Export → {decks[1]}{production?' + '+decks[2]:''}. Use Export to verify both destinations.</small>
        {fields&&!editingRaw&&<section><label>Card preview <select value={idx} onChange={e=>setFace(Number(e.target.value))}>
            <option value={0}>Comprehension</option>{production&&<option value={1}>Production</option>}</select></label>{' '}
            <Button onClick={()=>setBack(!back)}>{back?'Show front':'Show back'}</Button>
            <CardPreview {...media} fields={fields} template={template}/></section>}
    </Box>;
}

function CardPreview({fields,template,image,audioClip,fileBacked,source}:MediaProps & {fields:Record<string,string>;template:string}){
    const [loadFileMedia,setLoadFileMedia]=useState(false);
    const [media,setMedia]=useState({Audio:'',Image:''});
    const [error,setError]=useState('');
    useEffect(()=>{
        let current=true;
        setMedia({Audio:'',Image:''});
        setError('');
        if(fileBacked && !loadFileMedia)return;
        async function load(){
            const [audio,picture]=await Promise.all([audioClip?.base64(),image?.dataUrl()]);
            if(!current)return;
            const mime=audioClip?.extension==='mp3'?'audio/mpeg':'audio/webm';
            setMedia({
                Audio:audio?'<audio controls preload="none" src="data:'+mime+';base64,'+escapeHtml(audio)+'"></audio>':'',
                Image:picture?(image?.extension==='webm'?'<video controls preload="metadata" src="'+escapeHtml(picture)+'"></video>':
                    '<img alt="" src="'+escapeHtml(picture)+'">'):''
            });
        }
        void load().catch(e=>{if(current)setError('Media preview: '+String(e.message||e));});
        return ()=>{current=false;};
    },[audioClip,image,fileBacked,loadFileMedia]);
    return <>
        {fileBacked && (image||audioClip) && !loadFileMedia &&
            <Button onClick={()=>setLoadFileMedia(true)}>Load selected scene media in preview</Button>}
        {error && <small role="alert">{error}</small>}
        <iframe title="Japanese card preview" sandbox="allow-same-origin" style={{width:'100%',height:'17rem',border:0}}
            srcDoc={`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src data:; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width"><style>`+japaneseModel.css+
            'audio{max-width:100%}@media(prefers-color-scheme:dark){.card{background:#222;color:#eee;--q:#d1aff3;--e:#93cdf4;--p:#edc272;--a:#9ed7a3;--end:#f3a9c8}}</style><body class="card">'+
            preview(template,{...fields,...media,Source:escapeHtml(source||'')})}/>
    </>;
}
