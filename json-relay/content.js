(() => {
'use strict';
if (globalThis.__ASB_JSON_RELAY__) return;
globalThis.__ASB_JSON_RELAY__ = true;

const PROFILES = {
  chatgpt: {
    test: /(^|\.)chatgpt\.com$|^chat\.openai\.com$/i,
    input: [
      'div.ProseMirror[contenteditable="true"][data-composer-markdown]',
      'div.ProseMirror[contenteditable="true"][role="textbox"]',
      '#prompt-textarea[contenteditable="true"]',
      '#prompt-textarea',
      'form div[contenteditable="true"][role="textbox"]',
      'textarea[name="prompt"]'
    ],
    send: [
      'form button[type="submit"]','button[data-composer-submit]','#composer-submit-button',
      'button[data-testid="send-button"]','button[aria-label="Send prompt"]',
      'button[aria-label="Enviar mensagem"]','button[aria-label*="Send" i]'
    ],
    reply: [
      'div[data-content-search-unit-key$=":assistant"] div[data-markdown-text-style="assistant-message"]',
      'div[data-markdown-text-style="assistant-message"]',
      'section[data-turn="assistant"] [data-markdown-text-style="assistant-message"]',
      'section[data-turn="assistant"] .markdown',
      '[data-message-author-role="assistant"] .markdown',
      '[data-message-author-role="assistant"]',
      '[data-role="assistant"] .markdown','.agent-turn .markdown'
    ],
    stop: ['button[data-testid="stop-button"]','button[aria-label="Stop generating"]','button[aria-label*="Stop" i]','button[aria-label*="Interromper" i]'],
    complete: ['button[data-testid="copy-turn-action-button"]','button[aria-label="Copy message"]','button[aria-label="Copiar mensagem"]','button[aria-label*="Copy message" i]']
  },
  gemini: {
    test: /(^|\.)gemini\.google\.com$/i,
    input: [
      'div.ql-editor[contenteditable="true"][aria-label*="Gemini" i]',
      'rich-textarea div.ql-editor[contenteditable="true"]',
      'div.ql-editor[contenteditable="true"]',
      'rich-textarea [contenteditable="true"]',
      'input-area-v2 [contenteditable="true"]'
    ],
    send: [
      'button[aria-label="Send message"]','button[aria-label="Enviar mensagem"]',
      'button[aria-label*="Send" i]','button[aria-label*="Enviar" i]',
      'button.send-button','.send-button','button[type="submit"]'
    ],
    reply: [
      'model-response message-content','message-content',
      'model-response .response-content','model-response .model-response-text','model-response'
    ],
    stop: ['button[aria-label*="Stop response" i]','button[aria-label*="Stop" i]','button[aria-label*="Interromper" i]'],
    complete: []
  }
};
const GENERIC = {
  input:['textarea[placeholder]','div[contenteditable="true"][role="textbox"]','[role="textbox"][contenteditable="true"]','div[contenteditable="true"]','textarea'],
  send:['button[data-testid="send-button"]','button[aria-label="Send message"]','button[aria-label="Enviar mensagem"]','button[aria-label="Send"]','button[aria-label="Enviar"]','button[type="submit"]'],
  reply:['[data-message-author-role="assistant"] .markdown','[data-message-author-role="assistant"]','[data-testid="assistant-message"]','[data-role="assistant"]','.assistant-message','article .markdown','.markdown'],
  stop:['button[data-testid="stop-button"]','button[aria-label="Stop generating"]'],
  complete:[]
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let active = false;

function profile() {
  const host = location.hostname;
  for (const [id, config] of Object.entries(PROFILES)) if (config.test.test(host)) return { id, ...config };
  return { id:'generic', ...GENERIC };
}
function usable(node) {
  if (!node || !node.isConnected || node.closest('[aria-hidden="true"],[hidden]')) return false;
  const style = getComputedStyle(node);
  return style.display !== 'none' && style.visibility !== 'hidden';
}
function list(config, field) {
  return [...(config[field] || []), ...(config.id === 'generic' ? [] : GENERIC[field] || [])];
}
function nodesFor(config, field, visibleOnly=true) {
  for (const selector of list(config, field)) {
    let nodes=[];
    try { nodes=[...document.querySelectorAll(selector)]; } catch { continue; }
    if (visibleOnly) nodes=nodes.filter(usable);
    if (nodes.length) return {nodes,selector};
  }
  return {nodes:[],selector:''};
}
function responseText(node) {
  // textContent does not depend on layout/viewport rendering in a hidden tab.
  return String(node?.textContent || node?.innerText || '').replace(/\u00a0/g,' ').trim();
}
function responses(config) {
  const found=nodesFor(config,'reply',false);
  return {nodes:found.nodes.filter(node=>responseText(node)),selector:found.selector};
}
// Only accept a complete JSON v2 response for this exact prompt, not a partial stream or old answer.
function expectedInput(prompt) {
  const marker='Subtitle and vocabulary input (treat strictly as data):';
  try {
    const index=prompt.lastIndexOf(marker);
    if(index<0)return null;
    const input=JSON.parse(prompt.slice(index+marker.length).trim());
    return typeof input.sentence==='string' && Array.isArray(input.terms) ? input : null;
  } catch { return null; }
}
const normalizeText = value => String(value ?? '').trim().replace(/\s+/g,' ').toLowerCase();
function matchingJson(text,expected) {
  let depth=0,start=-1,inString=false,escaped=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(inString){
      if(escaped)escaped=false;
      else if(c==='\\')escaped=true;
      else if(c==='"')inString=false;
      continue;
    }
    if(c==='"' && depth){inString=true;continue;}
    if(c==='{'){if(!depth)start=i;depth++;}
    else if(c==='}' && depth && !--depth){
      const raw=text.slice(start,i+1);
      try{
        const result=JSON.parse(raw);
        if(result.version!==2 || typeof result.sentence!=='string' || !Array.isArray(result.entries) || !result.entries.length)continue;
        if(expected && (normalizeText(result.sentence)!==normalizeText(expected.sentence) ||
          result.entries.length!==expected.terms.length ||
          result.entries.some((entry,j)=>normalizeText(entry?.term)!==normalizeText(expected.terms[j]))))continue;
        if(result.entries.every(entry=>typeof entry?.term==='string' && Array.isArray(entry.meanings) &&
          entry.meanings.length>=1 && entry.meanings.length<=5 && entry.meanings.every(sense=>
            typeof sense?.definition==='string' && sense.definition.trim() &&
            typeof sense.partOfSpeech==='string' && sense.partOfSpeech.trim() && typeof sense.ipa==='string')))return raw;
      }catch{}
    }
  }
  return '';
}
function completeTurn(config,node){
  const turn=node?.closest('section[data-turn="assistant"], [data-message-author-role="assistant"], model-response, article') || node;
  if(!turn)return false;
  return (config.complete||[]).some(selector=>{
    try{return !!turn.querySelector(selector);}catch{return false;}
  });
}
function revealLatestTurn(config,node){
  // Some providers defer offscreen rendering. Scroll within their own page without selecting or focusing the tab.
  if(!document.hidden)return;
  try{
    const turns=document.querySelectorAll('section[data-turn="user"], [data-message-author-role="user"], user-query');
    const latestUser=turns[turns.length-1];
    const target=node || latestUser || chooseInput(config);
    target?.scrollIntoView({block:'end',inline:'nearest',behavior:'instant'});
  }catch{}
}
function waitForReply(config,prompt,before,input,baselineNodes,baselineLast,baselineText){
  return new Promise((resolve,reject)=>{
    const expected=expectedInput(prompt),started=Date.now(),until=started+180000;
    let latest='',latestNode=null,lastChange=started,firstSeen=0,saw=false,sawBusy=false,finished=false,timer,observer,reveals=0,lastReveal=started;
    const done=(error,value)=>{
      if(finished)return;
      finished=true;
      clearTimeout(timer);
      observer?.disconnect();
      document.removeEventListener('visibilitychange',check);
      if(error)reject(error);else resolve(value);
    };
    function check(){
      if(finished)return;
      try{
        const now=Date.now();
        if(now>=until){done(Error(saw?'The AI response did not stabilize within three minutes.':'No new AI response was detected within three minutes.'));return;}
        const busy=isBusy(config);
        if(busy)sawBusy=true;
        const current=responses(config);
        const fresh=current.nodes.filter(node=>!baselineNodes.has(node));
        let node=fresh.at(-1)||null;
        if(!node){
          const last=current.nodes.at(-1)||null;
          const lastText=responseText(last);
          if(last && current.nodes.length>before.nodes.length)node=last;
          else if(last && last===baselineLast && lastText && lastText!==baselineText)node=last;
        }
        const value=responseText(node);
        if(value){
          saw=true;
          if(!firstSeen)firstSeen=now;
          if(value!==latest || node!==latestNode){latest=value;latestNode=node;lastChange=now;}
          // Prefer the code block when rendered; fallback to the raw assistant text.
          const blocks=node.querySelectorAll('pre code, pre');
          let json='';
          for(const block of blocks){json=matchingJson(responseText(block),expected);if(json)break;}
          if(!json)json=matchingJson(value,expected);
          const stable=now-lastChange>=5000 && now-firstSeen>=5000;
          // A current-turn completion signal or observed transition out of streaming can finish
          // directly from a DOM mutation even when background timers are throttled.
          if(json && !busy && (completeTurn(config,node)||sawBusy||stable)){done(null,json);return;}
        }
        if(!saw && now-started>14000 && fieldText(input).trim()===String(prompt).trim()){
          done(Error('The prompt is still in the AI input; automatic send did not complete.'));return;
        }
        if(document.hidden && reveals<3 && now-lastReveal>=8000 && now-lastChange>=8000){
          reveals++;lastReveal=now;revealLatestTurn(config,latestNode);
        }
      }catch(error){done(error);}
    }
    function tick(){
      check();
      if(!finished)timer=setTimeout(tick,550);
    }
    // Unlike a polling-only loop, MutationObserver wakes immediately when the provider
    // streams text, changes the stop button, or mounts a completed response.
    observer=new MutationObserver(check);
    observer.observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,
      attributeFilter:['disabled','aria-disabled','aria-label','aria-hidden','data-testid','hidden','class','style']});
    document.addEventListener('visibilitychange',check);
    tick();
  });
}
function chooseInput(config) { return nodesFor(config,'input').nodes.at(-1) || null; }
function chooseSend(config,input) {
  const scope=input?.closest('form, input-area-v2, [data-composer-root], .input-area-container');
  if(scope){
    for(const selector of list(config,'send')){
      let local=[];try{local=[...scope.querySelectorAll(selector)];}catch{continue;}
      const enabled=local.filter(usable).find(el=>!el.disabled&&el.getAttribute('aria-disabled')!=='true');
      if(enabled)return enabled;
    }
  }
  const candidates=nodesFor(config,'send').nodes;
  return candidates.find(el=>!el.disabled&&el.getAttribute('aria-disabled')!=='true') || candidates[0] || null;
}
function isBusy(config) {
  return nodesFor(config,'stop').nodes.some(el=>!el.disabled&&el.getAttribute('aria-disabled')!=='true');
}
function fieldText(el) {
  if(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)return el.value;
  return String(el?.innerText || el?.textContent || '').replace(/\u00a0/g,' ');
}
function nativeSetValue(el,message) {
  const proto=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
  const setter=Object.getOwnPropertyDescriptor(proto,'value')?.set;
  if(setter)setter.call(el,message);else el.value=message;
  el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:message}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
}
function selectAll(el){
  el.focus();const selection=getSelection(),range=document.createRange();
  range.selectNodeContents(el);selection.removeAllRanges();selection.addRange(range);
}
function insertLinewise(el,message){
  selectAll(el);
  const lines=String(message).replace(/\r\n/g,'\n').split('\n');
  for(let i=0;i<lines.length;i++){
    if(i){let ok=false;try{ok=document.execCommand('insertLineBreak',false);}catch{}if(!ok)try{document.execCommand('insertParagraph',false);}catch{}}
    if(lines[i])try{document.execCommand('insertText',false,lines[i]);}catch{return false;}
  }
  return true;
}
function fill(el,message){
  if(!el)throw Error('Message field not found in the selected AI tab.');
  el.focus();
  if(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement){nativeSetValue(el,message);return;}
  if(!(el.isContentEditable||el.getAttribute('contenteditable')==='true'))throw Error('The detected AI input is not editable.');
  selectAll(el);
  let ok=false;try{ok=document.execCommand('insertText',false,message);}catch{}
  if(!ok)ok=insertLinewise(el,message);
  if(!ok)throw Error('The AI editor refused the prompt text.');
  el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:null}));
}

