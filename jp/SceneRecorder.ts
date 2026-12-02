// Only the controller bound to the actual Stremio video can invoke this recorder.
type Player = HTMLVideoElement & {captureStream?:()=>MediaStream;mozCaptureStream?:()=>MediaStream};
const mime='video/webm;codecs=vp8,opus';
export function videoCapability(media:HTMLMediaElement){
    if(location.origin!=='https://web.stremio.com')return false;
    const v=media as Player;
    return v instanceof HTMLVideoElement && v.isConnected && !v.mediaKeys && !!v.videoWidth &&
        !!(v.captureStream||v.mozCaptureStream) && typeof MediaRecorder!=='undefined' && MediaRecorder.isTypeSupported(mime);
}
export async function recordScene(media:HTMLMediaElement,start:number,end:number,signal:AbortSignal):Promise<string>{
    if(!videoCapability(media))throw Error('This Stremio player cannot capture video. Use Image.');
    if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end<=start||end-start>120000)throw Error('Select a clip longer than zero and at most two minutes.');
    const v=media as Player, original=v.currentTime, rate=v.playbackRate, paused=v.paused, src=v.currentSrc;
    if(!Array.from({length:v.seekable.length},(_,i)=>[v.seekable.start(i),v.seekable.end(i)]).some(([a,b])=>start/1000>=a&&end/1000<=b+.001))
        throw Error('The selected clip is outside the seekable range.');
    const events=new AbortController();
    let stop!: (error:Error)=>void;
    const failure=new Promise<never>((_,reject)=>{stop=reject;});
    const abort=()=>stop(Error('Video capture cancelled.'));
    signal.addEventListener('abort',abort,{once:true});
    const timer=setTimeout(()=>stop(Error('Playback stalled during video capture.')),end-start+15000);
    let recorder:MediaRecorder|undefined, stream:MediaStream|undefined, monitor=0;
    try{
        if(signal.aborted)throw Error('Video capture cancelled.');
        for(const event of ['emptied','error','encrypted'])v.addEventListener(event,()=>stop(Error('The source changed or cannot be captured.')),{signal:events.signal});
        v.pause();v.playbackRate=1;
        if(Math.abs(v.currentTime-start/1000)>.001){
            const seek=new Promise<void>(resolve=>v.addEventListener('seeked',()=>resolve(),{once:true,signal:events.signal}));
            v.currentTime=start/1000;await Promise.race([seek,failure]);
        }
        stream=(v.captureStream||v.mozCaptureStream)!.call(v);
        if(!stream.getVideoTracks().length || !stream.getAudioTracks().length)
            throw Error('This player did not expose both picture and original audio.');
        recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1800000});
        const chunks:Blob[]=[];let bytes=0;
        recorder.ondataavailable=e=>{
            bytes+=e.data.size;
            if(bytes>24*1024*1024)stop(Error('The clip exceeds 24 MiB. Select a shorter interval.'));
            else if(e.data.size)chunks.push(e.data);
        };
        recorder.onerror=()=>stop(Error('The browser could not encode this video.'));
        const stopped=new Promise<void>(resolve=>{recorder!.onstop=()=>resolve();});
        recorder.start(250);
        await Promise.race([v.play(),failure]);
        await Promise.race([failure,new Promise<void>((resolve,reject)=>{
            function check(){
                if(v.currentSrc!==src||!v.isConnected||v.seeking)return reject(Error('Playback changed during capture.'));
                if(v.currentTime>=end/1000-.012)return resolve();
                if(v.ended||v.paused)return reject(Error('Playback stopped before the clip ended.'));
            }
            monitor=window.setInterval(check,20);
            v.addEventListener('ended',check,{signal:events.signal});check();
        })]);
        recorder.stop();v.pause();
        await Promise.race([stopped,failure]);
        if(!bytes)throw Error('The browser returned an empty video.');
        const blob=new Blob(chunks,{type:'video/webm'});
        return await Promise.race([failure,new Promise<string>((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Could not read the recorded clip.'));
            reader.readAsDataURL(blob);
        })]);
    }finally{
        clearTimeout(timer);clearInterval(monitor);events.abort();signal.removeEventListener('abort',abort);
        if(recorder&&recorder.state!=='inactive')recorder.stop();
        stream?.getTracks().forEach(t=>t.stop());
        if(v.currentSrc===src&&v.isConnected){v.pause();v.playbackRate=rate;v.currentTime=original;if(!paused)void v.play().catch(()=>{});}
    }
}
