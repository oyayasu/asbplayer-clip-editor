import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {Box,Button,Checkbox,FormControlLabel,IconButton,Stack,TextField,Typography} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import {contextualTerm,corrected,notation,parseNotation,type Token,type Preferences} from './Readings';
import {blank,contract,exercise,type Identity,type Study} from './Contract';
import {importStudy,focusTerms,parseStudy,prompt} from './Study';
import {japaneseModel,noteFields,preview,decks} from './Cards';
import {v4 as uuid} from 'uuid';
import RelayDiagnostics, {type RelayReply} from '../RelayDiagnostics';
import {createPortal} from 'react-dom';
import {Annotated,Reading,useReadingBatch} from './Offline';
import {Choice} from './Controls';
import {Fields,FieldReading} from './Fields';
import type {AudioClip} from '@project/common/audio-clip';
import type {MediaFragment} from '@project/common';
import {escapeHtml} from './Readings';
export type Service=(message:any)=>Promise<any>;
type MediaProps={audioClip?:AudioClip;image?:MediaFragment;fileBacked?:boolean;source?:string};
type Props=MediaProps & {cue?:{track:number;originalStart:number;originalEnd:number};captureKey?:string; sentenceHost?:HTMLElement|null; sentence:string;initialTerm:string;prefs:Preferences;save:(p:Preferences)=>void;service:Service;
    relay?:(v:{provider:string;prompt:string;requestId?:string},onProgress?:(diagnostics:string)=>void)=>Promise<RelayReply>;
    onFields:(fields:Record<string,string>|null)=>void};
