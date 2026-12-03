// Cross-tab relay: no external AI APIs or tokens.
const HOSTS: Record<string,string[]> = {
 chatgpt:['chatgpt.com','chat.openai.com'],
 gemini:['gemini.google.com'],
};
function matchHost(url: string | undefined, provider: string): boolean {
 try {const h=new URL(url||'').hostname;return (HOSTS[provider]||[]).some(d=>h===d||h.endsWith('.'+d));}catch{return false;}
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
  if(msg?.action!=='ASB_JSON_RELAY_RUN')return false;
  (async()=>{
   const provider=String(msg.provider||'chatgpt');
   const prompt=String(msg.prompt||'');
   if(!HOSTS[provider] || !prompt.trim() || prompt.length>120000)throw Error('Provedor ou prompt inválido.');
   const tabs=await browser.tabs.query({});
   const target=tabs.find(t=>typeof t.id==='number'&&matchHost(t.url,provider));
   if(!target?.id)throw Error('Abra uma aba do '+provider+' e faça login antes de gerar.');
   const tabId=target.id;
   const scriptingApi=(browser as any).scripting;
   if(scriptingApi?.executeScript){
     await scriptingApi.executeScript({target:{tabId},files:['json-relay/content.js']});
   }else{
     await browser.tabs.executeScript(tabId,{file:'/json-relay/content.js'});
   }
   const requestId=typeof msg.requestId==='string'?msg.requestId:undefined;
   if(requestId)requests.set(requestId,{tabId,sent:false});
   let result;
   try{result=await browser.tabs.sendMessage(tabId,{namespace:'asb-json-relay',action:'RUN',prompt,requestId});}
   finally{if(requestId)requests.delete(requestId);}
   if(!result?.ok)throw Error(result?.error||'A captura falhou.');
   return {ok:true,response:result.response};
  })().then(respond).catch(e=>respond({ok:false,error:String(e.message||e)}));
  return true;
 });
}
