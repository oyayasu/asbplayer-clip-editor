import React, { useEffect, useRef, useState } from 'react';
import Button from '@mui/material/Button';

export interface RelayReply {
    ok: boolean;
    response?: string;
    error?: string;
    diagnostics?: string;
}

export default function RelayDiagnostics({ text, pending=false }: { text: string; pending?:boolean }) {
    const [status, setStatus] = useState('');
    const [open,setOpen]=useState(false);
    const [now,setNow]=useState(Date.now);
    const received=useRef(Date.now());
    useEffect(()=>{received.current=Date.now();},[text]);
    useEffect(()=>{
        if(!pending || !open)return;
        const timer=window.setInterval(()=>setNow(Date.now()),1000);
        return ()=>window.clearInterval(timer);
    },[pending,open]);
    const snapshot=(at:number)=>pending?text+' editorSampleAgeMs='+Math.max(0,at-received.current):text;
    return <details onToggle={event=>setOpen(event.currentTarget.open)}>
        <summary>Relay diagnostics</summary>
        <div><code style={{overflowWrap:'anywhere',userSelect:'all',whiteSpace:'pre-wrap'}}>{snapshot(now)}</code></div>
        <Button type="button" size="small" onClick={async () => {
            try {
                await navigator.clipboard.writeText(snapshot(Date.now()));
                setStatus('Copied.');
            } catch {
                setStatus('Select the diagnostic text above and copy it.');
            }
        }}>Copy diagnostics</Button>
        <small role="status">{status}</small>
    </details>;
}