function saved(k:string,d:string){try{return localStorage.getItem(k)||d;}catch{return d;}}
function persist(k:string,v:string){try{localStorage.setItem(k,v);}catch{/* private browsing */}}
export default function Panel(props:Props){
    const {sentence,initialTerm,prefs,save}=props;
    // Store a correction only for the same scene and verbatim sentence.
    const readingKey=JSON.stringify([props.captureKey,sentence]);
    const [edited,setEdited]=useState<{key:string;value:string}>();
    const [stored,setStored]=useState<{key:string;value:string}>();
    useEffect(()=>{
        let live=true;
        if(props.captureKey)void props.service({op:'get-correction',capture:props.captureKey,sentence}).then(result=>{
            if(live)setStored({key:readingKey,value:result?.reading||''});
        }).catch(()=>{});
        return ()=>{live=false;};
    },[props.captureKey,props.service,sentence,readingKey]);
    const manual=edited?.key===readingKey?edited.value:stored?.key===readingKey?stored.value:'';
    function correctReading(value:string){
        setEdited({key:readingKey,value});
        try{
            parseNotation(sentence,value);
            if(props.captureKey)void props.service({op:'set-correction',capture:props.captureKey,sentence,reading:value}).then(result=>{
                if(result?.error)throw Error(result.error);
            }).catch(()=>setNotice('Could not save this reading for the next capture.'));
        }catch{/* Keep incomplete edits visible without overwriting the saved correction. */}
    }
    const [focus,setFocus]=useState([initialTerm]);
    const [reference,setReference]=useState<{key:string;blocks:[string,string][]}>();
    const cue=props.cue;
    useEffect(()=>{
        if(!cue)return;
        let live=true;
        void props.service({op:'structural-cue',sentence,track:cue.track,start:cue.originalStart,end:cue.originalEnd})
            .then(result=>{if(live && result?.blocks)setReference({key:readingKey,blocks:result.blocks});})
            .catch(()=>{});
        return ()=>{live=false;};
    },[cue,props.service,readingKey,sentence]);
    const [activeFocus,setActiveFocus]=useState(-1);
    const terms=useMemo(()=>focusTerms(focus.join('\n')),[focus]);
    const definitionLanguage=prefs.definition??(saved('asb-json-definition-language','pt-BR')==='en-US'?'en-US':'pt-BR');
    const identity=useMemo(()=>({sentence,focusTerms:terms,definitionLanguage}),[sentence,terms,definitionLanguage]);
    const [mode,setMode]=useState(()=>saved('asb-json-relay-mode','manual'));
    const [provider,setProvider]=useState(()=>saved('asb-json-relay-provider','chatgpt'));
    const [notice,setNotice]=useState('');
    const invalidate=()=>setNotice('Focus or definition language changed. Fill or import a matching analysis.');
    const lastSentence=useRef(sentence);
    useEffect(()=>{
        if(lastSentence.current!==sentence){
            lastSentence.current=sentence;
            setNotice('Sentence changed. Review a new analysis before exporting.');
        }
    },[sentence]);
    return <Box sx={theme=>({display:'grid',gap:1,my:1,'& .MuiButton-outlinedPrimary,& .MuiButton-textPrimary':{color:theme.palette.mode==='dark'?'#f48fb1':'#9c2857'},'& .MuiButton-containedPrimary':{backgroundColor:theme.palette.mode==='dark'?'#f48fb1':'#9c2857',color:theme.palette.mode==='dark'?'#222':'#fff'}})}>
        <Stack spacing={1}>
            {reference?.key===readingKey && <Box>
                <Typography variant="caption" color="text.secondary">Structural translation · PT-BR · Select a block to add focus</Typography>
                <Stack direction="row" useFlexGap gap={0.65} flexWrap="wrap">
                    {reference.blocks.map(([ja,pt],i)=><Button key={i} type="button" variant="outlined" size="small"
                        sx={{textTransform:'none',display:'grid',maxWidth:'100%',overflowWrap:'anywhere'}}
                        disabled={terms.includes(ja.trim())}
                        onClick={()=>{invalidate();setFocus([...focus.filter(v=>v.trim()),ja.trim()]);}}>
                        <Annotated text={ja} context={sentence} correction={manual} prefs={prefs} service={props.service}/>
                        <Typography component="span" variant="caption" color="text.secondary">{pt}</Typography>
                    </Button>)}
                </Stack>
            </Box>}
            {focus.map((v,i)=><Stack key={i} direction="row" alignItems="center">
                <Box sx={{flex:1,minWidth:0}}>
                {v && activeFocus!==i ? <Button type="button" aria-label={'Edit focus '+(i+1)} sx={{textTransform:'none',justifyContent:'start',minHeight:40,width:'100%'}} onClick={()=>setActiveFocus(i)}><Annotated context={sentence} correction={manual} text={v} prefs={prefs} service={props.service}/></Button> :
                <TextField onFocus={()=>setActiveFocus(i)} onBlur={()=>setActiveFocus(-1)} autoFocus={activeFocus===i} label={i===0?'Focus (optional)':'Additional focus '+(i+1)} size="small" fullWidth value={v}
                    onChange={e=>{invalidate();setFocus(focus.map((old,j)=>i===j?e.target.value:old));}}/>}
                {i===0 && <Typography variant="caption" color="text.secondary" sx={{mx:1.5}}>Leave empty to study the entire sentence.</Typography>}
                </Box>
                {focus.length>1 && <IconButton color="primary" aria-label={'Remove focus '+(i+1)} onClick={()=>setFocus(focus.filter((_,j)=>j!==i))}>−</IconButton>}
                {i===focus.length-1 && <IconButton color="primary" aria-label="Add focus" onClick={()=>setFocus([...focus,''])}>+</IconButton>}
            </Stack>)}
        </Stack>
        <Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
            {['manual','automatic'].map(m=><Button key={m} variant={m===mode?'contained':'outlined'} aria-pressed={m===mode}
                onClick={()=>{setMode(m);persist('asb-json-relay-mode',m);}}>{m==='manual'?'Manual':'Automatic'}</Button>)}
            <Choice label="Definition language" value={definitionLanguage} options={[[ 'pt-BR','Português (BR)'],['en-US','English (US)']]}
                onChange={v=>{invalidate();persist('asb-json-definition-language',v);save({...prefs,definition:v as Preferences['definition']});}}/>
        </Stack>
        {notice && <small role="status">{notice}</small>}
        <Analysis key={JSON.stringify(identity)} {...props} manual={manual} correctReading={correctReading} id={identity}
            mode={mode} provider={provider} changeProvider={v=>{setProvider(v);persist('asb-json-relay-provider',v);}} applied={()=>setNotice('')}/>
    </Box>;
}
function Analysis({prefs,service,relay,onFields,id,mode,provider,changeProvider,applied,manual,correctReading,...media}:Props&{id:Identity;mode:string;provider:string;changeProvider:(v:string)=>void;applied:()=>void;manual:string;correctReading:(v:string)=>void}){
    const [draft,setDraft]=useState<Study>(()=>({...blank(contract),...id,chunks:[{text:id.sentence,role:'other',gloss:''}],
        focusNotes:id.focusTerms.map(term=>({term,sourceForm:'',explanation:'',reading:''}))}));
    const [local,setLocal]=useState<Token[][]>([]);
    const [production,include]=useState(false),[phase,setPhase]=useState(''),[error,setError]=useState('');
    const [diagnostic,setDiagnostic]=useState('');
    const [raw,setRaw]=useState(''),[showPrompt,show]=useState(false),[dirty,setDirty]=useState(false),[editingRaw,setEditingRaw]=useState(false);
    const [editComprehension,setEditComprehension]=useState(false),[editProduction,setEditProduction]=useState(false);
    const [copied,setCopied]=useState(false);
    const [face,setFace]=useState(0),[back,setBack]=useState(false);
    const rawEditor=useRef<HTMLDetailsElement>(null);
    const active=useRef(true);
    const revision=useRef(0);
    useLayoutEffect(()=>{active.current=true;return()=>{active.current=false;onFields(null);};},[onFields]);
    useLayoutEffect(()=>{++revision.current;setDiagnostic('');},[provider,mode]);
    useEffect(()=>{let live=true;
        service({op:'read',texts:[id.sentence,...id.focusTerms]}).then(r=>{
            if(!live)return;if(!r.tokens)throw Error(r.error||'Offline readings unavailable.');
            const [line,...isolated]=r.tokens as Token[][];
            setLocal([line,...id.focusTerms.map((t,i)=>contextualTerm(line,t,isolated[i]))]);
        }).catch(e=>{if(live)setError(String(e.message||e));});return()=>{live=false;};
    },[id,service]);
    function edit<K extends keyof Study>(key:K,value:Study[K]){++revision.current;setDraft(d=>({...d,[key]:value}));setDirty(true);setError('');}
    const japaneseStrings:string[]=[];
    function collect(value:unknown){
        if(typeof value==='string')japaneseStrings.push(value);
        else if(value && typeof value==='object')Object.values(value).forEach(collect);
    }
    collect(draft);
    const {table:readings,pending:readingPending,unavailable}=useReadingBatch(prefs.mode==='off'?[]:japaneseStrings,service);
    const formatField=React.useCallback((text:string,reading='')=>{
        try{return <Reading tokens={corrected(text,reading,readings.get(text)||[])} prefs={prefs}/>;}
        catch{return text;}
    },[readings,prefs]);
    const result=useMemo(()=>{
        try{
            if(production&&!draft.production)throw Error('production: enter an exercise or turn off production.');
            const clean=parseStudy(JSON.stringify({...draft,reading:manual||draft.reading,production:production?draft.production:null}),id);
            if(!clean.reading&&!local.length)throw Error('reading: waiting for offline readings or a manual correction.');
            if(readingPending)throw Error('Preparing offline furigana…');
            return {fields:noteFields(clean,prefs,production,local[0],local.slice(1),readings),error:''};
        }catch(e){return {fields:null,error:(e as Error).message};}
    },[id,draft,prefs,production,local,readings,manual,readingPending]);
    useLayoutEffect(()=>{onFields(editingRaw?null:result.fields);},[onFields,result,editingRaw]);
    async function apply(input:string,comprehensionOnly=false){
        const current=revision.current;
        let s:Study;
        try{s=await importStudy(input,id,comprehensionOnly,texts=>service({op:'read',texts}));}
        catch(e){if(active.current&&current===revision.current)setError((e as Error).message);return;}
        if(!active.current||current!==revision.current)return;
        ++revision.current;
        setDraft(s);include(!!s.production);setEditingRaw(false);setRaw(input);setDirty(true);setError('');applied();return true;
    }
    const modelPrompt=useMemo(()=>prompt(id),[id]);
    async function fill(){
        if(phase)return;
        const requestedRevision=revision.current, requestId=uuid();
        let waiting=true;
        const ticket='provider='+provider+' request='+requestId.slice(0,8);
        setDiagnostic(ticket+' stage=editor-bridge');
        setPhase('Sending prompt…');setError('');
        const poll=window.setInterval(async()=>{
            try{
                const status=await service({op:'relay-status',requestId});
                if(status?.sent&&waiting&&active.current&&revision.current===requestedRevision)setPhase('Generating response…');
            }catch{/* The response channel is authoritative. */}
        },1000);
        try{if(!relay)throw Error('Automatic mode requires the extension editor.');
            const input={provider,prompt:modelPrompt,requestId};
            const r=provider==='gemini'?await relay(input,text=>{
                if(waiting && active.current && revision.current===requestedRevision)setDiagnostic(text);
            }):await relay(input);
            waiting=false;if(!active.current)return;
            if(revision.current!==requestedRevision)return;
            setDiagnostic((r.diagnostics||ticket)+(r.ok?' editor=validating':' editor=relay-failed'));
            if(!r.ok)throw Error(r.error||'Relay failed');
            setPhase('Validating response…');setRaw(r.response||'');setEditingRaw(true);
            const imported=await apply(r.response||'');
            if(provider==='gemini' && imported && active.current && revision.current===requestedRevision+1)
                setDiagnostic((r.diagnostics||ticket)+' editor=filled');
        }catch(e){if(active.current&&requestedRevision===revision.current)setError((e as Error).message);}finally{waiting=false;window.clearInterval(poll);if(active.current)setPhase('');}
    }
    function editor(k:'register'|'whenToUse'|'chunks'|'focusNotes'|'patterns'|'examples'|'details'){
        return <Fields key={k} name={k} shape={contract.fields[k]} value={draft[k]} change={v=>edit(k,v)}/>;
    }
    let sentenceTokens:Token[]=[{text:id.sentence}];
    try{sentenceTokens=corrected(id.sentence,manual||draft.reading,local[0]||[]);}catch{/* Keep the original visible during a partial edit. */}
    const fields=result.fields; const idx=production?face:0;
    const template=japaneseModel.cardTemplates[idx][back?'Back':'Front'];
    const sentenceReading=<>
        <Box lang="ja" sx={{fontSize:'1.4em',whiteSpace:'pre-wrap',overflowWrap:'anywhere',border:1,borderColor:'divider',borderRadius:1,px:1.25,py:.5}}>
            <Reading tokens={sentenceTokens} prefs={prefs}/>
        </Box>
        <details><summary>Correct sentence reading</summary><TextField fullWidth size="small" label="Sentence furigana" value={manual||draft.reading||notation(local[0]||[])} onChange={e=>{++revision.current;correctReading(e.target.value);setDirty(true);}}/></details>
    </>;
    return <FieldReading.Provider value={formatField}><Box sx={{display:'grid',gap:1.3,'& fieldset':{minWidth:0,mb:1},'& .jp-label':{display:'grid',my:1},'& textarea':{maxWidth:'100%'}}}>
        {media.sentenceHost && createPortal(sentenceReading,media.sentenceHost)}
        <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1}>
        {mode==='automatic'?<>
            <Choice label="AI tab" value={provider} options={[[ 'chatgpt','ChatGPT'],['gemini','Gemini']]} onChange={changeProvider}/>
            <Button size="small" variant="contained" disabled={!!phase||!id.sentence.trim()} onClick={fill}>{phase||'Fill'}</Button>
        </>:<>
            <Button size="small" variant="outlined" disabled={!id.sentence.trim()} onClick={async()=>{try{await navigator.clipboard.writeText(modelPrompt);setCopied(true);show(false);}catch{setCopied(false);show(true);}}}>Copy prompt</Button>
            <Button size="small" variant="outlined" onClick={async()=>{
                const current=++revision.current;
                let input='';
                try{input=await navigator.clipboard.readText();}catch{/* Direct paste below. */}
                if(!active.current||revision.current!==current)return;
                if(input){setRaw(input);setEditingRaw(true);await apply(input);return;}
                if(rawEditor.current){
                    rawEditor.current.open=true;
                    rawEditor.current.querySelector('textarea')?.focus();
                }
            }}>Paste JSON</Button></>}
        </Stack>
        {copied&&mode==='manual'&&!dirty&&<Typography variant="caption" role="status">Prompt copied.</Typography>}
        {showPrompt&&<TextField multiline value={modelPrompt} label="Copy this prompt"/>}
        {error&&<Typography variant="body2" color="error" role="alert">{error}</Typography>}
        {(error||provider==='gemini')&&mode==='automatic'&&diagnostic&&<RelayDiagnostics pending={!!phase&&provider==='gemini'} text={diagnostic+(error&&diagnostic.endsWith('editor=validating')?(error.startsWith('JSON')?' validation=json-failed':' validation=study-failed'):'')}/>}
        {(error.startsWith('production.')||error.startsWith('production:'))&&editingRaw&&<Button onClick={()=>void apply(raw,true)}>Import comprehension only</Button>}
        <details ref={rawEditor}><summary>Review or correct JSON</summary>
            <TextField fullWidth multiline maxRows={9} label="Japanese JSON" value={raw} onPaste={e=>{
                    const input=e.clipboardData.getData('text/plain');
                    if(!input)return;
                    e.preventDefault();++revision.current;setRaw(input);setEditingRaw(true);
                    void apply(input);
                }}
                onChange={e=>{++revision.current;setRaw(e.target.value);setEditingRaw(true);setError('');}}/>
            <Button onClick={()=>void apply(raw)}>Apply JSON</Button>
            {editingRaw&&<Button onClick={()=>{++revision.current;setEditingRaw(false);setError('');setRaw('');}}>Discard JSON edits</Button>}
        </details>
        <TextField size="small" multiline label="Translation" value={draft.translation} onChange={e=>edit('translation',e.target.value)}/>
        <Box component="details" onToggle={e=>setEditComprehension(e.currentTarget.open)} sx={{border:1,borderColor:'divider',borderRadius:1,p:1.5}}><summary>Comprehension · Edit</summary>
            {editComprehension&&<>{(['register','whenToUse','chunks'] as const).map(editor)}
            <details><summary>Learn the structure</summary>{editor('patterns')}{editor('examples')}</details>
            <details><summary>Deeper understanding and nuances</summary>{editor('focusNotes')}{editor('details')}</details></>}
        </Box>
        <FormControlLabel label="Include production card" control={<Checkbox checked={production} onChange={e=>{++revision.current;include(e.target.checked);if(e.target.checked&&!draft.production)edit('production',blank(exercise));}}/>}/>
        {(draft.productionReason||fields&&!draft.production)&&<small>{draft.productionReason||'This analysis includes comprehension only.'}</small>}
        {production&&<details onToggle={e=>setEditProduction(e.currentTarget.open)}><summary>Production · Edit</summary>{editProduction&&<Fields name="Production" shape={exercise} value={draft.production} change={v=>edit('production',v)}/>}</details>}
        {!error&&(editingRaw||dirty&&result.error)&&<small role="alert">{(editingRaw?'Apply or discard the JSON edits before exporting.':result.error)}</small>}
        {unavailable&&<Typography variant="caption" role="status">Offline dictionary unavailable. Review the Japanese readings before export.</Typography>}
        {fields&&!editingRaw?<Typography variant="body2" role="status">Analysis ready · {production?'2 cards':'1 card'} → {decks[1]}{production?' + '+decks[2]:''}</Typography>:
            !dirty&&!error&&!editingRaw&&<Typography variant="body2">Fill or import an analysis to enable Export.</Typography>}
        {fields&&!editingRaw&&<section><Choice label="Card preview" value={String(idx)} options={production?[['0','Comprehension'],['1','Production']]:[['0','Comprehension']]} onChange={v=>setFace(Number(v))}/>
            <Button onClick={()=>setBack(!back)}>{back?'Show front':'Show back'}</Button>
            <CardPreview {...media} fields={fields} template={template}/></section>}
    </Box></FieldReading.Provider>;
}

