import { hiragana, preferences, type Token } from '@project/common/components/japanese/Readings';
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
            if(msg.op==='relay-status')return {sent:relaySent(msg.requestId)};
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
