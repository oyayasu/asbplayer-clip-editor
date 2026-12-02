// One shape drives validation, the structured editor and the example shown to the AI.
export const roles = ['question','entity','particle','action','ending','connector','modifier','other'] as const;
export const registers = ['everyday','casual','very_casual','polite','formal','literary','slang','vulgar','aggressive','hostile','theatrical','archaic','regional'] as const;
type Scalar = {kind:'text'; required:boolean} | {kind:'choice'; options:readonly string[]} | {kind:'flag'};
export type Shape = Scalar | {kind:'list'; item:Shape} | {kind:'object'; fields:Record<string,Shape>} | {kind:'nullable'; item:Shape};
const text = {kind:'text',required:true} as const;
const optional = {kind:'text',required:false} as const;
const flag = {kind:'flag'} as const;
const list = <T extends Shape>(item:T)=>({kind:'list',item} as const);
const object = <T extends Record<string,Shape>>(fields:T)=>({kind:'object',fields} as const);
const choice = <T extends readonly string[]>(options:T)=>({kind:'choice',options} as const);
const nullable = <T extends Shape>(item:T)=>({kind:'nullable',item} as const);
const role=choice(roles), register=choice(registers);
const phrase={ja:text,reading:optional,translation:text,note:optional};
const answer=object({...phrase,register,attitude:optional});
export const exercise=object({cue:text,situation:text,target:text,requestedRegister:register,answer,variants:list(answer)});
export const contract=object({
    schema:choice(['ja-2'] as const),sentence:text,focusTerms:list(text),definitionLanguage:choice(['pt-BR','en-US'] as const),
    reading:optional,translation:text,register:optional,whenToUse:optional,
    chunks:list(object({text,role,gloss:optional})),focusNotes:list(object({term:text,sourceForm:optional,explanation:text,reading:optional})),
    patterns:list(object({parts:list(object({text,role,slot:flag})),meaning:text})),examples:list(object(phrase)),
    details:list(object({target:optional,title:text,explanation:optional,items:list(object(phrase))})),
    production:nullable(exercise),productionReason:optional
});
type Value<S> = S extends {kind:'text'}?string:S extends {kind:'choice'; options:readonly (infer V)[]}?V:
    S extends {kind:'flag'}?boolean:S extends {kind:'list';item:infer T}?Value<T>[]:
    S extends {kind:'nullable';item:infer T}?Value<T>|null:S extends {kind:'object';fields:infer F}?{-readonly [K in keyof F]:Value<F[K]>}:never;
export type Study=Value<typeof contract>;
export type Identity=Pick<Study,'sentence'|'focusTerms'|'definitionLanguage'>;
export function blank(shape:Shape,example=false):any {
    switch(shape.kind){
        case 'text':return '';
        case 'choice':return shape.options[0];
        case 'flag':return false;
        case 'list':return example?[blank(shape.item,true)]:[];
        case 'nullable':return example?blank(shape.item,true):null;
        case 'object':return Object.fromEntries(Object.entries(shape.fields).map(([k,v])=>[k,blank(v,example)]));
    }
}
export function validate(shape:Shape,value:any,path:string):any {
    const fail=(why:string):never=>{throw Error(path+': '+why);};
    switch(shape.kind){
        case 'text':
            if(value===undefined&&!shape.required)return '';
            if(typeof value!=='string'||value.length>8000||(shape.required&&!value.trim()))fail('expected text'+(shape.required?' (required)':''));
            return value;
        case 'choice':if(!shape.options.includes(value))fail('expected '+shape.options.join(' / '));return value;
        case 'flag':if(typeof value!=='boolean')fail('expected true or false');return value;
        case 'list':
            if(value===undefined)return [];
            if(!Array.isArray(value)||value.length>100)fail('expected at most 100 items');
            return value.map((v:any,i:number)=>validate(shape.item,v,path+'['+i+']'));
        case 'nullable':return value==null?null:validate(shape.item,value,path);
        case 'object':
            if(!value||typeof value!=='object'||Array.isArray(value))fail('expected an object');
            return Object.fromEntries(Object.entries(shape.fields).map(([k,s])=>[k,validate(s,value[k],path?path+'.'+k:k)]));
    }
}
