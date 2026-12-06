import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';

// Requires a separately launched Spring server with an isolated MySQL fixture.
const frontend = fileURLToPath(new URL('../', import.meta.url));
const edge = process.env.MODEL_B_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const authPath = process.env.MODEL_B_ACCEPTANCE_AUTH_FILE;
assert(authPath, 'Pass the isolated browser-auth.json path via MODEL_B_ACCEPTANCE_AUTH_FILE');
const authRoot=dirname(await realpath(authPath));
assert(/^modelb-mysql-[a-f0-9]{32}$/i.test(basename(authRoot)), 'Refusing non-disposable credentials directory');
const auth = JSON.parse(await readFile(authPath,'utf8'));
const origin = 'http://127.0.0.1:5191';
const api = 'http://127.0.0.1:18191/api';
const temp = await mkdtemp(join(tmpdir(), 'edt-modelb-browser-'));
const profileDir = join(temp,'edge'), fixture = join(temp,'input.pdf');
const categories = ['ssc','upsc','banking','railways','neet','jee','state-psc','other-government-exams','other-entrance-exams'];
const prefix = 'slice21-';
const names = ['browser','conditional','unresolved','portal'];
const cycleKey='2027-'+Date.now().toString(36);
const scopeSuffix=cycleKey+' / session-3 / application';
const request = async (path, options={}) => {
  const {who, body, method='GET', code=200, conditional=false}=options;
  const headers = {};
  if (conditional) headers['If-None-Match']='*';
  if (body) headers['Content-Type']='application/json';
  if (who) {
    assert(typeof auth[who]==='string', 'Synthetic actor missing');
    headers.Authorization='Basic '+Buffer.from(who+':'+auth[who]).toString('base64');
  }
  const response=await fetch(api+path,{method,headers,body:body && JSON.stringify(body),signal:AbortSignal.timeout(8000)});
  if (code !== null) assert.equal(response.status,code,method+' '+path);
  const data=await response.json().catch(()=>null);
  if (path.startsWith('/public/requirement-profiles/')) {
    assert.match(response.headers.get('cache-control')??'',/no-store/);
    assert.equal(response.headers.get('etag'),null);
  }
  return {status:response.status,data};
};
const post=(path,body,who='mb-editor',code=200)=>request('/admin/model-b'+path,{body,who,method:'POST',code}).then(r=>r.data);
const expected=p=>({expectedToken:p.lockToken,expectedRevision:p.workingRevision});
const release=p=>({...expected(p),expectedActiveVersionId:p.activeVersionId??null});
const action=(p,suffix,body,who,code)=>post('/profiles/'+p.id+'/'+suffix,body,who,code);
const activate=async (p,limitations=[])=>{
  const submitted=await action(p,'submit',expected(p),'mb-editor');
  const approved=await action(submitted,'approve',{...expected(submitted),limitations},'mb-editor2');
  return action(approved,'activate',release(approved),'mb-admin',201);
};
const statusPath=(p,v=p.activeVersionId)=>'/public/requirement-profiles/'+p.id+'/versions/'+v+'/status';
const assertState=async(p,state,code=200,v)=>assert.equal((await request(statusPath(p,v),{code,conditional:true})).data.status,state);

