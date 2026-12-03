import React,{useEffect,useState} from 'react';
import {Button,Stack,Typography} from '@mui/material';
import {MediaFragment} from '@project/common';
import type {Service} from './Panel';

export function useScene(service:Service|undefined,open:boolean,capture:string,file:string,start:number,end:number){
    const [cap,setCap]=useState({video:false,preferred:false,stremio:false,reason:''});
    const [override,choose]=useState<boolean>();
    const [recording,record]=useState<string>(),[clip,store]=useState<{key:string;media:MediaFragment;data:string;bytes:number}>();
    const [error,fail]=useState('');
    const video=cap.video&&(override??cap.preferred), key=JSON.stringify([capture,start,end]);
    useEffect(()=>{
        let active=true;setCap({video:false,preferred:false,stremio:false,reason:''});choose(undefined);record(undefined);store(undefined);fail('');
        if(open&&service)service({op:'scene-capability'}).then(r=>{
            if(active)setCap({video:!!r.video,preferred:r.preferred==='video',stremio:!!r.stremio,reason:r.reason||''});
        }).catch(e=>{if(active)fail(String(e));});
        return ()=>{active=false;};
    },[service,open,capture]);
    useEffect(()=>{
        if(!video||!open||!service||recording!==key)return;
        let active=true;
        const id=crypto.randomUUID();
        service({op:'scene-record',id,start,end}).then(r=>{
            if(!active)return;
            if(r.error||!r.base64)throw Error(r.error||'The player returned no clip.');
            store({key,bytes:Math.floor(r.base64.length*3/4)-(r.base64.match(/=*$/)?.[0].length||0),media:MediaFragment.fromBase64(file||'scene.srt',start,r.base64,'webm',undefined,true,true),data:'data:video/webm;base64,'+r.base64});
            record(undefined);
        }).catch(e=>{if(active){fail(String(e.message||e)+' Image is available.');choose(false);record(undefined);}});
        return ()=>{active=false;void service({op:'scene-cancel',id}).catch(()=>{});};
    },[video,open,service,recording,key,start,end,file]);
    function select(value:boolean){
        choose(value);fail('');record(value?key:undefined);
        if(cap.video)void service?.({op:'scene-pref',value:value?'video':'image'}).catch(e=>fail(String(e)));
    }
    const ready=video&&clip?.key===key?clip:undefined;
    const controls=<Stack spacing={.5} sx={{gridColumn:'1 / -1'}}>
        <Stack direction="row" gap={1}>
            <Button variant={!video?'contained':'outlined'} aria-pressed={!video} onClick={()=>select(false)}>Image</Button>
            <Button variant={video?'contained':'outlined'} disabled={!cap.video} aria-pressed={video} onClick={()=>select(true)}>Video</Button>
        </Stack>
        <Typography variant="caption">Video capture is currently available only on Stremio Web.</Typography>
        {cap.stremio&&!cap.video&&<Typography variant="caption">{cap.reason||'This player cannot supply a capturable video stream. Image is available.'}</Typography>}
        {video && <Typography variant="body2" role="status">{((end-start)/1000).toFixed(2)} s · {recording===key?'Recording…':ready?'Video ready · '+(ready.bytes/1024).toFixed(1)+' KiB':'Select Record clip for this interval.'}</Typography>}
        {video&&!ready&&recording!==key&&<Button onClick={()=>{fail('');record(key);}}>Record clip</Button>}
        {video&&recording===key&&<Button onClick={()=>{record(undefined);choose(false);}}>Cancel capture</Button>}
        {ready&&<video controls preload="metadata" src={ready.data} style={{maxWidth:'100%',maxHeight:'12rem'}}/>}
        {error&&<Typography role="alert" variant="body2">{error}</Typography>}
    </Stack>;
    return {controls,media:ready?.media,blocked:video&&(!ready||recording===key)};
}
