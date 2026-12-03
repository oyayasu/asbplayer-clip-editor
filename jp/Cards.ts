import type {Study} from './Contract';
import {corrected,escapeHtml as h,notation,parseNotation,preferences,renderReading,type Preferences,type Token} from './Readings';
export const decks=['Japanese','Japanese::Comprehension','Japanese::Production'] as const;
const box=(cls:string,html:string)=>html?'<div class="'+cls+'">'+html+'</div>':'';
const disclosure=(titleHtml:string,html:string)=>html?'<details><summary>'+titleHtml+'</summary>'+html+'</details>':'';
const details=(title:string,html:string)=>disclosure(h(title),html);
const ja=(html:string)=>'<span lang="ja">'+html+'</span>';
const front=box('line',ja('{{Original}}'))+'{{ReadingReveal}}{{Audio}}'+box('image','{{Image}}');
const productionFront='{{#ProductionCue}}'+box('cue','{{ProductionCue}}')+box('context','{{ProductionSituation}}')+'{{ProductionHint}}{{/ProductionCue}}';
export const japaneseModel={
    modelName:'asbplayer Japanese Study v2',
    inOrderFields:['CaptureId','Original','Reading','ReadingReveal','Translation','Breakdown','Usage','Patterns','Examples','Details','ProductionCue','ProductionSituation','ProductionHint','ProductionAnswer','ProductionVariants','OriginalScene','StudyData','Audio','Image','Source','URL'],
    css:`.card,.jp-preview{font:18px/1.5 system-ui,sans-serif;text-align:start;overflow-wrap:anywhere;color:#222;background:white;max-width:45rem;margin:auto;padding:1rem;box-sizing:border-box;--q:#67418c;--e:#225d85;--p:#805700;--a:#286533;--end:#963c65}.nightMode,.night_mode,.jp-preview.dark{color:#eee;background:#222;--q:#d1aff3;--e:#93cdf4;--p:#edc272;--a:#9ed7a3;--end:#f3a9c8}.line,.cue{font-size:1.65em;line-height:1.85;white-space:pre-wrap}.translation{font-size:1.18em}.chunks,.parts{display:flex;flex-wrap:wrap;align-items:flex-start;gap:.2em}.chunk{display:inline-grid;max-width:100%;margin-block:.3em;text-align:center}.chunk b,.part{border-bottom:2px solid currentColor;white-space:pre-wrap}.chunk small,.context,.secondary{font-size:.83em}.question{color:var(--q)}.entity{color:var(--e)}.particle{color:var(--p)}.action{color:var(--a)}.ending{color:var(--end)}.slot{border:1px dashed currentColor;padding:0 .3em}.image img,.image video{max-width:100%;max-height:36vh}summary{cursor:pointer;font-weight:600}details{margin:.5em 0}summary:focus-visible{outline:2px solid currentColor}rt{font-weight:400}.example{margin:.65em 0}.secondary{font-style:italic}.parts{align-items:center}.register{font-weight:650} .jp-section{margin-block:.8em}`,
    cardTemplates:[
        {Name:'Comprehension',Front:front,Back:front+'<hr id="answer">'+box('translation','{{Translation}}')+'{{Usage}}{{Breakdown}}{{Patterns}}{{Examples}}{{Details}}'},
        {Name:'Production',Front:productionFront,Back:productionFront+'<hr id="answer">{{ProductionAnswer}}{{ProductionVariants}}{{#OriginalScene}}<details><summary>{{OriginalScene}}</summary>'+front+'{{Source}}</details>{{/OriginalScene}}'}
    ]
};
const pt:Record<string,string>={question:'pergunta',entity:'entidade',particle:'partícula',action:'ação',ending:'final',connector:'conector',modifier:'modificador',other:'trecho',
    everyday:'cotidiano',casual:'casual',very_casual:'muito casual',polite:'polido',formal:'formal',literary:'literário',slang:'gíria',vulgar:'vulgar',aggressive:'agressivo',hostile:'hostil',theatrical:'teatral',archaic:'arcaico',regional:'regional'};