function snapshot(kind,replacement=false) {
  const documentKey = kind === 'portal' ? 'live-photo' : 'pdf';
  const portal = kind === 'portal', conditional = kind === 'conditional', unresolved = kind === 'unresolved';
  const format = {checkKey:'format',kind:'MACHINE',field:'FORMAT',enforcement:'MANDATORY',
    value:['application/pdf'],sourceValueText:'PDF',evidenceKeys:['source-1']};
  const checks=portal?[{checkKey:'live-step',kind:'PORTAL',field:'TEXT',enforcement:'MANDATORY',
    value:'Take the photo inside the official portal.',sourceValueText:'Take the photo inside the official portal.',evidenceKeys:['source-1']}]:[format];
  if (unresolved) checks.unshift({checkKey:'unknown-size',kind:'UNRESOLVED',field:'FILE_BYTES',enforcement:'MANDATORY',value:null,evidenceKeys:[]});
  const supports=['requiredness','fulfillment','instructions',...(conditional?['condition.questionKey','condition.operator','condition.value']:[])]
    .map(field=>({documentKey,field,stance:'SUPPORTS'}));
  supports.push({documentKey,checkKey:portal?'live-step':'format',stance:'SUPPORTS'});
  return {
    rules:[{documentKey,label:portal?'Live portal photo':replacement?'Updated certificate':'Synthetic certificate',
      requiredness:conditional?'CONDITIONAL':'REQUIRED',fulfillment:portal?'OFFICIAL_PORTAL':'TOOLKIT',
      instructions:'Synthetic acceptance only. Follow the fixture rule.',
      condition:conditional?{questionKey:'special-case',operator:'EQ',value:true}:null,checks}],
    evidence:[{key:'source-1',url:'https://fixture.gov.in/notice.pdf',title:'Synthetic instructions',locator:'p. 2',
      editionOrCorrigendum:'Fixture edition',publicationDate:null,excerpt:'INTERNAL FIXTURE EXCERPT',supports}],
    issues:unresolved?[{issueKey:'unknown-size',category:'MISSING_EVIDENCE',disposition:'DISCLOSE_UNRESOLVED',
      privateRationale:'INTERNAL FIXTURE RATIONALE',publicExplanation:'Maximum file size is unresolved.',
      affected:[{documentKey,checkKey:'unknown-size'}],evidenceKeys:[]}]:[],
  };
}
const delay = (ms) => new Promise((r) => setTimeout(r,ms));
async function until(check,description,ms = 16000) {
  const deadline = Date.now() + ms;
  do {
    const result = await check();
    if (result) return result;
    await delay(100);
  } while (Date.now() < deadline);
  throw new Error('Timed out: ' + description);
}
async function cdp(endpoint) {
  const ws = new WebSocket(endpoint), replies = new Map();
  await new Promise((done,fail) => {
    ws.addEventListener('open',done,{once:true});
    ws.addEventListener('error',fail,{once:true});
  });
  let next = 0;
  const listeners=new Map();
  ws.addEventListener('message',({data}) => {
    const res = JSON.parse(data), pending = replies.get(res.id);
    if (res.method) listeners.get(res.method)?.(res.params);
    if (!pending) return;
    replies.delete(res.id);
    if (res.error) pending.reject(new Error(res.error.message)); else pending.resolve(res.result);
  });
  ws.addEventListener('close',() => {
    for (const {reject} of replies.values()) reject(new Error('Browser connection closed'));
    replies.clear();
  });
  function call(method,params={}) {
    if (ws.readyState !== WebSocket.OPEN) throw new Error('Browser not connected');
    return new Promise((resolve,reject) => {
      const id = ++next;
      replies.set(id,{resolve,reject});
      ws.send(JSON.stringify({id,method,params}));
    });
  }
  return {call,on:(event,callback)=>listeners.set(event,callback),close:()=>ws.close()};
}
async function stop(child) {
  if (!child || child.exitCode != null || child.signalCode != null) return;
  const exited = new Promise((done)=>child.once('exit',done));
  child.kill();
  await Promise.race([exited,delay(2000)]);
}

