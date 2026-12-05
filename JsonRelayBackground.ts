// The editor keeps the ticket and only asks for STATUS after a RUN dispatch.
const HOSTS: Record<string,string[]> = {
 chatgpt:['chatgpt.com','chat.openai.com'],
 gemini:['gemini.google.com'],
};
function matchHost(url: string | undefined, provider: string): boolean {
 try {return (HOSTS[provider]||[]).includes(new URL(url||'').hostname);}catch{return false;}
}
function chatPage(url:string,provider:string){
 const path=new URL(url).pathname;
 return provider==='chatgpt' ? /^\/(?:$|(?:uc|c|g)\/)/.test(path) :
   /^\/(?:u\/\d+\/)?(?:app(?:\/|$)|$)/.test(path);
}
async function attach(tabId:number){
 const scriptingApi=(browser as any).scripting;
 if(scriptingApi?.executeScript){
  await scriptingApi.executeScript({target:{tabId},files:['json-relay/content.js']});
 }else{
  await browser.tabs.executeScript(tabId,{file:'/json-relay/content.js'});
 }
}
function readResult(tabId:number,requestId:string){
 return browser.tabs.sendMessage(tabId,{namespace:'asb-json-relay',action:'STATUS',requestId,includeDiagnostics:true});
}
const requests=new Map<string,{tabId:number;sent:boolean}>();
export function relaySent(id:string){ return requests.get(id)?.sent===true; }
export function initJsonRelay(): void {
 browser.runtime.onMessage.addListener((msg: any, sender: any, respond: (value: any)=>void) => {
  if(msg?.action==='ASB_RELAY_SENT'){
   const state=requests.get(msg.requestId);
   if(state && sender.tab?.id===state.tabId)state.sent=true;
   return false;
  }
  if(msg?.action==='ASB_RELAY_RESULT'){
   (async()=>{
    const tab=await browser.tabs.get(msg.tabId);
    if(!matchHost(tab.url,msg.provider))throw Error();
    if(msg.provider==='gemini'){
     if(tab.discarded)return {ok:false,tabState:'discarded',error:'The Gemini document was discarded during the request.'};
     if('frozen' in tab && tab.frozen===true)return {ok:true,pending:true,tabState:'frozen'};
     const result=await readResult(msg.tabId,msg.requestId);
     if(!result)throw Error('No status acknowledgement');
     return {...result,tabState:tab.active?'active-tab':'background-tab'};
    }
    return readResult(msg.tabId,msg.requestId);
   })().then(result=>{if(!result?.pending)requests.delete(msg.requestId);respond(result);},
     ()=>respond({ok:false,interrupted:true,diagnostics:'messaging=status-unavailable',error:'Response delivery interrupted. The AI tab may have closed or reloaded.'}));
   return true;
  }
  if(msg?.action!=='ASB_JSON_RELAY_RUN')return false;
  const provider=Object.hasOwn(HOSTS,String(msg.provider))?String(msg.provider):'unknown';
  const requestId=msg.requestId||crypto.randomUUID();
  let stage='tab-discovery';
  const report=()=> 'provider='+provider+' request='+String(requestId).slice(0,8).replace(/[^a-z0-9-]/gi,'_')+' stage='+stage;
  (async()=>{
   const prompt=String(msg.prompt||'');
   if(!HOSTS[provider] || !prompt.trim() || prompt.length>120000)return {ok:false,error:'Invalid AI provider or prompt.',diagnostics:report()};
   const existing=requests.get(requestId);
   if(existing)return {...await readResult(existing.tabId,requestId),tabId:existing.tabId,requestId};
   const tabs=(await browser.tabs.query({})).filter(t=>typeof t.id==='number' && matchHost(t.url,provider) && chatPage(t.url!,provider))
     .sort((a,b)=>Number(!!a.discarded)-Number(!!b.discarded) ||
        Number(b.windowId===sender.tab?.windowId)-Number(a.windowId===sender.tab?.windowId) ||
        (b.lastAccessed??0)-(a.lastAccessed??0));
   if(!tabs.length)return {ok:false,error:'Open a '+provider+' conversation in a tab, then press Fill.',diagnostics:report()};
   let tabId:number|undefined,firstAttached:number|undefined;
   stage='content-connection';
   for(const tab of tabs){
    if(tab.discarded)continue;
    try{
     const id=tab.id!;
     await attach(id);firstAttached??=id;
     if(tabs.length===1){tabId=id;break;}
     const info=await browser.tabs.sendMessage(id,{namespace:'asb-json-relay',action:'PING'});
     if(info?.provider===provider && (info.composer || info.busy)){tabId=id;break;}
    }catch{/* Only probe other candidates before dispatch. */}
   }
   tabId??=firstAttached;
   if(tabId===undefined)return {ok:false,error:'The extension could not connect to an AI conversation. Reload its tab once and check extension site access.',diagnostics:report()};
   stage='start-acknowledgement';
   const state={tabId,sent:false};
   requests.set(requestId,state);
   setTimeout(()=>{if(requests.get(requestId)===state)requests.delete(requestId);},14*60_000);
   let result;
   try{result=await browser.tabs.sendMessage(tabId,{namespace:'asb-json-relay',action:'RUN',prompt,requestId,includeDiagnostics:true});}
   catch{/* A lost acknowledgement can follow a successful dispatch. Read status only. */}
   if(!result)result=await readResult(tabId,requestId);
   if(!result?.pending)requests.delete(requestId);
   return {...result,tabId,requestId,diagnostics:result?.diagnostics||report()};
  })().then(respond).catch(()=>respond({ok:false,error:'Communication with the AI tab was interrupted. Check the current conversation before retrying.',diagnostics:report()+' messaging=interrupted'}));
  return true;
 });
}