function CardPreview({fields,template,image,audioClip,fileBacked,source}:MediaProps & {fields:Record<string,string>;template:string}){
    const dark=useTheme().palette.mode==='dark';
    const resizeObserver=useRef<ResizeObserver|null>(null);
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
    useEffect(()=>()=>resizeObserver.current?.disconnect(),[]);

    function fitPreview(event:React.SyntheticEvent<HTMLIFrameElement>){
        resizeObserver.current?.disconnect();
        const frame=event.currentTarget;
        const body=frame.contentDocument?.body;
        if(!body || typeof ResizeObserver==='undefined')return;
        const resize=()=>{frame.style.height=Math.ceil(body.getBoundingClientRect().height)+'px';};
        resizeObserver.current=new ResizeObserver(resize);
        resizeObserver.current.observe(body);
        resize();
    }

    // srcDoc is a TrustedHTML sink as well. Navigate the sandboxed preview
    // to a local, short-lived document and retire it on each edit or close.
    const [previewUrl,setPreviewUrl]=useState('');
    useEffect(()=>{
        const html=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; media-src data:; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width"><style>`+japaneseModel.css+
            'audio{max-width:100%}.image img,.image video{max-height:12rem}.card{--jp-preview-accent:#ad1457}.card.dark{--jp-preview-accent:#f48fb1}.card > #answer + .translation ~ .jp-section,.card > #answer + .translation ~ details > summary{color:var(--jp-preview-accent)}'+
            (dark?'html{color-scheme:dark;background:#222}':'html{color-scheme:light}')+
            '</style><body class="card jp-preview'+(dark?' dark':'')+'">'+
            preview(template,{...fields,...media,Source:escapeHtml(source||'')});
        const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
        setPreviewUrl(url);
        return ()=>URL.revokeObjectURL(url);
    },[template,fields,media,source,dark]);

    return <>
        {fileBacked && (image||audioClip) && !loadFileMedia &&
            <Button onClick={()=>setLoadFileMedia(true)}>Load selected scene media in preview</Button>}
        {error && <small role="alert">{error}</small>}
        {previewUrl && <iframe title="Japanese card preview" sandbox="allow-same-origin" onLoad={fitPreview} height="272" style={{display:'block',width:'100%',border:0}}
            src={previewUrl}/>}
    </>;
}
