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
      '[data-role="assistant"] .markdown','.agent-turn .markdown',
      '[data-turn="assistant"]','[data-role="assistant"]','[data-testid="assistant-message"]',
      '[data-content-search-unit-key$=":assistant"]'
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
      'model-response .response-content','model-response .model-response-text','model-response','[data-test-id="model-response"]'
    ],
    stop: ['button[aria-label*="Stop response" i]','button[aria-label*="Stop" i]','button[aria-label*="Interromper" i]'],
    complete: ['button[aria-label*="copy response" i]', 'button[aria-label*="copiar resposta" i]', 'copy-button button']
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
let checkNow;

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
const userSelector='user-query,[data-message-author-role="user"],[data-turn="user"],[data-role="user"],[data-content-search-unit-key$=":user"]';
const turnSelector='[data-turn="assistant"],article,[data-testid^="conversation-turn-"],model-response,[data-test-id="model-response"]';
const authorSelector='[data-message-author-role="assistant"],[data-role="assistant"],[data-testid="assistant-message"],[data-content-search-unit-key$=":assistant"]';
function turnOf(node) {
  return node.closest(turnSelector) || node.closest(authorSelector) || node;
}
function responses(config) {
  const turns=new Set();
  for(const node of document.querySelectorAll(config.reply.join(','))){
    if(!node.closest(userSelector))turns.add(turnOf(node));
  }
  return Array.from(turns).filter(turn=>!Array.from(turns).some(other=>other!==turn && other.contains(turn)));
}
function messageId(turn) {
  return turn.getAttribute('data-message-id') || turn.querySelector('[data-message-id]')?.getAttribute('data-message-id') ||
      turn.getAttribute('data-turn-id') || turn.id;
}
function responseText(turn) {
  // Providers may mount a reasoning pane, toolbar, and final Markdown as siblings.
  const bodyNodes=Array.from(turn.querySelectorAll('message-content,[data-markdown-text-style="assistant-message"],.markdown,.response-content,.model-response-text'));
  const leaves=bodyNodes.filter(n=>!bodyNodes.some(other=>other!==n && n.contains(other)));
  const sources=leaves.length?leaves:[turn];
  const pieces=sources.map(n=>{
    const copy=n.cloneNode(true);
    copy.querySelectorAll('button,[role="button"],[aria-hidden="true"],[hidden],script,style,model-thoughts').forEach(el=>el.remove());
    const candidates=Array.from(copy.querySelectorAll('pre,code-block code,.cm-content[contenteditable="false"],.cm-content[role="textbox"]'));
    const codes=candidates.filter(n=>!candidates.some(other=>other!==n && n.contains(other)));
    if(codes.length===1){
      const lines=codes[0].querySelectorAll('.cm-line');
      const raw=lines.length?Array.from(lines,n=>n.textContent).join('\n'):codes[0].textContent;
      (codes[0].closest('pre,code-block')||codes[0]).remove();
      if(!/[{}]/.test(copy.textContent))return raw;
    }
    copy.querySelectorAll('br').forEach(el=>el.replaceWith('\n'));
    copy.querySelectorAll('p,pre,div').forEach(el=>el.append('\n'));
    return copy.textContent;
  }).filter(v=>v.trim());
  const objects=pieces.filter(v=>/[{}]/.test(v));
  // Parallel accessible/mobile copies of a full object belong to the same turn.
  if(objects.length>1 && objects.every(v=>v.trim()===objects[0].trim()))return objects[0].trim();
  return (objects.length?objects:pieces).join('\n').trim();
}
function hasReceipt(text,id){
  // A request-specific acknowledgement is useful when the site exposes no end-of-turn UI.
  if(!text.includes(id))return false;
  try {
    const value=JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi,''));
    return Object.keys(value).at(-1)==='_asbReceipt' && value._asbReceipt===id;
  }catch{return false;}
}
// Keep conversation IDs in this document only. Diagnostics use route shapes.
function chatRoute(path) {
  const normalized=path.replace(/\/+$/,'');
  if(!normalized || normalized==='/app')return {kind:'home'};
  const direct=/^\/c\/([^/]+)$/.exec(normalized);
  if(direct)return {kind:'conversation',thread:direct[1]};
  const scoped=/^\/g\/(g-[^/]+)(?:\/project|\/c\/([^/]+))?$/.exec(normalized);
  if(!scoped)return {kind:'other'};
  // Projects and custom GPTs may gain or lose their display slug on canonicalization.
  const segment=scoped[1];
  const scopePattern=segment.startsWith('g-p-')
    ? /^g-p-(?:[a-f\d]{32}|[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12})(?=-|$)/i
    : /^g-[a-z\d]+(?=-|$)/i;
  const scope=scopePattern.exec(segment)?.[0] || segment;
  return {kind:scoped[2]?'scoped-conversation':'scoped-home',scope,thread:scoped[2]};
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
function isComplete(config,node) {
  const turn=turnOf(node);
  const finished='[data-message-status="complete"],[data-message-status="finished"]';
  if(turn.matches(finished)||turn.querySelector(finished))return true;
  return config.complete.some(selector=>Array.from(turn.querySelectorAll(selector)).some(usable));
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

async function perform(prompt,requestId) {
  if(active)throw Error('This AI tab is already processing a request.');
  active=true;
  const config=profile();
  try {
    if(isBusy(config))throw Error('Wait for the current AI response to finish before using Fill.');
    const before=responses(config);
    const userNodes=new Set(document.querySelectorAll(userSelector));
    const userTexts=new Set(Array.from(userNodes,n=>n.textContent));
    const baselineNodes=new Set(before);
    const previousTexts=new Set(before.map(responseText).filter(Boolean));
    const previousIds=new Set(before.map(messageId).filter(Boolean));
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

    const initialPath=location.pathname;
    let path=initialPath;
    let route=chatRoute(path);
    let thread=route.thread, scope=route.scope;
    let transitions=0, routeError='';
    const started=Date.now();
    let latest='', changed=started, evidence='', saw=false, sawBusy=false, turnKey='', candidate;
    let wake, timer;
    const signal=()=>{if(wake){const resolve=wake;wake=undefined;clearTimeout(timer);resolve();}};
    let scheduled;
    const observer=new MutationObserver(()=>{
      if(!scheduled)scheduled=setTimeout(()=>{scheduled=undefined;signal();},120);
    });
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeFilter:['aria-busy','aria-label','data-is-streaming','data-message-status','data-testid','class']});
    checkNow=signal;
    const nextChange=()=>new Promise(resolve=>{wake=resolve;timer=setTimeout(signal,1000);});
    const observePath=(event)=>{
      const nextPath=location.pathname;
      if(path===nextPath || routeError)return;
      const next=chatRoute(nextPath);
      const allowed=config.id==='chatgpt'
        ? event?.navigationType!=='traverse' && route.kind!=='other' && next.kind!=='other' &&
          (!thread || next.thread===thread) &&
          (!scope || !next.scope || scope===next.scope)
        : path===initialPath && ['/','/app','/app/'].includes(initialPath);
      transitions++;
      console.info('[ASB relay]',requestId.slice(0,8),config.id,'route',transitions,route.kind,next.kind,
        allowed?'observing':'rejected');
      if(!allowed)routeError='Conversation changed after submission. Retry from the current conversation.';
      path=nextPath;
      route=next;
      thread=thread || next.thread;
      scope=scope || next.scope;
      if(config.id==='chatgpt'){
        // Re-establish ownership and completion on the destination DOM.
        latest='';candidate=undefined;turnKey='';sawBusy=false;saw=false;
      }
      signal();
    };
    // An SPA can replace several history entries between observer/poll ticks.
    globalThis.navigation?.addEventListener('currententrychange',observePath);
    try{
      button.click();
      if(requestId)void chrome.runtime.sendMessage({action:'ASB_RELAY_SENT',requestId}).catch(()=>{});
      while(Date.now()-started<12*60_000){
        observePath();
        if(routeError)throw Error(routeError);
        const needsCorrelation=config.id==='chatgpt' && transitions>0;
        const streaming=isBusy(config);
        const users=Array.from(document.querySelectorAll(userSelector));
        const latestUser=users.at(-1);
        const ourPrompt=latestUser?.textContent?.includes(requestId);
        if(streaming && (!needsCorrelation || ourPrompt))sawBusy=true;
        const otherUser=latestUser && !ourPrompt && !userNodes.has(latestUser) && !userTexts.has(latestUser.textContent);
        const superseded=latestUser && !ourPrompt && users.some(node=>node.textContent.includes(requestId));
        if(superseded || (otherUser && !needsCorrelation))
          throw Error('Another user turn appeared after submission. The response was not imported.');
        // A partially hydrated history may omit our user turn. Only the matching
        // receipt can then establish ownership, and it must follow visible users.
        const afterUser=turn=>!latestUser || (!ourPrompt && !needsCorrelation) ||
          !!(latestUser.compareDocumentPosition(turn)&Node.DOCUMENT_POSITION_FOLLOWING);
        const fresh=[];
        for(const turn of responses(config)){
          const id=messageId(turn);
          if(!afterUser(turn))continue;
          const existing=baselineNodes.has(turn)||previousIds.has(id);
          // A provider may reuse even the original message element. Only the new receipt
          // can establish ownership of content in a baseline turn.
          if(existing && turn!==before.at(-1))continue;
          const value=responseText(turn);
          if(!value || previousTexts.has(value) && !ourPrompt)continue;
          const receipt=hasReceipt(value,requestId);
          if(needsCorrelation && !receipt && (!ourPrompt || previousTexts.has(value) || value.includes('"_asbReceipt"')))continue;
          if(value.includes('"_asbReceipt"') && !value.includes(requestId))continue;
          if(!existing||receipt)fresh.push({turn,id,value,receipt});
        }
        if(!fresh.length){
          // Unknown provider layout: the complete, unguessable receipt can identify a reply even
          // when no recognized author container exists. Never scrape an uncorrelated page-wide answer.
          const candidates=document.querySelectorAll('main pre,main .markdown,main .cm-content,[role="main"] pre');
          for(const n of candidates){
            if(n.closest(userSelector+',form,[contenteditable="true"]') || !n.textContent.includes(requestId))continue;
            const turn=turnOf(n);
            const value=responseText(turn);
            if(!afterUser(turn))continue;
            if(hasReceipt(value,requestId) && !fresh.some(v=>v.value===value))fresh.push({turn,id:requestId,value,receipt:true});
          }
        }
        if(fresh.length>1)throw Error('Multiple assistant responses appeared after submission. Use Paste JSON for the intended response.');
        if(fresh.length){
          const {turn,id,value,receipt}=fresh[0];
          if(candidate && candidate!==turn && turnKey && id && turnKey!==id)
            throw Error('Assistant response identity changed after submission. Use Paste JSON.');
          candidate=turn;turnKey=id||turnKey;saw=true;
          if(value!==latest){latest=value;changed=Date.now();}
          const inFlight=streaming || turn.closest('[aria-busy="true"],[data-is-streaming="true"]') ||
              !!turn.querySelector('[aria-busy="true"],[data-is-streaming="true"],[data-message-status="streaming"]');
          if(inFlight)sawBusy=true;
          evidence=isComplete(config,turn)?'turn-action':receipt?'request-receipt':sawBusy?'generation-ended':'';
          if(!inFlight && evidence && Date.now()-changed>=2000){
            console.info('[ASB relay]',requestId.slice(0,8),config.id,'response collected',evidence);
            return latest;
          }
        }
        if(!saw && !ourPrompt && Date.now()-started>14000 && usable(input) && fieldText(input).trim()===prompt.trim())
          throw Error('Prompt remains in the composer. Submission was not confirmed.');
        await nextChange();
      }
      const stage=saw?'Assistant response detected; completion unconfirmed.':'Prompt submitted; no matching assistant response detected.';
      throw Error(stage+' Visible tab: '+!document.hidden+'. Generation indicator seen: '+sawBusy+'.');
    }finally{
      globalThis.navigation?.removeEventListener('currententrychange',observePath);
      checkNow=undefined;observer.disconnect();clearTimeout(scheduled);clearTimeout(timer);wake=undefined;
    }
  } finally { active=false; }
}