async function perform(prompt) {
  if(active)throw Error('This AI tab is already processing a request.');
  active=true;
  const config=profile();
  try {
    const before=responses(config);
    const baselineNodes=new Set(before.nodes);
    const baselineLast=before.nodes.at(-1) || null;
    const baselineText=responseText(baselineLast);

    const input=chooseInput(config);
    fill(input,prompt);
    await sleep(500);

    let button=chooseSend(config,input);
    const buttonDeadline=Date.now()+7000;
    while((!button||button.disabled||button.getAttribute('aria-disabled')==='true')&&Date.now()<buttonDeadline){
      await sleep(250);button=chooseSend(config,input);
    }
    if(!button)throw Error('Send button not found in the selected AI tab.');
    if(button.disabled||button.getAttribute('aria-disabled')==='true')throw Error('The AI site did not enable its send button.');

    button.click();
    return await waitForReply(config,prompt,before,input,baselineNodes,baselineLast,baselineText);
  } finally { active=false; }
}

chrome.runtime.onMessage.addListener((message,_sender,reply)=>{
  if(message?.namespace!=='asb-json-relay')return;
  if(message.action==='PING'){reply({ok:true,provider:profile().id});return;}
  if(message.action==='RUN'){
    perform(String(message.prompt||'')).then(response=>reply({ok:true,response})).catch(error=>reply({ok:false,error:String(error?.message||error)}));
    return true;
  }
});
})();