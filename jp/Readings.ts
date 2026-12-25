export type Token = { text: string; reading?: string };
export type Mode = 'off' | 'kanji' | 'full';
export type Preferences = { study: 'English' | 'Japanese'; definition?: 'pt-BR'|'en-US'; mode: Mode; size: number; color: string };
export const defaults: Preferences = { study: 'English', mode: 'kanji', size: 52, color: '' };
export function preferences(value: Partial<Preferences> = {}): Preferences {
    return { study: value.study === 'Japanese' ? 'Japanese' : 'English',
        definition: value.definition==='en-US'||value.definition==='pt-BR'?value.definition:undefined,
        mode: value.mode === 'off' || value.mode === 'full' ? value.mode : 'kanji',
        size: Math.max(25, Math.min(100, Number(value.size) || 52)),
        color: /^#[0-9a-f]{6}$/i.test(value.color || '') ? value.color! : '' };
}
export const han = /[\p{Script=Han}々〆ヶ]/u;
export const hiragana = (s: string) => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

// Match kana anchors inside mixed words. Ambiguous alignments keep a single whole-word reading.
export function kanjiParts(t: Token): Token[] {
    if (!t.reading || !han.test(t.text)) return [{text:t.text}];
    const runs = t.text.match(/[\p{Script=Han}々〆ヶ]+|[^\p{Script=Han}々〆ヶ]+/gu)!;
    const pattern = runs.map(r => han.test(r) ? '(.+?)' : hiragana(r).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('');
    const match = new RegExp('^'+pattern+'$','u').exec(t.reading);
    if (!match) return [t];
    let i = 0;
    return runs.map(text => han.test(text) ? {text, reading:match[++i]} : {text});
}
// Prefer the contextual segmentation when the selected expression matches complete sentence tokens.
export function contextualTerm(sentence:Token[],term:string,fallback:Token[]) {
    let match:Token[]|undefined;
    for(let i=0;i<sentence.length;i++) {
        let surface='';
        for(let j=i;j<sentence.length && surface.length<term.length;j++) {
            surface+=sentence[j].text;
            if(!term.startsWith(surface))break;
            if(surface===term){
                const candidate=sentence.slice(i,j+1);
                if(match && notation(match)!==notation(candidate))return [{text:term}];
                match=candidate;
                break;
            }
        }
    }
    return match??fallback;
}
export const notation = (tokens: Token[]) => tokens.flatMap(kanjiParts).map(t=> t.reading ? ' '+t.text+'['+t.reading+']' : t.text).join('').replace(/^ (?=\S+\[)/u,'');

// Anki uses a space to delimit an annotated base. Align against raw text to preserve real spaces.
export function parseNotation(raw: string, annotated: string): Token[] {
    if (!annotated || annotated === raw) return [{text:raw}];
    const parts: Token[] = [];
    let offset = 0;
    for (const match of annotated.matchAll(/([^\s\[\]、。！？「」『』.,!?]+)\[([^\[\]]+)\]|([\s\S])/gu)) {
        if (!match[1] && /\s/u.test(match[0]) && raw[offset] !== match[0]) continue;
        const text = match[1] || match[0];
        if (!raw.startsWith(text, offset)) throw Error('Furigana must preserve the original Japanese text.');
        if (match[2] && !/^[ぁ-ゖゝゞー・\s]+$/u.test(hiragana(match[2]))) throw Error('Use kana inside reading brackets.');
        parts.push(match[2] ? {text,reading:hiragana(match[2])} : {text});
        offset += text.length;
    }
    if (offset !== raw.length) throw Error('Furigana is missing part of the original text.');
    return parts;
}
// The live editor and the exported Anki HTML share the same ruby boundaries.
export function displayTokens(tokens: Token[], p: Preferences): Token[] {
    return tokens.flatMap(t => p.mode === 'kanji' ? kanjiParts(t) : [t])
        .map(t => p.mode !== 'off' && t.reading && han.test(t.text) ? t : {text:t.text});
}
export function renderReading(tokens: Token[], p: Preferences, studied: string[] = []) {
    const raw = tokens.map(t=>t.text).join('');
    const ranges: [number,number][] = [];
    for (const term of studied.filter(Boolean)) {
        for (let i=raw.indexOf(term); i>=0; i=raw.indexOf(term,i+term.length)) ranges.push([i,i+term.length]);
    }
    let pos = 0;
    return displayTokens(tokens,p).map(t=>{
        const start = pos; pos += t.text.length;
        const base = escapeHtml(t.text);
        const value = t.reading
            ? '<ruby>'+base+'<rt style="font-size:'+p.size+'%;'+(p.color?'color:'+p.color:'')+'">'+escapeHtml(t.reading)+'</rt></ruby>' : base;
        return ranges.some(([a,b])=>a<pos && b>start) ? '<strong>'+value+'</strong>' : value;
    }).join('');
}
// Apply corrected readings to the analyzer's word boundaries when the two segmentations agree.
export function corrected(raw: string, annotated: string, local: Token[]): Token[] {
    if (!annotated) return local.length ? local : [{text:raw}];
    const parsed = parseNotation(raw, annotated);
    if (local.map(t=>t.text).join('') !== raw) return parsed;
    let index=0;
    const result: Token[]=[];
    for (const token of local) {
        let base='', reading='', annotatedPart=false;
        while(index<parsed.length && base.length<token.text.length) {
            const part=parsed[index++]; annotatedPart ||= !!part.reading; base+=part.text; reading+=part.reading ?? hiragana(part.text);
        }
        if(base!==token.text) return parsed;
        result.push({text:base,reading:annotatedPart?(han.test(base) && !han.test(reading)?reading:undefined):token.reading});
    }
    return result;
}

// An Anki separator is layout, so "名 前[なまえ]" passes base alignment.
// At AI import only, inspect partial annotations following bare contiguous kanji.
const kanjiRun=/^[\p{Script=Han}々〆ヶ]+$/u;
function splitBase(parts:Token[],i:number){
    return i>0 && !!parts[i].reading && kanjiRun.test(parts[i].text) &&
        !parts[i-1].reading && kanjiRun.test(parts[i-1].text);
}
export const hasSplitRuby=(parts:Token[])=>parts.some((_,i)=>splitBase(parts,i));
export function repairSplitRuby(raw:string,annotation:string,local:Token[]):string{
    const parsed=parseNotation(raw,annotation);
    // Index dictionary word ends in the exact same phrase. A different token stream
    // cannot justify moving any ruby boundary.
    const byEnd=new Map<number,Token>();
    let end=0;
    if(local.map(t=>t.text).join('')===raw)
        for(const word of local){end+=word.text.length;byEnd.set(end,word);}
    const result:Token[]=[];
    end=0;
    for(let i=0;i<parsed.length;i++){
        const part=parsed[i];end+=part.text.length;
        if(!splitBase(parsed,i)){result.push(part);continue;}
        const word=byEnd.get(end);
        if(word?.reading && word.text===part.text && word.reading===part.reading){result.push(part);continue;}
        let base=part.text,start=result.length;
        while(word && base.length<word.text.length && start>0 && !result[start-1].reading && kanjiRun.test(result[start-1].text))
            base=result[--start].text+base;
        if(word?.reading && base===word.text && base!==part.text && kanjiRun.test(base)){
            result.splice(start,result.length-start,{text:base,reading:word.reading});
        }else result.push({text:part.text});
    }
    // Keep other supplied ruby (including intentional non-dictionary readings) intact.
    return result.map((p,i)=>p.reading?(i?' ':'')+p.text+'['+p.reading+']':p.text).join('');
}
