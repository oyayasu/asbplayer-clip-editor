import {v5 as uuid} from 'uuid';
import {decks,japaneseModel} from './Cards';
type Action=(name:string,params?:any)=>Promise<any>;
export const captureId=(identity:string)=>uuid(identity,'b0f6239b-8182-4ec0-ba79-e032ade18ecc');
export function sourceUrl(value:string|undefined){
    if(!value)return '';
    try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol))return '';
        u.username='';u.password='';u.search='';return u.href.split('?')[0];
    }catch{return '';}
}
export async function exportJapanese(action:Action,fields:Record<string,string>,add:()=>Promise<number>):Promise<number>{
    const modelName=japaneseModel.modelName;
    if(!fields.CaptureId||!fields.Original||!fields.Translation||!fields.StudyData)throw Error('Incomplete Japanese capture.');
    const models:string[]=await action('modelNames');
    if(!models.includes(modelName))await action('createModel',japaneseModel);
    const names=await action('modelFieldNames',{modelName});
    const templates=await action('modelTemplates',{modelName});
    if(JSON.stringify(names)!==JSON.stringify(japaneseModel.inOrderFields)||Object.keys(templates).length!==2||
        japaneseModel.cardTemplates.some(t=>templates[t.Name]?.Front.trim()!==t.Front || templates[t.Name]?.Back.trim()!==t.Back))
        throw Error(modelName+': incompatible fields or templates. Inspect this model in Anki before exporting.');
    const existing=await action('deckNames');
    for(const deck of decks)if(!existing.includes(deck))await action('createDeck',{deck});
    const lookup=()=>action('findNotes',{query:'note:"'+modelName+'" CaptureId:'+fields.CaptureId});
    let ids:number[]=await lookup();
    if(!ids.length){
        try {ids=[await add()];}catch(error){ids=await lookup();if(!ids.length)throw error;}
    }
    if(ids.length!==1||!Number.isSafeInteger(ids[0]))throw Error('Ambiguous capture. Inspect note IDs: '+ids.join(', '));
    const id=ids[0];let cardIds:number[]=[];
    try {
        const [note]=await action('notesInfo',{notes:[id]});
        if(note?.modelName!==modelName||note.fields.CaptureId.value!==fields.CaptureId)throw Error('Capture identity mismatch.');
        if(note.fields.StudyData.value!==fields.StudyData || note.fields.ProductionCue.value!==(fields.ProductionCue||''))
            throw Error('This capture already exists with different study data. Edit it in Anki.');
        cardIds=note.cards;
        const expected=fields.ProductionCue?2:1;
        const inspect=async()=>{
            const cards:any[]=await action('cardsInfo',{cards:cardIds});
            if(cards.length!==expected||cardIds.length!==expected||new Set(cards.map(c=>c.ord)).size!==expected||
                cards.some(c=>c.note!==id||!cardIds.includes(c.cardId)||!Number.isInteger(c.ord)||c.ord<0||c.ord>=expected))
                throw Error('Unexpected card identities or template ordinals.');
            return cards;
        };
        for(const c of await inspect()){
            if(c.deckName!==decks[c.ord+1])await action('changeDeck',{cards:[c.cardId],deck:decks[c.ord+1]});
        }
        if((await inspect()).some(c=>c.deckName!==decks[c.ord+1]))throw Error('Deck assignment was not confirmed.');
        return id;
    }catch(e){throw Error('Japanese note '+id+' (cards '+cardIds.join(', ')+'): '+(e as Error).message+' Retry the same capture to verify routing without creating a duplicate.');}
}