export function noteFields(s:Study,pref:Preferences,include:boolean,tokens:Token[]=[],focusTokens:Token[][]=[],readings=new Map<string,Token[]>()) {
    const p=preferences(pref);
    const annotated=(text:string)=>renderReading(readings.get(text)||[{text}],p);
    const br=s.definitionLanguage==='pt-BR';
    const label=(k:string)=>br?pt[k]:k.replace(/_/g,' ');
    const reveal=(raw:string,read:string,local:Token[]=[])=>{
        const value=renderReading(corrected(raw,read,local),{...p,mode:p.mode==='off'?'kanji':p.mode});
        return value.includes('<rt ')?details(br?'Leitura':'Reading',ja(value)):'';
    };
    const line=corrected(s.sentence,s.reading,tokens);
    const pieces=line.map(t=>({...t,start:0}));let position=0;
    for(const t of pieces){t.start=position;position+=t.text.length;}
    let offset=0;
    const color:Record<string,string>={question:'var(--q)',entity:'var(--e)',particle:'var(--p)',action:'var(--a)',
        ending:'var(--end)',connector:'var(--q)',modifier:'var(--a)',other:'currentColor'};
    const breakdown=s.chunks.map(c=>{
        const end=offset+c.text.length;
        const group=pieces.filter(t=>t.start<end&&t.start+t.text.length>offset).map(t=>
            t.start>=offset && t.start+t.text.length<=end?t:{text:t.text.slice(Math.max(0,offset-t.start),end-t.start)});
        offset=end;
        return '<span class="chunk '+c.role+'" style="color:'+color[c.role]+'"><b lang="ja">'+renderReading(group,p)+'</b><small>'+annotated(c.gloss)+'</small><small><i>'+label(c.role)+'</i></small></span>';
    }).join('');
    // Match only complete fixed parts in their specified order. Capture a slot between
    // its anchors. A different construction keeps its ordinary reading and gloss.
    function controlled(text:string,tokens:Token[]){
        for(const pattern of s.patterns){
            if(!pattern.parts.some(v=>v.slot)||!pattern.parts.some(v=>!v.slot)||
                pattern.parts.some((v,i)=>v.slot&&pattern.parts[i+1]?.slot))continue;
            let pos=0;
            const ranges=pattern.parts.map((v,i)=>{
                const start=pos;
                if(v.slot){
                    const next=pattern.parts[i+1];
                    pos=next?text.indexOf(next.text,pos):text.length;
                }else pos=text.startsWith(v.text,pos)?pos+v.text.length:-1;
                return {start,end:pos,part:v};
            });
            if(pos!==text.length||ranges.some(r=>r.end<=r.start||r.start<0))continue;
            return ranges.map(({start,end,part})=>{
                let n=0;
                const slice=tokens.flatMap(t=>{
                    const a=n;n+=t.text.length;
                    if(n<=start||a>=end)return [];
                    return [a>=start&&n<=end?t:{text:t.text.slice(Math.max(0,start-a),end-a)}];
                });
                return '<span class="part '+part.role+(part.slot?' slot':'')+'" style="color:'+color[part.role]+'">'+renderReading(slice,p)+'</span>';
            }).join('');
        }
        return renderReading(tokens,p);
    }
    function example(x:Study['examples'][number],production=false,structure=false) {
        const reading=corrected(x.ja,x.reading,readings.get(x.ja)||[]);
        return box('example',ja(structure?controlled(x.ja,reading):renderReading(reading,production?{...p,mode:'off'}:p))+
            (production?reveal(x.ja,x.reading,reading):'')+box('context',annotated(x.translation))+box('secondary',annotated(x.note)));
    }
    const patterns=s.patterns.map(x=>box('jp-section',box('parts',x.parts.map(v=>'<span class="part '+v.role+(v.slot?' slot':'')+'" style="color:'+color[v.role]+'">'+(v.slot?'[':'')+annotated(v.text)+(v.slot?']':'')+'</span>').join(' + '))+box('context',annotated(x.meaning)))).join('');
    const prod=include?s.production:null;
    function answer(x:NonNullable<Study['production']>['answer']){
        return box('register',label(x.register)+(x.attitude?' · '+annotated(x.attitude):''))+example(x,true);
    }
    return {Original:h(s.sentence),Reading:h(s.reading||notation(line)),ReadingReveal:reveal(s.sentence,s.reading,line),
        Translation:annotated(s.translation),Usage:box('secondary',annotated(s.register))+box('jp-section',s.whenToUse?'<b>'+(br?'Quando usar':'When to use')+'</b> · '+annotated(s.whenToUse):''),
        Breakdown:box('chunks',breakdown),Patterns:details(br?'Aprender a estrutura':'Learn the structure',patterns+s.examples.map(x=>example(x,false,true)).join('')),Examples:'',
        Details:details(br?'Aprofundamento e nuances':'Deeper understanding and nuances',s.focusNotes.map((f,i)=>disclosure(annotated(f.term),ja(renderReading(corrected(f.term,f.reading,focusTokens[i]||[]),p))+box('context',annotated(f.sourceForm))+annotated(f.explanation))).join('')+
            s.details.map(d=>disclosure([d.target,d.title].filter(Boolean).map(annotated).join(' · '),annotated(d.explanation)+d.items.map(x=>example(x)).join(''))).join('')),
        ProductionCue:prod?h(prod.cue):'',ProductionSituation:prod?annotated(prod.situation)+' · '+label(prod.requestedRegister):'',
        ProductionHint:prod?details(br?'Pista':'Hint',ja(annotated(prod.target))):'',ProductionAnswer:prod?answer(prod.answer):'',
        ProductionVariants:prod?Array.from(new Set(prod.variants.map(v=>v.register))).map(register=>
            box('jp-section',box('register',label(register))+prod.variants.filter(v=>v.register===register)
                .map(v=>box('secondary',annotated(v.attitude))+example(v,true)).join(''))).join(''):'',OriginalScene:prod?(br?'Cena original':'Original scene'):'',
        StudyData:encodeURIComponent(JSON.stringify(s))
    };
}
// Render the same templates as Anki for preview, substituting escaped field values exactly once.
export function preview(template:string,fields:Record<string,string>){
    return template.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,(_,k,v)=>fields[k]?v:'')
        .replace(/\{\{(\w+)\}\}/g,(_,k)=>fields[k]??'');
}
