import { defaults, han, preferences, renderReading, type Preferences, type Token } from '@project/common/components/japanese/Readings';

import {structuralHtml, type Blocks, type Display} from '@project/common/components/japanese/Structural';
export class JapanesePlayback {
    private prefs:Preferences=defaults;
    private cache=new Map<string,Token[]>();
    private generation=0;
    private active=false;
    constructor(private texts:()=>readonly string[],private repaint:()=>void) {}
    private changed=(changes:Record<string,any>,area:string)=>{
        if(area!=='local'||!changes.japaneseStudy)return;
        const next=preferences(changes.japaneseStudy.newValue);
        if (['study','mode','size','color'].every(k=>next[k as keyof Preferences]===this.prefs[k as keyof Preferences]))return;
        this.prefs=preferences(changes.japaneseStudy.newValue);
        this.reload();
    };
    bind() {
        this.active=true;
        browser.storage.onChanged.addListener(this.changed);
        const version=this.generation;
        void browser.storage.local.get('japaneseStudy').then(data=>{
            if(!this.active || version!==this.generation && this.prefs!==defaults)return;
            this.prefs=preferences(data.japaneseStudy as any); this.reload();
        });
    }
    unbind() {this.active=false;++this.generation;this.cache.clear();browser.storage.onChanged.removeListener(this.changed);}
    reload() {
        const version=++this.generation;
        const hadReadings=this.cache.size>0;
        this.cache.clear();
        if(!this.active)return;
        if(hadReadings)this.repaint();
        if(this.prefs.study!=='Japanese'||this.prefs.mode==='off')return;
        const texts=Array.from(new Set(this.texts().filter(t=>han.test(t))));
        const run=async()=>{
            for(let i=0;i<texts.length;i+=64){
                const batch=texts.slice(i,i+64);
                const result=await browser.runtime.sendMessage({action:'ASB_JAPANESE',op:'read',texts:batch});
                if(this.generation!==version)return;
                if(!result?.tokens)throw Error(result?.error||'Dictionary unavailable');
                batch.forEach((t,j)=>this.cache.set(t,result.tokens[j]));
                if(i===0)this.repaint();
            }
            if(texts.length>64)this.repaint();
        };
        void run().catch(error=>console.warn('Japanese subtitle readings:',error.message));
    }
    get japanese(){return this.prefs.study==='Japanese';}
    html(text:string,blocks?:Blocks,layout:Display['layout']='off') {
        const tokens=this.cache.get(text);
        if(blocks && this.japanese && layout!=='off')return structuralHtml(blocks,tokens||[],this.prefs,layout);
        return tokens && renderReading(tokens,this.prefs);
    }
}