let vite, chromium, browser, browserControl;
try {
  await access(edge);
  const pdf = await PDFDocument.create(); pdf.addPage();
  const bytes = await pdf.save();
  await writeFile(fixture,bytes);
  const categoryInfo = (await request('/public/exam-categories')).data;
  assert.deepEqual(categoryInfo.map(c=>c.slug),categories);
  // Locate the synthetic authority by ID passed in the disposable handoff.
  const authorityId=Number(process.env.MODEL_B_ACCEPTANCE_AUTHORITY_ID);
  assert(Number.isSafeInteger(authorityId) && authorityId>0,'Pass the fixture authority ID');
  const categoryId=6; // V6 fixed JEE category ID.
  const profiles={};
  const entries=(await request('/admin/model-b/catalog',{who:'mb-editor'})).data.entries;
  for (const kind of names) {
    const existing=entries.find(e=>e.slug===prefix+kind);
    if(existing) assert.equal(existing.authority_id,authorityId);
    const {id}=existing??await post('/catalog',{slug:prefix+kind,displayName:'Acceptance '+kind,categoryId,authorityId},'mb-editor',201);
    const scope={cycleKey,sessionKey:'session-3',stageKey:'application'};
    const draft=await post('/profiles',{...scope,catalogEntryId:id,snapshot:snapshot(kind)},'mb-editor',201);
    await request('/public/requirement-profiles/'+draft.id+'/active',{code:404});
    profiles[kind]=await activate(draft,kind==='unresolved'?['unknown-size']:[]);
  }
  const listed=(await request('/public/exam-categories/jee/exams')).data;
  assert(names.every(kind=>listed.some(e=>e.slug===prefix+kind&&e.availability==='VERIFIED_SUPPORTED')));
  const p=profiles.browser;
  const listing=(await request('/public/exam-catalog/'+prefix+'browser/requirements')).data;
  assert.deepEqual(listing.scopes.find(one=>one.profileId===String(p.id)),{profileId:String(p.id),versionId:String(p.activeVersionId),
    scope:{examSlug:prefix+'browser',cycleKey,sessionKey:'session-3',stageKey:'application'}});
  const active=(await request('/public/requirement-profiles/'+p.id+'/active')).data;
  assert(!JSON.stringify(active).includes('INTERNAL FIXTURE'));
  assert.equal(active.rules[0].preparationMethod,'PDF');
  const first=await request(statusPath(p),{conditional:true});
  const second=await request(statusPath(p),{conditional:true});
  assert.equal(first.data.status,'ACTIVE_UNCHANGED');
  assert(first.data.checkedAt<second.data.checkedAt,'Status is not fresh');
  assert.equal((await request(statusPath(p,'bad'),{code:400})).data.status,'STATUS_UNKNOWN');
  assert.equal((await request(statusPath(p,'9223372036854775807'),{code:404})).data.status,'STATUS_UNKNOWN');
  assert.equal((await request(statusPath(p,profiles.portal.activeVersionId),{code:404})).data.status,'STATUS_UNKNOWN');
  assert.equal((await request('/admin/model-b/profiles/'+p.id,{code:401})).status,401);
  console.log('PASS real HTTP contract: category/visibility/scope/privacy/fresh and malformed/unknown/foreign status');

  vite = spawn(process.execPath,[resolve(frontend,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1',
    '--port','5191','--strictPort'],{cwd:frontend,windowsHide:true,stdio:'inherit',env:{
    ...process.env,VITE_MODEL_B_PUBLIC_ENABLED:'true',VITE_API_BASE_URL:api,
  }});
  await until(()=>fetch(origin).then(r=>r.ok).catch(()=>false),'Vite startup');
  chromium = spawn(edge,['--headless=new','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+profileDir,
    '--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update',
    '--disable-sync','about:blank'],{windowsHide:true,stdio:'ignore'});
  const devTools = await until(()=>readFile(join(profileDir,'DevToolsActivePort'),'utf8')
    .then(s=>s.split(/\r?\n/)).catch(()=>null),'Edge debugging endpoint');
  const [port, browserPath]=devTools;
  browserControl=await cdp('ws://127.0.0.1:'+port+browserPath);
  const downloads = new Map();
  browserControl.on('Browser.downloadWillBegin',item=>downloads.set(item.guid,item));
  browserControl.on('Browser.downloadProgress',p=>{const item=downloads.get(p.guid); if(item) Object.assign(item,p);});
  await browserControl.call('Browser.setDownloadBehavior',{behavior:'allowAndName',downloadPath:temp,eventsEnabled:true});
  const completed = async (name, since) => {
    const item=await until(()=>[...downloads.values()].slice(since).find(it=>it.suggestedFilename===name&&it.state==='completed'),'completed download: '+name);
    return join(temp,item.guid);
  };
  async function noDownloadSince(before) {
    await delay(200);
    assert.equal(downloads.size,before,'An unexpected download began');
  }
  const tab = await until(()=>fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json())
    .then(tabs=>tabs.find(t=>t.type==='page')).catch(()=>null),'Edge page');
  browser = await cdp(tab.webSocketDebuggerUrl);
  const {call}=browser;
  console.log('Browser: '+JSON.stringify(await call('Browser.getVersion')));
  await call('Page.enable');
  const browserRequests=[];
  const capture=b=>b.on('Network.requestWillBeSent',({request:r})=>{
    if(r.url.startsWith(api+'/')) browserRequests.push({method:r.method,submitted:r.hasPostData===true,
      credentials:Object.keys(r.headers).some(k=>['authorization','cookie'].includes(k.toLowerCase()))});
  });
  capture(browser);
  await call('Network.enable');
  async function js(expression) {
    const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  const pageText=()=>js('document.querySelector("main")?.innerText ?? ""');
  const see=(label)=>until(async()=>String(await pageText()).toLowerCase().includes(label.toLowerCase()),label);
  const selector=(label)=>'Array.from(document.querySelectorAll("main button,main a")).find(e=>!e.disabled && '+
    '(e.innerText.trim()==='+JSON.stringify(label)+' || e.getAttribute("aria-label")==='+JSON.stringify(label)+'))';
  async function click(label) {
    const target=selector(label);
    await until(()=>js('Boolean('+target+')'),label);
    assert(await js('(() => {const e='+target+'; if (!e) return false; e.click(); return true;})()'));
  }
  async function upload(file=fixture, target=call) {
    const {root}=await target('DOM.getDocument');
    const {nodeId}=await target('DOM.querySelector',{nodeId:root.nodeId,selector:'main input[type=file]'});
    assert(nodeId>0);
    await target('DOM.setFileInputFiles',{nodeId,files:[file]});
  }
  async function openJourney(kind) {
    await call('Page.navigate',{url:origin+'/exams'});
    await click('JEE');
    await click('Acceptance '+kind);
    await click('Open checklist: '+scopeSuffix);
    await see('Confirmed active at');
  }
  const zipButton='Check status and download ZIP';
  const disabled = async () => until(()=>js('Array.from(document.querySelectorAll("main button")).some(e=>e.disabled&&e.textContent.trim()==='+JSON.stringify(zipButton)+')'),'disabled ready ZIP');
  await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false});
  await openJourney('browser');
  await click('Open PDF Tools (new tab)');
  const pdfTab=await until(()=>fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json())
    .then(tabs=>tabs.find(t=>t.url===origin+'/tools/pdf')),'PDF tool new tab');
  const pdfBrowser=await cdp(pdfTab.webSocketDebuggerUrl);
  let prepared;
  try {
    const wrench=pdfBrowser.call;
    capture(pdfBrowser);
    await wrench('Network.enable');
    const toolEval=async expression=>(await wrench('Runtime.evaluate',{expression,userGesture:true,returnByValue:true})).result.value;
    await until(()=>toolEval('document.body.innerText.includes("Split / extract")'),'PDF tool');
    await toolEval('Array.from(document.querySelectorAll("button")).find(e=>e.textContent.includes("Split / extract")).click()');
    await upload(fixture,wrench);
    await until(()=>toolEval('Array.from(document.querySelectorAll("button")).some(e=>e.textContent.trim()==="Extract pages"&&!e.disabled)'),'PDF extract button');
    await toolEval('Array.from(document.querySelectorAll("button")).find(e=>e.textContent.trim()==="Extract pages").click()');
    const toolFile=await completed('extracted-pages.pdf',0);
    prepared=join(temp,'extracted-pages.pdf');
    await rename(toolFile,prepared);
  } finally { await pdfBrowser.call('Page.close').catch(()=>{}); pdfBrowser.close(); }
  await upload(prepared);
  await click('Validate files');
  const desktopBefore=downloads.size;
  await click(zipButton);
  const readyZip=await completed('exam-documents.zip',desktopBefore);
  const output=await JSZip.loadAsync(await readFile(readyZip));
  const files=Object.values(output.files).filter(f=>!f.dir);
  assert.equal(files.length,1);
  assert.deepEqual(await files[0].async('nodebuffer'),await readFile(prepared));
  console.log('PASS 1366x768 real UI route, standalone PDF preparation, validation and byte-identical ZIP');

  // Browser history and file-picker cancel preserve the in-memory preparation.
  await js('history.back()');
  await click('Resume checklist: '+scopeSuffix);
  await see('extracted-pages.pdf');
  await js('document.querySelector("main input[type=file]").dispatchEvent(new Event("cancel",{bubbles:true}))');
  await see('extracted-pages.pdf');
  await until(()=>js('Boolean('+selector(zipButton)+')'),'preserved ready validation after browser Back');
  console.log('PASS browser Back and file-picker cancel event preserve tab-local files');

  const beforeReplacement=downloads.size;
  const original=profiles.browser;
  const fork=await action(original,'fork',{expectedToken:original.lockToken,sourceVersionId:original.activeVersionId},'mb-editor');
  const edited=(await request('/admin/model-b/profiles/'+fork.id+'/draft',{method:'PUT',who:'mb-editor',
    body:{...expected(fork),snapshot:snapshot('browser',true)}})).data;
  const newest=await activate(edited);
  await assertState(original,'REPLACED');
  if(await js('Boolean('+selector(zipButton)+')')) await click(zipButton); else await click('Check status');
  await see('A newer checklist is active');
  await disabled();
  await noDownloadSince(beforeReplacement);
  await click('Adopt replacement checklist');
  await see('Updated certificate');
  await see('extracted-pages.pdf');
  await disabled();
  await click('Validate files');
  const replacementBefore=downloads.size;
  await click(zipButton);
  await completed('exam-documents.zip',replacementBefore);
  const beforeWithdrawal=downloads.size;
  await action(newest,'withdraw',{...release(newest),reason:'INTERNAL fixture withdrawal'},'mb-admin');
  await assertState(newest,'WITHDRAWN');
  await request('/public/requirement-profiles/'+newest.id+'/active',{code:404});
  if(await js('Boolean('+selector(zipButton)+')')) await click(zipButton); else await click('Check status');
  await see('No checklist for this scope is currently active');
  await disabled();
  await noDownloadSince(beforeWithdrawal);
  const ordinaryBefore=downloads.size;
  await click('Download ordinary copy of Updated certificate');
  const ordinary=await completed('ordinary-pdf.pdf',ordinaryBefore);
  assert.deepEqual(await readFile(ordinary),await readFile(prepared));
  console.log('PASS real admin replacement/adoption and withdrawal; old version blocked, ordinary bytes preserved');

  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await openJourney('conditional');
  assert.equal(await js('window.innerWidth'),390);
  assert(await js('document.documentElement.scrollWidth<=window.innerWidth'));
  await upload();
  await click('Validate files');
  await see('Answer the condition before validation');
  await disabled();
  await js('(()=>{const e=document.querySelector("main select"); e.selectedIndex=1; e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await click('Validate files');
  const mobileBefore=downloads.size;
  await click(zipButton);
  await completed('exam-documents.zip',mobileBefore);
  await call('Page.reload',{ignoreCache:true});
  await see('Acceptance conditional');
  await click('Open checklist: '+scopeSuffix);
  await see('Confirmed active at');
  await disabled();
  assert(!(await pageText()).includes('input.pdf'));
  await openJourney('unresolved');
  await upload();
  await click('Validate files');
  await see('Maximum file size is unresolved');
  await disabled();
  await openJourney('portal');
  await see('Official portal only');
  assert.equal(await js('document.querySelectorAll("main input[type=file]").length'),0);
  await disabled();
  console.log('PASS 390x844 mobile width ZIP and clean refresh; conditional, unresolved, and portal rejection');

  // Leave a valid pinned mobile session open while the actual MySQL process is stopped.
  await openJourney('conditional');
  await upload();
  await js('(()=>{const e=document.querySelector("main select"); e.selectedIndex=1; e.dispatchEvent(new Event("change",{bubbles:true}));})()');
  await click('Validate files');
  await until(()=>js('Boolean('+selector(zipButton)+')'),'ready before outage');
  const beforeOutage=downloads.size;
  await writeFile(join(authRoot,'outage-request'),'stop disposable MySQL');
  await until(()=>access(join(authRoot,'outage-ready')).then(()=>true).catch(()=>false),'real fixture outage',60000);
  try {
    await assertState(profiles.conditional,'STATUS_UNKNOWN',503);
    if(await js('Boolean('+selector(zipButton)+')')) await click(zipButton); else await click('Check status');
    await see('Checklist status could not be confirmed');
    await disabled();
    await see('input.pdf');
    await noDownloadSince(beforeOutage);
    console.log('PASS real MySQL outage yields safe 503, blocks ready ZIP, and preserves selected file');
  } finally { await writeFile(join(authRoot,'outage-release'),'restart disposable MySQL'); }
  await until(()=>access(join(authRoot,'outage-restored')).then(()=>true).catch(()=>false),'fixture recovery',60000);
  await click('Check status');
  await see('Confirmed active at');
  await click(zipButton);
  await completed('exam-documents.zip',beforeOutage);
  console.log('PASS MySQL recovery requires fresh active confirmation and keeps exact pinned version');
  assert(browserRequests.length>0);
  assert(browserRequests.every(r=>r.method==='GET'&&!r.submitted&&!r.credentials),'Unexpected browser credential or file transfer');
  console.log('PASS tracked browser backend requests were anonymous GETs with no file bodies');
} catch (error) {
  const page = browser && await browser.call('Runtime.evaluate',{expression:'document.querySelector("main")?.innerText',returnByValue:true})
    .then(r=>r.result.value).catch(()=>null);
  if (page) console.error(page);
  throw error;
} finally {
  if (browserControl) await Promise.race([browserControl.call('Browser.close').catch(()=>{}),delay(1000)]);
  browserControl?.close();
  browser?.close();
  await stop(chromium);
  await stop(vite);
  const actual=await realpath(temp), expectedParent=await realpath(tmpdir());
  if (dirname(actual) !== expectedParent || !basename(actual).startsWith('edt-modelb-browser-')) {
    throw new Error('Refusing to remove an unexpected temporary path');
  }
  await rm(actual,{recursive:true,force:true,maxRetries:10,retryDelay:200}).catch(e=>console.error('Temporary browser cleanup:',e.message));
}
