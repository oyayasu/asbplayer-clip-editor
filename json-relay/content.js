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
      'textarea#prompt-textarea', 'textarea#mobile-composer-prompt',
      'form div[contenteditable="true"][role="textbox"]',
      'textarea[name="prompt"]'
    ],
    send: '[data-composer-submit],#composer-submit-button,[data-testid="send-button"],[data-testid="composer-submit-button"]',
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
    stop: ['button[data-testid="stop-button"]','button[aria-label="Stop generating"]','button[aria-label="Stop streaming" i]','button[aria-label="Interromper geração" i]','button[aria-label="Parar de gerar" i]'],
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
    send: 'button.send-button,[data-test-id="send-button"],[data-testid="send-button"]',
    reply: [
      'model-response message-content','message-content',
      'model-response .response-content','model-response .model-response-text','model-response','[data-test-id="model-response"]'
    ],
    stop: ['button[aria-label="Parar resposta" i]','button[aria-label="Interromper resposta" i]','button[aria-label*="Stop response" i]','button[aria-label="Stop streaming" i]','button[aria-label="Interromper geração" i]','button[aria-label="Parar de gerar" i]'],
    complete: ['button[aria-label="Copiar" i]','button[aria-label*="copy response" i]', 'button[aria-label*="copiar resposta" i]', 'copy-button button']
  }
};
const GENERIC = {
  input:['textarea[placeholder]','div[contenteditable="true"][role="textbox"]','[role="textbox"][contenteditable="true"]','div[contenteditable="true"]','textarea'],
  send: '[data-testid="send-button"]',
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
  if (!node || !node.isConnected || node.closest('[aria-hidden="true"],[hidden],[inert]')) return false;
  if (typeof node.checkVisibility === 'function' && !node.checkVisibility({visibilityProperty:true})) return false;
  const style = getComputedStyle(node);
  return style.display !== 'none' && style.visibility !== 'hidden';
}
function list(config, field) {
  return [...(config[field] || []), ...(config.id === 'generic' ? [] : GENERIC[field] || [])];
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
// Gemini may keep a complete code block mounted alongside a viewport-sized rendering.
// Only a whole JSON object bearing this request's final receipt can select such a copy.
function geminiCode(turn,requestId){
  const copies=new Set();
  for(const node of turn.querySelectorAll('message-content pre,message-content code-block code')){
    if(node.closest('model-thoughts,button,'+userSelector))continue;
    const raw=node.textContent.trim();
    if(!raw.includes(requestId))continue;
    try{
      const object=JSON.parse(raw);
      if(object?._asbReceipt===requestId && Object.keys(object).at(-1)==='_asbReceipt')copies.add(raw);
    }catch{/* A virtualized or streaming fragment cannot establish ownership. */}
  }
  if(copies.size>1)throw Error('Multiple different Gemini code blocks have the current receipt. Review the response.');
  return copies.values().next().value;
}
// Per-Fill measurements. Never retain node text, attributes, hrefs or selectors in the report.
function geminiObservation(){
  let submitted,mutated,historyMutation,lastHidden='',beforeVisible='',ended='',anchor=null;
  const m={turns:0,eligible:0,user:'unseen',chars:0,codeGap:false,receipt:'unseen',stop:false,turnDone:false,
    collection:'preparing',scrollAttempts:0,scrollMoves:0,scrollEvents:0,visibilityChanges:0};
  function viewport(){
    const history=anchor?.closest('infinite-scroller') || document.querySelector('infinite-scroller');
    // The measured scroll owner can differ from the tag that wraps the message history.
    for(let el=anchor?.parentElement || history;el && el!==document.body;el=el.parentElement){
      if(el.scrollHeight>el.clientHeight && /(scroll|auto|overlay)/.test(getComputedStyle(el).overflowY))
        return {node:el,kind:el===history?'history':'ancestor'};
    }
    if(history)return {node:history,kind:'history'};
    return {node:document.scrollingElement,kind:document.scrollingElement?'document':'none'};
  }
  function snapshot(){
    if(ended)return ended;
    const now=Date.now(),age=t=>t===undefined?'none':String(Math.max(0,now-t));
    const {node,kind}=viewport();
    const current=Object.entries({...m,submittedMs:age(submitted),mutationAgeMs:age(mutated),historyMutationAgeMs:age(historyMutation),
      visibility:document.visibilityState,focus:document.hasFocus(),viewport:kind,top:Math.round(node?.scrollTop||0),
      height:node?.clientHeight||0,contentHeight:node?.scrollHeight||0}).map(([k,v])=>k+'='+v).join(' ');
    if(document.hidden)lastHidden=current;
    return beforeVisible?current+'\nbeforeVisible '+beforeVisible:current;
  }
  return {m,snapshot,visibility(){m.visibilityChanges++;if(!document.hidden && lastHidden && !beforeVisible)beforeVisible=lastHidden;},setAnchor(el){anchor=el;},submit(){submitted=Date.now();m.collection='awaiting-ack';},
    mutation(records){
      mutated=Date.now();
      if(records.some(record=>{
        const el=record.target.nodeType===Node.ELEMENT_NODE?record.target:record.target.parentElement;
        return el?.closest('infinite-scroller,model-response,message-content,user-query');
      }))historyMutation=mutated;
    },
    scroll(event){
      if(event.target===document || (event.target instanceof Element && (event.target.contains(anchor)||anchor?.contains(event.target))))m.scrollEvents++;
    },
    finish(){ended=snapshot();anchor=null;},
  };
}
function revealGeminiTurn(user,observation){
  // Only move the conversation viewport containing our submitted user turn while
  // the tab is hidden. Never activate the tab, scroll the page or touch another chat.
  const history=user.closest('infinite-scroller');
  for(const viewport of [history,history?.closest('.chat-history-scroll-container')]){
    if(!viewport || viewport.scrollHeight<=viewport.clientHeight)continue;
    if(viewport.scrollHeight-viewport.clientHeight-viewport.scrollTop>1){
      const previous=viewport.scrollTop;
      observation.m.scrollAttempts++;
      viewport.scrollTop=viewport.scrollHeight;
      if(viewport.scrollTop!==previous)observation.m.scrollMoves++;
      // Hidden documents may postpone native scroll notifications until another
      // rendering opportunity. Notify the viewport listener about the actual move.
      viewport.dispatchEvent(new Event('scroll'));
      return true;
    }
    break;
  }
}
function receiptOf(text){
  // The transport marker is only evidence of ownership/completion. Study validation belongs to the editor.
  if(!text.includes('"_asbReceipt"'))return;
  const start=text.indexOf('{'),end=text.lastIndexOf('}');
  if(start<0 || end<start)return;
  try{
    const obj=JSON.parse(text.slice(start,end+1));
    return {id:obj._asbReceipt,last:Object.keys(obj).at(-1)==='_asbReceipt'};
  }catch{return;}
}
// Keep conversation IDs in this document only. Diagnostics use route shapes.
function chatRoute(path) {
  const normalized=path.replace(/\/+$/,'');
  if(!normalized || normalized==='/app')return {kind:'home'};
  const direct=/^\/(?:c|uc)\/([^/]+)$/.exec(normalized);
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

const composerScope='form,[data-composer-root],[data-testid="composer"],input-area-v2,.input-area-container,input-container';
const editing='textarea,[contenteditable="true"],[contenteditable="plaintext-only"]';
function owner(input){
  return input.form || input.closest(composerScope);
}
function chooseInput(config){
  if(Array.from(document.querySelectorAll('dialog[open],[aria-modal="true"]')).some(usable))return null;
  for(const selector of list(config,'input')){
    const eligible=Array.from(document.querySelectorAll(selector)).filter(el=>
      el.matches(editing) && usable(el) && !el.disabled && !el.readOnly &&
      !el.closest('[role="search"],[role="dialog"],dialog,nav,aside,'+userSelector+','+authorSelector));
    const candidates=eligible.filter(el=>config.input.includes(selector) ||
      el.closest('[data-composer-root],[data-testid="composer"],input-area-v2,.input-area-container') ||
      (owner(el) && submission(config,el).semantic));
    if(candidates.length===1)return candidates[0];
    if(candidates.includes(document.activeElement))return document.activeElement;
    if(candidates.length>1)return null;
  }
  return null;
}
const sendName=/^(?:send(?: (?:a |the )?(?:message|prompt|request))?|enviar(?: (?:mensagem|mensaje|solicitud))?|envoyer(?: le message)?|senden|invia|送信(?:する)?|メッセージを送信|发送|傳送)(?:\s*[(（].*[)）])?$/iu;
const otherAction=/voice|dictat|microphone|ditar|voz|stop|parar|interromper|cancel|share|compartilh|attach|upload|audio|音声|停止/i;
function submission(config,input){
  const form=input.form || input.closest('form');
  const scope=owner(input);
  const controls=new Set(scope?.querySelectorAll('button,input[type="submit"],[role="button"]') || []);
  if(form)for(const el of form.elements)if(el.matches('button,input[type="submit"]'))controls.add(el);
  const choices=[];
  for(const el of controls){
    if(!usable(el) || el.closest('[role="menu"],[role="dialog"],nav,aside') || (el.form && el.form!==form))continue;
    const name=(el.getAttribute('aria-label') || el.title || el.textContent || '').trim();
    if(otherAction.test(name) || el.matches('[aria-haspopup="menu"]'))continue;
    const semantic=el.matches(config.send) || sendName.test(name);
    const native=!!form && el.form===form && el.getAttribute('type')==='submit';
    if(semantic || native)choices.push({el,kind:semantic?'send-control':'form-button',semantic});
  }
  const enabled=choices.filter(({el})=>!el.matches(':disabled,[aria-disabled="true"]'));
  const preferred=enabled.filter(choice=>choice.semantic);
  const best=preferred.length?preferred:enabled;
  return {semantic:choices.some(choice=>choice.semantic),button:best.length===1?best[0].el:null,kind:best.length===1?best[0].kind:
    best.length>1?'ambiguous':choices.length?'disabled':'absent'};
}
function sameText(a,b){
  const normalize=v=>v.replace(/\r\n?/g,'\n').replace(/\n+/g,'\n').replace(/\u00a0/g,' ').trim();
  return normalize(a)===normalize(b);
}
function composerKind(el){
  return el instanceof HTMLTextAreaElement?'textarea':'contenteditable';
}
async function prepare(config,prompt,diagnostic){
  const started=Date.now(),path=location.pathname;
  let input,inserted,verifiedAt;
  const pause=()=>new Promise(resolve=>{
    const wake=()=>{clearTimeout(timer);checkNow=undefined;resolve();};
    const timer=setTimeout(wake,200);checkNow=wake;
  });
  try{
    while(Date.now()-started<12_000){
      if(location.pathname!==path)throw Error('The AI tab navigated before submission. Press Fill in the intended conversation.');
      if(isBusy(config))throw Error('Wait for the current AI response to finish before using Fill.');
      const current=chooseInput(config);
      if(!current){await pause();continue;}
      if(current!==input){
        if(input)diagnostic.remounts++;
        input=current;verifiedAt=undefined;
        diagnostic.composer=composerKind(input);
      }
      const value=fieldText(input);
      if(!sameText(value,prompt)){
        if(value.trim()){
          diagnostic.insertion=inserted===input?'changed':'draft-protected';
          throw Error(inserted===input?'The prompt changed before submission. The composer was left intact.':'The AI composer already contains a draft. Save or clear it, then press Fill.');
        }
        if(inserted===input){diagnostic.insertion='cleared';throw Error('The AI editor cleared the prompt before submission.');}
        diagnostic.stage='insertion';
        diagnostic.insertion='attempted';
        inserted=input;fill(input,prompt);
        await pause();continue;
      }
      verifiedAt??=Date.now();
      diagnostic.insertion='verified';diagnostic.stage='submission';
      const {button,kind}=submission(config,input);
      diagnostic.control=kind;
      if(button)return {input,method:kind,dispatch:()=>{
        if(submission(config,input).button!==button)throw Error('The send control changed before submission. Press Fill to retry.');
        button.click();
      }};
      // Enter is delegated to this provider's composer handler. Never retry an ambiguous dispatch.
      if(kind==='absent' && Date.now()-verifiedAt>=3000 && config.input.some(sel=>input.matches(sel))){
        return {input,method:'composer-enter',dispatch:()=>{
          input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));
          input.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));
        }};
      }
      await pause();
    }
    throw Error(!input?'No editable message composer was found in the selected AI conversation.':
      diagnostic.control==='disabled'?'The AI site kept its send control disabled.':
      'No unambiguous submission control became available in the message composer.');
  }catch(error){
    // No dispatch has happened. Remove only our exact text, still in the same live editor.
    if(inserted && inserted===chooseInput(config) && sameText(fieldText(inserted),prompt)){
      try{fill(inserted,'',prompt);}catch{/* Keep the text available if the editor refused the cleanup. */}
    }
    throw error;
  }finally{checkNow=undefined;}
}
function isBusy(config) {
  return Array.from(document.querySelectorAll(config.stop.join(','))).some(el=>usable(el) && !el.matches(':disabled,[aria-disabled="true"]'));
}
function isComplete(config,node) {
  const turn=turnOf(node);
  const finished='[data-message-status="complete"],[data-message-status="finished"]';
  if(turn.matches(finished)||turn.querySelector(finished))return true;
  return config.complete.some(selector=>Array.from(turn.querySelectorAll(selector)).some(usable));
}
function onlyChatGPTSuggestion(el) {
  // ProseMirror renders unaccepted completions inside the editable DOM but
  // outside its document. A mention or an arbitrary locked span can be a draft.
  const hints='.ProseMirror-widget,[contenteditable="false"][aria-hidden="true"],'+
    '[contenteditable="false"]:has(kbd),[contenteditable="false"][data-ghost-text]';
  if(!el.querySelector(hints) || el.querySelector('[contenteditable="true"],[contenteditable="plaintext-only"]'))return false;
  const copy=el.cloneNode(true);
  copy.querySelectorAll(hints).forEach(node=>node.remove());
  return !copy.textContent.replace(/\u200b/g,'').trim() &&
    !copy.querySelector('[contenteditable="false"],img:not(.ProseMirror-separator)');
}
function fieldText(el) {
  if(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)return el.value;
  const text=String(el?.innerText || el?.textContent || '').replace(/\u00a0/g,' ');
  // Only classify an otherwise empty composer. Keep the original multiline
  // text for prompt verification and never match the wording of a suggestion.
  if(text.trim() && profile().id==='chatgpt' && onlyChatGPTSuggestion(el))return '';
  return text;
}
function nativeSetValue(el,message) {
  const proto=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
  const setter=Object.getOwnPropertyDescriptor(proto,'value')?.set;
  if(setter)setter.call(el,message);else el.value=message;
  el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:message}));
  el.dispatchEvent(new Event('change',{bubbles:true}));
}
function selectAll(el){
  const selection=getSelection(),range=document.createRange();
  range.selectNodeContents(el);selection.removeAllRanges();selection.addRange(range);
}
function fill(el,message,expected=''){
  if(el instanceof HTMLTextAreaElement){nativeSetValue(el,message);return;}
  el.focus({preventScroll:true});
  if(profile().id==='chatgpt' && (!el.isConnected || !sameText(fieldText(el),expected)))
    throw Error('The composer changed on focus. Check the draft before pressing Fill again.');
  selectAll(el);
  // Use the editor's normal editing transaction so controlled editors update their model.
  try{document.execCommand(message?'insertText':'delete',false,message);}catch{}
  if(!message || !el.isConnected || sameText(fieldText(el),message))return;
  if(!fieldText(el).trim() && typeof DataTransfer==='function'){
    const data=new DataTransfer();data.setData('text/plain',message);
    el.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:data}));
  }
}
async function perform(prompt,requestId,diagnostic,gemini) {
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
    const {input,dispatch,method}=await prepare(config,prompt,diagnostic);
    // Recheck after the async handoff; another render or a keystroke can replace our target.
    if(input!==chooseInput(config) || !sameText(fieldText(input),prompt))
      throw Error('The composer changed just before submission. Press Fill to retry.');

    const initialPath=location.pathname;
    let path=initialPath;
    let route=chatRoute(path);
    let thread=route.thread, scope=route.scope;
    let transitions=0, routeError='';
    const started=Date.now();
    let latest='', changed=started, evidence='', saw=false, sawBusy=false, turnKey='', candidate;
    let wake, timer, waitingForHydration=false;
    const signal=()=>{if(wake){const resolve=wake;wake=undefined;clearTimeout(timer);resolve();}};
    let scheduled;
    const observer=new MutationObserver(records=>{
      if(gemini){gemini.mutation(records);signal();return;}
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
      diagnostic.route=route.kind+'>'+next.kind+(allowed?' accepted':' rejected');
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
    const visibility=()=>{gemini.visibility();signal();};
    if(gemini){
      document.addEventListener('visibilitychange',visibility);
      document.addEventListener('scroll',gemini.scroll,true);
    }
    try{
      diagnostic.method=method;diagnostic.stage='confirmation';diagnostic.ack='unconfirmed';
      gemini?.submit();
      dispatch();
      function confirm(reason){
        if(diagnostic.ack!=='unconfirmed')return;
        diagnostic.ack=reason;diagnostic.stage='response';
        void chrome.runtime.sendMessage({action:'ASB_RELAY_SENT',requestId}).catch(()=>{diagnostic.messaging='progress-unavailable';});
      }
      while(Date.now()-started<12*60_000){
        observePath();
        if(routeError)throw Error(routeError);
        const needsCorrelation=config.id==='chatgpt' && transitions>0;
        const streaming=isBusy(config);
        const users=Array.from(document.querySelectorAll(userSelector));
        const latestUser=users.at(-1);
        const ourPrompt=latestUser?.textContent?.includes(requestId);
        if(ourPrompt)confirm('user-turn');
        if(streaming && (!needsCorrelation || ourPrompt)){
          sawBusy=true;
          if(!fieldText(input).trim())confirm('cleared-and-generating');
        }
        if(streaming)diagnostic.generation='streaming';
        const otherUser=latestUser && !ourPrompt && !userNodes.has(latestUser) && !userTexts.has(latestUser.textContent);
        const superseded=latestUser && !ourPrompt && users.some(node=>node.textContent.includes(requestId));
        if(superseded || (otherUser && !needsCorrelation))
          throw Error('Another user turn appeared after submission. The response was not imported.');
        // A partially hydrated history may omit our user turn. Only the matching
        // receipt can then establish ownership, and it must follow visible users.
        const afterUser=turn=>!latestUser || (!ourPrompt && !needsCorrelation) ||
          !!(latestUser.compareDocumentPosition(turn)&Node.DOCUMENT_POSITION_FOLLOWING);
        const fresh=[];
        const turns=responses(config);
        if(gemini){
          gemini.setAnchor(ourPrompt?latestUser:null);
          Object.assign(gemini.m,{turns:turns.length,eligible:0,chars:0,receipt:'unseen',codeGap:false,
            user:ourPrompt?'matched':latestUser?'other':'unmounted',stop:streaming,turnDone:false,collection:'awaiting-turn'});
        }
        for(const turn of turns){
          const id=messageId(turn);
          if(!afterUser(turn))continue;
          const existing=baselineNodes.has(turn)||previousIds.has(id);
          // A provider may reuse even the original message element. Only the new receipt
          // can establish ownership of content in a baseline turn.
          // A virtualized Gemini history can recycle any baseline element. Require the
          // complete current receipt below before it becomes eligible for import.
          if(existing && turn!==before.at(-1) && (!gemini || !turn.textContent.includes(requestId)))continue;
          if(gemini)gemini.m.eligible++;
          const value=(config.id==='gemini' && geminiCode(turn,requestId)) || responseText(turn);
          if(gemini){
            gemini.m.chars=Math.max(gemini.m.chars,value.length);
            gemini.m.collection=value?'checking-ownership':'awaiting-text';
            gemini.m.codeGap ||= !!turn.querySelector('.cm-gap');
            gemini.m.turnDone ||= isComplete(config,turn);
          }
          if(!value || previousTexts.has(value) && !ourPrompt)continue;
          const marker=receiptOf(value);
          if(gemini && value.includes('"_asbReceipt"'))gemini.m.receipt=marker?.id===requestId?'matched':marker?.id?'different':'partial';
          if(marker?.id!==undefined && marker.id!==requestId)continue;
          const receipt=marker?.id===requestId && marker.last;
          if(needsCorrelation && !receipt && (!ourPrompt || previousTexts.has(value) || value.includes('"_asbReceipt"')))continue;
          if(value.includes('"_asbReceipt"') && !value.includes(requestId))continue;
          if(!existing||receipt)fresh.push({turn,id,value,receipt});
        }
        if(config.id==='gemini' && document.hidden && ourPrompt && !fresh.some(reply=>reply.receipt))
          waitingForHydration=revealGeminiTurn(latestUser,gemini) || waitingForHydration;
        if(!fresh.length){
          // Unknown provider layout: the complete, unguessable receipt can identify a reply even
          // when no recognized author container exists. Never scrape an uncorrelated page-wide answer.
          const candidates=document.querySelectorAll('main pre,main .markdown,main .cm-content,main section[aria-label="DIL content"],[role="main"] pre');
          for(const n of candidates){
            if(n.closest(userSelector+',form,[contenteditable="true"]') || !n.textContent.includes(requestId))continue;
            const turn=turnOf(n);
            const value=responseText(turn);
            if(!afterUser(turn))continue;
            const marker=receiptOf(value);
            if(marker?.id===requestId && marker.last && !fresh.some(v=>v.value===value))fresh.push({turn,id:requestId,value,receipt:true});
          }
        }
        if(fresh.length>1)throw Error('Multiple assistant responses appeared after submission. Use Paste JSON for the intended response.');
        if(fresh.length){
          const {turn,id,value,receipt}=fresh[0];
          confirm(receipt?'reply-receipt':'assistant-turn');
          diagnostic.response=receipt?'matched-receipt':'assistant-turn';
          if(candidate && candidate!==turn && turnKey && id && turnKey!==id)
            throw Error('Assistant response identity changed after submission. Use Paste JSON.');
          candidate=turn;turnKey=id||turnKey;saw=true;
          if(value!==latest){latest=value;changed=Date.now();}
          const inFlight=streaming || turn.closest('[aria-busy="true"],[data-is-streaming="true"]') ||
              !!turn.querySelector('[aria-busy="true"],[data-is-streaming="true"],[data-message-status="streaming"]');
          if(inFlight)sawBusy=true;
          evidence=isComplete(config,turn)?'turn-action':receipt?'request-receipt':sawBusy?'generation-ended':'';
          diagnostic.completion=inFlight?'streaming':evidence||'unconfirmed';
          // A mounted footer can precede hydration of a virtualized code body.
          // Keep observing incomplete JSON in Gemini even when its turn actions exist.
          const needsFullCode=config.id==='gemini' && (waitingForHydration || turn.querySelector('.cm-gap'));
          if(gemini){
            const anchored=ourPrompt?latestUser:turn;
            gemini.setAnchor(anchored);
            Object.assign(gemini.m,{chars:value.length,collection:inFlight?'streaming':
              needsFullCode && !receipt?'awaiting-full-code':evidence?'settling':'awaiting-completion'});
            if(receipt)gemini.m.receipt='matched';
          }
          if(!inFlight && (!needsFullCode || receipt) && evidence && Date.now()-changed>=2000){
            if(gemini)gemini.m.collection='collected';
            diagnostic.stage='collected';diagnostic.extraction='delivered';
            console.info('[ASB relay]',requestId.slice(0,8),config.id,'response collected',evidence);
            return latest;
          }
        }
        if(diagnostic.ack==='unconfirmed' && Date.now()-started>14000 && usable(input) && sameText(fieldText(input),prompt))
          throw Error('Submission was not confirmed. The prompt is still in the composer. No second submission was attempted.');
        await nextChange();
      }
      const stage=saw?'Assistant response detected; completion unconfirmed.':diagnostic.ack==='unconfirmed'?
        'Submission could not be confirmed.':'Prompt submitted; no matching assistant response detected.';
      throw Error(stage+' Visible tab: '+!document.hidden+'. Generation indicator seen: '+sawBusy+'.');
    }finally{
      if(gemini){
        document.removeEventListener('visibilitychange',visibility);
        document.removeEventListener('scroll',gemini.scroll,true);
      }
      globalThis.navigation?.removeEventListener('currententrychange',observePath);
      checkNow=undefined;observer.disconnect();clearTimeout(scheduled);clearTimeout(timer);wake=undefined;
    }
  } finally { gemini?.finish();active=false; }
}

function report(current,message){
  const result=current.result || {ok:true,pending:true};
  if(!message.includeDiagnostics)return result;
  const summary=Object.entries(current.diagnostic).map(([k,v])=>k+'='+v).join(' ');
  return {...result,diagnostics:current.gemini?summary+'\n'+current.gemini.snapshot():summary};
}
let job;
chrome.runtime.onMessage.addListener((message,_sender,reply)=>{
  if(message?.namespace!=='asb-json-relay')return;
  if(message.action==='PING'){reply({ok:true,provider:profile().id,composer:!!chooseInput(profile()),busy:active});return;}
  const id=message.requestId;
  if(!id || typeof id!=='string')return;
  if(message.action==='STATUS'){
    // A message from the editor is also a clock tick when a hidden tab throttles timers.
    if(job?.id===id)checkNow?.();
    reply(job?.id===id ? report(job,message) : {ok:false,error:'Response delivery interrupted: the AI document or request changed.'});
    return;
  }
  if(message.action==='RUN'){
    if(job?.id===id){reply(report(job,message));return;}
    if(active){reply({ok:false,error:'This AI tab is processing another request.'});return;}
    const current={id,result:null,diagnostic:{provider:profile().id,request:id.slice(0,8).replace(/[^a-z0-9-]/gi,'_'),
      stage:'composer',composer:'missing',remounts:0,insertion:'pending',control:'unknown',method:'none',ack:'none',
      route:'unchanged',generation:'idle',response:'none',completion:'none',extraction:'pending',messaging:'connected'}};

    if(profile().id==='gemini')current.gemini=geminiObservation();
    job=current;
    const prompt='For this request, append "_asbReceipt": "'+id+'" as the LAST top-level property in your completed JSON object.\n'+String(message.prompt||'');
    perform(prompt,id,current.diagnostic,current.gemini).then(response=>{current.result={ok:true,response};},
      error=>{current.result={ok:false,error:'['+profile().id+' '+id.slice(0,8)+'] '+error.message};})
      .finally(()=>setTimeout(()=>{if(job===current)job=undefined;},120000));
    reply(report(current,message));
  }
});
})();
