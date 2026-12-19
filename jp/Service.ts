import { openSubtitleWindow, progressBadge } from './SubtitleWindow';
import { hiragana, parseNotation, preferences, type Token } from '@project/common/components/japanese/Readings';
import {relaySent} from '../json-relay-background';
import kuromoji from './kuromoji.js';

type Morph = {surface_form:string; reading?:string};
type Analyzer = {tokenize(text:string):Morph[]};
let pending:Promise<Analyzer>|undefined;
function analyzer() {
    if (!pending) pending = new Promise<Analyzer>((resolve,reject)=>{
        kuromoji.builder({dicPath:'jp-dict'}).build((error:unknown, value:Analyzer)=>error?reject(error):resolve(value));
    }).catch(error=>{pending=undefined;throw error;});
    return pending;
}
const cache=new Map<string,Token[]>();
export function initJapanese() {
    browser.runtime.onMessage.addListener((msg:any,_sender:any,respond:(value:any)=>void)=>{
        if(msg?.action!=='ASB_JAPANESE')return false;
        (async()=>{
            if(msg.op==='open-subtitles'){await openSubtitleWindow(msg.tabId,_sender);return {ok:true};}
            if(msg.op==='subtitle-badge'){await progressBadge(msg.percent,_sender);return {};}
            if(msg.op==='relay-status')return {sent:relaySent(msg.requestId)};
            if(msg.op==='get-correction'||msg.op==='set-correction'){
                if(typeof msg.capture!=='string'||typeof msg.sentence!=='string')throw Error('Missing capture identity.');
                const key='jp-reading:'+JSON.stringify([msg.capture,msg.sentence]);
                if(msg.op==='get-correction')return {reading:(await browser.storage.local.get(key))[key]||''};
                if(typeof msg.reading!=='string')throw Error('Expected a reading.');
                parseNotation(msg.sentence,msg.reading);
                if(msg.reading)await browser.storage.local.set({[key]:msg.reading});
                else await browser.storage.local.remove(key);
                return {};
            }
            if(msg.op==='prefs') return {prefs:preferences((await browser.storage.local.get('japaneseStudy')).japaneseStudy as any)};
            if(msg.op==='save') {
                const prefs=preferences(msg.prefs);
                await browser.storage.local.set({japaneseStudy:prefs}); return {prefs};
            }
            if(msg.op!=='read'||!Array.isArray(msg.texts)||msg.texts.length>128)throw Error('Invalid reading request.');
            const tokenizer=await analyzer();
            return {tokens:msg.texts.map((text:string)=>{
                if(typeof text!=='string') throw Error('Expected Japanese text.');
                const hit=cache.get(text);if(hit)return hit;
                const parts=tokenizer.tokenize(text).map(t=>({text:t.surface_form,reading:t.reading?hiragana(t.reading):undefined}));
                if(parts.map(t=>t.text).join('')!==text)return [{text}];
                if(cache.size>=8192)cache.delete(cache.keys().next().value!);
                cache.set(text,parts);return parts;
            })};
        })().then(respond,error=>respond({error:String(error?.message||error)}));
        return true;
    });
}
