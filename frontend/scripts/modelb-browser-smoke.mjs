import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';

// Real browser/downloads, synthetic API responses. No credentials or database.
const frontend = fileURLToPath(new URL('../', import.meta.url));
const edge = process.env.MODEL_B_EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const temp = await mkdtemp(join(tmpdir(), 'edt-modelb-browser-'));
const profileDir = join(temp, 'edge'), fixture = join(temp, 'input.pdf');
const categories = ['SSC','UPSC','Banking','Railways','NEET','JEE','State PSC','Other Government Exams','Other Entrance Exams']
  .map((label) => ({label,slug:label.toLowerCase().replaceAll(' ','-')}));
const exam = {slug:'synthetic-exam',displayName:'Synthetic test exam',availability:'VERIFIED_SUPPORTED'};
const scope = {examSlug:exam.slug,cycleKey:'2027',sessionKey:'session-1',stageKey:'application'};
const profileId = '9007199254740992';
let versionId = '9007199254740993', statusMode = 'active', statusChecks = 0;
const unexpectedRequests = [];
const api = createServer((req,res) => {
  const path = new URL(req.url,'http://127.0.0.1').pathname;
  const send = (status,body) => {
    res.writeHead(status,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*','Cache-Control':'no-store'});
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'GET' || req.headers.authorization || req.headers.cookie || req.headers['content-length']) {
    unexpectedRequests.push(req.method + ' ' + path);
    return send(405,{});
  }
  if (path === '/api/public/exam-categories') return send(200,categories);
  if (/^\/api\/public\/exam-categories\/[-a-z]+\/exams$/.test(path)) return send(200,path.endsWith('/jee/exams') ? [
    exam,
    {slug:'unverified',displayName:'Unverified fixture',availability:'NOT_YET_VERIFIED'},
    {slug:'unsupported',displayName:'Unsupported fixture',availability:'NOT_SUPPORTED'},
  ] : []);
  if (path === '/api/public/exam-catalog/synthetic-exam/requirements') {
    return send(200,{...exam,scopes:statusMode === 'withdrawn' ? [] : [{profileId,versionId,scope}]});
  }
  if (path === '/api/public/requirement-profiles/' + profileId + '/active') {
    if (statusMode === 'withdrawn') return send(404,{});
    return send(200,{profileId,versionId,scope,rules:[{
      documentKey:'certificate',label:versionId.endsWith('3') ? 'Example certificate' : 'Updated certificate',
      requiredness:'REQUIRED',fulfillment:'EXTERNAL_FILE',preparationMethod:'EXTERNAL_FILE',
      instructions:'Select your synthetic PDF. Nothing leaves this browser.',condition:null,
      checks:[{checkKey:'format',kind:'MACHINE',field:'FORMAT',enforcement:'MANDATORY',value:['application/pdf'],
        evidenceKeys:['source-1'],sourceValueText:'PDF'}],
    }],sources:[{key:'source-1',url:'https://example.gov.in/notice.pdf',title:'Synthetic source',locator:'p. 3',
      editionOrCorrigendum:'Fixture',publicationDate:null}],limitations:[]});
  }
  const match = path.match(/^\/api\/public\/requirement-profiles\/([0-9]+)\/versions\/([0-9]+)\/status$/);
  if (match) {
    ++statusChecks;
    const [,profileId,requestedVersionId] = match;
    const base = {profileId,requestedVersionId};
    if (statusMode === 'unavailable') return send(503,{...base,currentActiveVersionId:null,scope:null,
      status:'STATUS_UNKNOWN',checkedAt:null,message:'Status unavailable.'});
    return send(200,{...base,scope,checkedAt:new Date().toISOString(),
      currentActiveVersionId:statusMode === 'withdrawn' ? null : versionId,
      status:statusMode === 'withdrawn' ? 'WITHDRAWN' : requestedVersionId === versionId ? 'ACTIVE_UNCHANGED' : 'REPLACED',
      message:statusMode === 'withdrawn' ? 'No checklist for this scope is currently active. Check official instructions.'
        : requestedVersionId === versionId ? 'This checklist was active at the check time.'
        : 'A newer checklist is active. Review it and revalidate.'});
  }
  return send(404,{});
});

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
async function listen(s) {
  await new Promise((done,fail) => { s.once('error',fail); s.listen(0,'127.0.0.1',done); });
  return s.address().port;
}
async function cdp(endpoint) {
  const ws = new WebSocket(endpoint), replies = new Map();
  await new Promise((done,fail) => {
    ws.addEventListener('open',done,{once:true});
    ws.addEventListener('error',fail,{once:true});
  });
  let next = 0;
  ws.addEventListener('message',({data}) => {
    const res = JSON.parse(data), pending = replies.get(res.id);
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
  return {call,close:()=>ws.close()};
}
async function stop(child) {
  if (!child || child.exitCode != null || child.signalCode != null) return;
  const exited = new Promise((done)=>child.once('exit',done));
  child.kill();
  await Promise.race([exited,delay(2000)]);
}

let vite, chromium, browser;
try {
  await access(edge);
  const pdf = await PDFDocument.create(); pdf.addPage();
  const bytes = await pdf.save();
  await writeFile(fixture,bytes);
  const apiPort = await listen(api), reserve = createServer(), uiPort = await listen(reserve);
  await new Promise((done)=>reserve.close(done));
  const origin = 'http://127.0.0.1:' + uiPort;
  vite = spawn(process.execPath,[resolve(frontend,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1',
    '--port',String(uiPort),'--strictPort'],{cwd:frontend,windowsHide:true,stdio:'inherit',env:{
    ...process.env,VITE_MODEL_B_PUBLIC_ENABLED:'true',VITE_API_BASE_URL:'http://127.0.0.1:'+apiPort+'/api',
  }});
  await until(()=>fetch(origin).then(r=>r.ok).catch(()=>false),'Vite startup');
  chromium = spawn(edge,['--headless=new','--disable-gpu','--remote-debugging-port=0','--user-data-dir='+profileDir,
    '--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update',
    '--disable-sync','about:blank'],{windowsHide:true,stdio:'ignore'});
  const port = await until(()=>readFile(join(profileDir,'DevToolsActivePort'),'utf8')
    .then(s=>Number(s.split(/\r?\n/)[0])).catch(()=>0),'Edge debugging port');
  const tab = await until(()=>fetch('http://127.0.0.1:'+port+'/json/list').then(r=>r.json())
    .then(tabs=>tabs.find(t=>t.type==='page')).catch(()=>null),'Edge page');
  browser = await cdp(tab.webSocketDebuggerUrl);
  const {call}=browser;
  await call('Page.enable');
  await call('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temp});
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
  async function upload() {
    const {root}=await call('DOM.getDocument');
    const {nodeId}=await call('DOM.querySelector',{nodeId:root.nodeId,selector:'main input[type=file]'});
    assert(nodeId>0);
    await call('DOM.setFileInputFiles',{nodeId,files:[fixture]});
  }
  const zipFiles=async()=>(await readdir(temp)).filter(name=>name.endsWith('.zip'));
  async function openJourney() {
    await call('Page.navigate',{url:origin+'/exams'});
    await see('JEE');
    await click('JEE');
    await see('Synthetic test exam');
    await see('not yet verified');
    await see('not yet supported');
    await click('Synthetic test exam');
    await click('Open checklist: 2027 / session-1 / application');
    await until(()=>statusChecks>0,'initial pinned status check');
  }
  const zipButton='Check status and download ZIP';
  await openJourney();
  await upload();
  await click('Validate files');
  const beforeGoodDownload=statusChecks;
  await click(zipButton);
  const [readyZip]=await until(async()=>{const names=await zipFiles();return names.length===1 && names;},'ready ZIP');
  assert(statusChecks>beforeGoodDownload,'Ready download must freshly check status');
  const output=await JSZip.loadAsync(await readFile(join(temp,readyZip)));
  const files=Object.values(output.files).filter(f=>!f.dir);
  assert.equal(files.length,1);
  assert.deepEqual(await files[0].async('uint8array'),bytes);
  console.log('PASS desktop category-to-checklist and real ready ZIP');

  // Change the response only after validating, so the download guard must catch it.
  versionId='9007199254740994';
  await click(zipButton);
  await see('A newer checklist is active');
  assert.equal((await zipFiles()).length,1);
  await see('input.pdf');
  await click('Adopt replacement checklist');
  await see('Updated certificate');
  await see('input.pdf');
  await click('Validate files');
  statusMode='unavailable';
  await click(zipButton);
  await see('Checklist status could not be confirmed');
  assert.equal((await zipFiles()).length,1);
  assert(!(await pageText()).includes('Confirmed active at'));
  statusMode='withdrawn';
  await click('Check status');
  await see('No checklist for this scope is currently active');
  assert.equal((await zipFiles()).length,1);
  await click('Download ordinary copy of Updated certificate');
  const ordinary=await until(async()=>{
    const names=(await readdir(temp)).filter(n=>n.endsWith('.pdf') && n!=='input.pdf');
    return names.length===1 && names[0];
  },'ordinary PDF after withdrawal');
  assert.deepEqual(await readFile(join(temp,ordinary)),Buffer.from(bytes));
  console.log('PASS replacement/adoption, unknown and withdrawal block ready ZIP; ordinary bytes preserved');

  await rename(join(temp,readyZip),join(temp,'verified-desktop-archive.fixture'));
  statusMode='active';
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await openJourney();
  await see('Updated certificate');
  await upload();
  await click('Validate files');
  await click(zipButton);
  await until(async()=>(await zipFiles()).length===1,'mobile ready ZIP');
  assert.deepEqual(unexpectedRequests,[]);
  console.log('PASS mobile journey and download; no authenticated or file-upload requests');
} catch (error) {
  const page = browser && await browser.call('Runtime.evaluate',{expression:'document.querySelector("main")?.innerText',returnByValue:true})
    .then(r=>r.result.value).catch(()=>null);
  if (page) console.error(page);
  throw error;
} finally {
  if (browser) await Promise.race([browser.call('Browser.close').catch(()=>{}),delay(1000)]);
  browser?.close();
  await stop(chromium);
  await stop(vite);
  if (api.listening) await new Promise(done=>{api.close(done); api.closeAllConnections();});
  const actual=await realpath(temp), expectedParent=await realpath(tmpdir());
  if (dirname(actual) !== expectedParent || !basename(actual).startsWith('edt-modelb-browser-')) {
    throw new Error('Refusing to remove an unexpected temporary path');
  }
  await rm(actual,{recursive:true,force:true,maxRetries:10,retryDelay:200}).catch(e=>console.error('Temporary browser cleanup:',e.message));
}
