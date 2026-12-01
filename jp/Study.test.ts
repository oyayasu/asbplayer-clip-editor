import { contextualTerm, corrected, defaults, notation, parseNotation, preferences, renderReading } from './Readings';
import {emptyStudy,noteFields,parseStudy,prompt} from './Study';
const local=[{text:'食べる',reading:'たべる'}];
const sentence='昨日、映画を見ました。';
const annotated='昨日[きのう]、 映画[えいが]を 見[み]ました。';
const terms=['映画','見ました'];
const valid={...emptyStudy(sentence,'grammar'),furigana:annotated,translation:'Ontem, vi um filme.',
    entries:terms.map((term,i)=>({term,furigana:i?'見[み]ました':'映画[えいが]',classification:'forma',meaning:'significado contextual'})),
    alternatives:[{ja:'映画を観た。',translation:'Vi um filme.',note:'Casual.'}], examples:[],nuance:'Polido.'};
test('preserves raw Japanese and separates kun readings, inflections, mixed kana, raw whitespace and unknown words',()=>{
    expect(notation(local)).toBe('食[た]べる');
    expect(notation([{text:'取り戻す',reading:'とりもどす'}])).toBe('取[と]り 戻[もど]す');
    expect(parseNotation(sentence,annotated).map(t=>t.text).join('')).toBe(sentence);
    expect(parseNotation('本 を 読む','本[ほん] を 読[よ]む').map(t=>t.text).join('')).toBe('本 を 読む');
    expect(renderReading(local,defaults)).toContain('>食<rt');
    expect(renderReading(corrected('食べる','食[た]べる',local),{...defaults,mode:'full'})).toContain('>食べる<rt');
    expect(renderReading(local,{...defaults,mode:'off'})).toBe('食べる');
    expect(renderReading([{text:'<&>'}],defaults)).toBe('&lt;&amp;&gt;');
    expect(corrected('昨日','昨日[さくじつ]',[{text:'昨日',reading:'きのう'}])[0].reading).toBe('さくじつ');
    expect(contextualTerm([{text:'生',reading:'なま'}],'生',[{text:'生',reading:'せい'}])[0].reading).toBe('なま');
    expect(preferences({size:65,color:'#489abc',mode:'full',study:'Japanese'}).size).toBe(65);
});
test('imports fenced and plain Japanese JSON, rejects different context, produces safe collapsible cards',()=>{
    for(const source of [JSON.stringify(valid),'Here is the JSON:\n'+String.fromCharCode(96).repeat(3)+'json\n'+JSON.stringify(valid)+'\n'+String.fromCharCode(96).repeat(3)])
        expect(parseStudy(source,sentence,terms,'grammar')).toEqual(valid);
    expect(()=>parseStudy(JSON.stringify(valid),'違う',terms,'grammar')).toThrow();
    expect(()=>parseStudy(JSON.stringify({...valid,furigana:'私[わたし]'}),sentence,terms,'grammar')).toThrow();
    expect(()=>parseStudy(JSON.stringify(valid),sentence,['他'], 'grammar')).toThrow();
    expect(prompt(sentence,terms,'grammar','pt-BR')).toContain('Brazilian Portuguese');
    expect(prompt(sentence,terms,'grammar','en-US')).toContain('US English');
    const s={...valid,nuance:'<x> & ポライト'};
    const fields=noteFields(s,defaults,false,parseNotation(sentence,annotated),s.entries.map(e=>parseNotation(e.term,e.furigana)));
    expect(fields.Original).toBe(sentence);expect(fields.Reading).toBe(annotated);
    expect(fields.Sentence).toContain('<strong><ruby>映画');expect(fields.Details).toContain('<details><summary>Nuance');
    expect(fields.Details).toContain('&lt;x&gt;');expect(fields.Details).not.toContain('Usage restrictions');
    expect(fields.Production).toBe('');expect(fields.Translation).toBe(valid.translation);
});
