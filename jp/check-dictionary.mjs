import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]||'asbplayer');
const files=[];
globalThis.chrome={runtime:{getURL:file=>file}};
globalThis.fetch=async(file)=>{
    assert.match(file,/^jp-dict\/[a-z_]+\.dat\.gz$/);
    files.push(file);return new Response(await readFile(path.join(root,'extension/public',file)));
};
const {default:kuromoji}=await import(pathToFileURL(path.join(root,'extension/src/services/japanese/kuromoji.js')));
const tokenizer=await new Promise((ok,no)=>kuromoji.builder({dicPath:'jp-dict'}).build((e,t)=>e?no(e):ok(t)));
assert.equal(new Set(files).size,12);
assert.equal(tokenizer.tokenize('食べる')[0].reading,'タベル');
const sentence='昨日、映画を見ました。';
const tokens=tokenizer.tokenize(sentence);
assert.equal(tokens.map(t=>t.surface_form).join(''),sentence);
assert.ok(tokens.some(t=>t.surface_form==='映画' && t.reading==='エイガ'));
// The reported suffix-ruby errors all have conventional whole-word evidence in context.
for(const [line,words] of [
    ['明日の会議は木曜日だったっけ？',{明日:'アシタ',会議:'カイギ',木曜日:'モクヨウビ'}],
    ['火曜日は英語の授業だったっけ？',{火曜日:'カヨウビ',英語:'エイゴ',授業:'ジュギョウ'}],
    ['名前は何だっけ？',{名前:'ナマエ'}],
]){
    const readings=new Map(tokenizer.tokenize(line).map(t=>[t.surface_form,t.reading]));
    for(const [word,reading] of Object.entries(words))assert.equal(readings.get(word),reading);
}
console.log('PASS: packaged offline dictionary and browser loader');
