import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const src=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(process.argv[2]||'asbplayer');
const dict=path.join(root,'extension/public/jp-dict');
const service=path.join(root,'extension/src/services/japanese');
const components=path.join(root,'common/components/japanese');
const pkg=path.join(src,'node_modules/kuromoji');
execFileSync('git',['apply','--check',path.join(src,'integration.patch')],{cwd:root});
execFileSync('git',['apply',path.join(src,'integration.patch')],{cwd:root});
execFileSync('git',['apply',path.join(src,'next.patch')],{cwd:root});
execFileSync('git',['apply',path.join(src,'chromium.patch')],{cwd:root});
execFileSync('git',['apply',path.join(src,'final-media.patch')],{cwd:root});
execFileSync('git',['apply',path.join(src,'structural.patch')],{cwd:root});
for(const target of [dict,service,components])fs.mkdirSync(target,{recursive:true});
for(const file of ['SubtitleDownloads.ts','Structural.ts','Structural.test.ts','Offline.tsx','Response.ts','Layout.ts','Controls.tsx','Scene.tsx','Readings.ts','Study.ts','Cards.ts','Contract.ts','Export.ts','Fields.tsx','Panel.tsx','Study.test.ts','Panel.test.tsx','Relay.test.ts'])fs.copyFileSync(path.join(src,file),path.join(components,file));
fs.cpSync(path.join(src,'fixtures'),path.join(components,'fixtures'),{recursive:true});
for(const file of ['SubtitleWindow.ts','DownloadControls.tsx','StructuralPopup.tsx','StructuralSession.ts','StructuralSession.test.ts','Service.ts','Playback.ts','ReadingSettings.tsx','SceneRecorder.ts'])fs.copyFileSync(path.join(src,file),path.join(service,file));
fs.cpSync(path.join(src,'subtitles'),path.join(root,'extension/src/entrypoints/subtitles'),{recursive:true});
fs.cpSync(path.join(pkg,'dict'),dict,{recursive:true});
for(const file of ['LICENSE-2.0.txt','NOTICE.md'])fs.copyFileSync(path.join(pkg,file),path.join(dict,file));
// Kuromoji 0.1.2 ships a self-contained Browserify build. Adapt its XHR-only loader
// to fetch packaged bytes in the extension worker. The dictionary stays private to the extension.
let code=fs.readFileSync(path.join(pkg,'build/kuromoji.js'),'utf8');
const before=code.indexOf('BrowserDictionaryLoader.prototype.loadArrayBuffer = function');
const after=code.indexOf('\n};',before);
if(before<0||after<0)throw Error('Unsupported Kuromoji browser loader.');
code=code.slice(0,before)+`BrowserDictionaryLoader.prototype.loadArrayBuffer = function(url, callback) {
    fetch(chrome.runtime.getURL(url)).then(async function(response) {
        if(!response.ok) throw Error('Offline dictionary: '+response.status);
        return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    }).then(function(buffer){callback(null,buffer)},function(error){callback(error,null)});
`+code.slice(after);
const factory=code.indexOf('})(function(){var define,module,exports;');
if(factory<0||!code.trimEnd().endsWith('});')) throw Error('Unsupported Kuromoji bundle.');
code='export default (function(){'+code.slice(factory+'})(function(){'.length).trimEnd().slice(0,-2)+')();\n';
fs.writeFileSync(path.join(service,'kuromoji.js'),code);
fs.writeFileSync(path.join(service,'kuromoji.d.ts'),'declare const kuromoji: { builder(options: {dicPath:string}): {build(callback:(error:unknown,tokenizer:any)=>void):void} }; export default kuromoji;\n');
