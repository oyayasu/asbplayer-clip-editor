import React, { useState } from 'react';
import Button from '@mui/material/Button';

export interface RelayReply {
    ok: boolean;
    response?: string;
    error?: string;
    diagnostics?: string;
}

export default function RelayDiagnostics({ text }: { text: string }) {
    const [status, setStatus] = useState('');
    return <details>
        <summary>Relay diagnostics</summary>
        <div><code style={{overflowWrap:'anywhere', userSelect:'all'}}>{text}</code></div>
        <Button type="button" size="small" onClick={async () => {
            try {
                await navigator.clipboard.writeText(text);
                setStatus('Copied.');
            } catch {
                setStatus('Select the diagnostic text above and copy it.');
            }
        }}>Copy diagnostics</Button>
        <small role="status">{status}</small>
    </details>;
}