let job;
chrome.runtime.onMessage.addListener((message,_sender,reply)=>{
  if(message?.namespace!=='asb-json-relay')return;
  if(message.action==='PING'){reply({ok:true,provider:profile().id});return;}
  const id=message.requestId;
  if(!id || typeof id!=='string')return;
  if(message.action==='STATUS'){
    // A message from the editor is also a clock tick when a hidden tab throttles timers.
    if(job?.id===id)checkNow?.();
    reply(job?.id===id ? job.result||{ok:true,pending:true} : {ok:false,error:'Response delivery interrupted: the AI document or request changed.'});
    return;
  }
  if(message.action==='RUN'){
    if(job?.id===id){reply(job.result||{ok:true,pending:true});return;}
    if(active){reply({ok:false,error:'This AI tab is processing another request.'});return;}
    const current={id,result:null};
    job=current;
    const prompt='For this request, append "_asbReceipt": "'+id+'" as the LAST top-level property in your completed JSON object.\n'+String(message.prompt||'');
    perform(prompt,id).then(response=>{current.result={ok:true,response};},
      error=>{current.result={ok:false,error:'['+profile().id+' '+id.slice(0,8)+'] '+error.message};})
      .finally(()=>setTimeout(()=>{if(job===current)job=undefined;},120000));
    reply({ok:true,pending:true});
  }
});
})();
