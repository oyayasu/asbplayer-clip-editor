// Only the controller bound to the actual Stremio video can invoke this recorder.
type Player = HTMLVideoElement & {captureStream?:()=>MediaStream;mozCaptureStream?:()=>MediaStream};
const mime='video/webm;codecs=vp8,opus';
export function unavailableReason(media:HTMLMediaElement){
    if(location.origin!=='https://web.stremio.com')return 'Video capture is currently available only on Stremio Web.';
    const v=media as Player;
    if(!(v instanceof HTMLVideoElement)||!v.isConnected||!v.videoWidth)return 'No active Stremio video is available.';
    if(v.mediaKeys)return 'The player uses protected media. Use Image.';
    const source=new URL(v.currentSrc||location.href);
    if(/^https?:$/.test(source.protocol)&&source.origin!==location.origin&&v.crossOrigin===null)
        return 'This stream plays from another origin without recording access in Stremio. Use Image.';
    if(!(v.captureStream||v.mozCaptureStream)||typeof MediaRecorder==='undefined'||!MediaRecorder.isTypeSupported(mime))
        return 'This browser cannot record this player with video and original audio. Use Image.';
    return '';
}
export const videoCapability=(media:HTMLMediaElement)=>!unavailableReason(media);
export async function recordScene(media:HTMLMediaElement,start:number,end:number,signal:AbortSignal):Promise<string>{
    const reason=unavailableReason(media);
    if(reason)throw Error(reason);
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
    let picture:MediaStream|undefined, frame:number|undefined;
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
        const canvas=document.createElement('canvas');
        const scale=Math.min(1,360/v.videoHeight);
        canvas.width=Math.max(1,Math.round(v.videoWidth*scale));
        canvas.height=Math.max(1,Math.round(v.videoHeight*scale));
        const context=canvas.getContext('2d',{alpha:false});
        if(!context)throw Error('Cannot resize the video. Use Image.');
        const draw=()=>{
            try{context.drawImage(v,0,0,canvas.width,canvas.height);}
            catch{stop(Error('This player cannot provide readable video frames.'));return;}
            frame=v.requestVideoFrameCallback(draw);
        };
        draw();
        picture=canvas.captureStream(30);
        const output=new MediaStream([...picture.getVideoTracks(),...stream.getAudioTracks()]);
        recorder=new MediaRecorder(output,{mimeType:mime,videoBitsPerSecond:400000,audioBitsPerSecond:256000});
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
        if(frame!==undefined)v.cancelVideoFrameCallback(frame);
        picture?.getTracks().forEach(t=>t.stop());
        stream?.getTracks().forEach(t=>t.stop());
        if(v.currentSrc===src&&v.isConnected){v.pause();v.playbackRate=rate;v.currentTime=original;if(!paused)void v.play().catch(()=>{});}
    }
}
