import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Deliberately bound to the isolated Slice 2.1 backend and synthetic accounts.
// The fixture operator must launch it against a disposable MySQL schema.
const origin = 'http://127.0.0.1:18191';
const path = process.env.MODEL_B_ACCEPTANCE_AUTH_FILE?.replaceAll('\\','/');
assert(path && /\/modelb-mysql-[a-f0-9]+\/browser-auth\.json$/i.test(path),
  'Expected guarded disposable Model B browser-auth.json');
const credentials = JSON.parse(await readFile(path,'utf8'));
const admin = 'mb-admin', editor = 'mb-editor', reviewer = 'mb-editor2';
for (const user of [admin,editor,reviewer]) assert(typeof credentials[user] === 'string');
const nonce = randomBytes(4).toString('hex');
const approvedSlug = 'slice21-http';
const draftSlug = 'slice21-http-draft';
const hiddenSlug = 'slice21-http-hidden-' + nonce;
const scope = {examSlug:approvedSlug,cycleKey:'acceptance-'+nonce,sessionKey:'session-2',stageKey:'application'};
const publicBase = '/api/public', adminBase = '/api/admin/model-b';

async function request(route,status,{actor,body,method,headers={},noStore=false,allowGetOnly=false}={}) {
  const response = await fetch(origin+route,{method:method ?? (body ? 'POST':'GET'),redirect:'error',
    cache:'no-store',signal:AbortSignal.timeout(10000),headers:{...headers,
      ...(actor ? {Authorization:'Basic '+Buffer.from(actor+':'+credentials[actor]).toString('base64')} : {}),
      ...(body ? {'Content-Type':'application/json'} : {})},body:body ? JSON.stringify(body) : undefined});
  assert.equal(response.status,status,route);
  if (noStore) {
    assert.match(response.headers.get('cache-control') ?? '',/\bno-store\b/i,route);
    assert.equal(response.headers.get('etag'),null,route);
    assert.equal(response.headers.get('last-modified'),null,route);
  }
  if (allowGetOnly) {
    const allow = (response.headers.get('allow') ?? '').split(/,\s*/);
    assert(allow.includes('GET') && !allow.includes('POST'),route);
  }
  const raw = await response.text();
  return raw ? JSON.parse(raw) : null;
}
const publicRead = (route,status=200,headers={}) => request(publicBase+route,status,{noStore:true,headers});
const adminWrite = (route,actor,body,status=200) => request(adminBase+route,status,{actor,body});
const expected = (p) => ({expectedToken:p.lockToken,...(p.workingRevision == null ? {} : {expectedRevision:p.workingRevision})});
const release = (p) => ({...expected(p),expectedActiveVersionId:p.activeVersionId ?? null});
const command = (p,verb,actor,body,status=200) => adminWrite('/profiles/'+p.id+'/'+verb,actor,body,status);
const statusPath = (profile,version) => '/requirement-profiles/'+profile+'/versions/'+version+'/status';

const categories = await publicRead('/exam-categories');
assert.deepEqual(categories.map(c=>c.slug),['ssc','upsc','banking','railways','neet','jee','state-psc',
  'other-government-exams','other-entrance-exams']);
assert.deepEqual(await publicRead('/exam-categories/neet/exams'),[]);
const adminCatalog = await request(adminBase+'/catalog',200,{actor:admin});
const categoryId = adminCatalog.categories.find(c=>c.slug==='jee')?.id;
const authorities = await request('/api/admin/authorities',200,{actor:admin});
const authorityId = authorities.find(a=>a.name==='Model B Fixture Authority')?.id;
assert(categoryId && authorityId,'Expected disposable fixture authority and category');

async function catalogue(slug) {
  const prior = adminCatalog.entries.find(c=>c.slug===slug);
  return prior?.id ?? (await adminWrite('/catalog',editor,{slug,displayName:'Synthetic HTTP '+slug,authorityId,categoryId},201)).id;
}
async function profile(slug,cycle) {
  const key='photo';
  return adminWrite('/profiles',editor,{
    catalogEntryId:await catalogue(slug),cycleKey:cycle,sessionKey:scope.sessionKey,stageKey:scope.stageKey,
    snapshot:{rules:[{documentKey:key,label:'Synthetic photo',requiredness:'REQUIRED',fulfillment:'TOOLKIT',
      instructions:'Prepare a synthetic photo.',condition:null,checks:[{checkKey:'unknown-size',
        kind:'UNRESOLVED',field:'FILE_BYTES',enforcement:'MANDATORY',value:null,evidenceKeys:[]}]}],
      evidence:[{key:'source-1',url:'https://fixture.gov.in/acceptance.pdf',title:'Synthetic official reference',
        editionOrCorrigendum:'Fixture only',publicationDate:null,locator:'p. 2',
        excerpt:'SLICE21-PRIVATE-EXCERPT',supports:['requiredness','fulfillment','instructions']
          .map(field=>({documentKey:key,field,stance:'SUPPORTS'}))}],
      issues:[{issueKey:'size-limit',category:'MISSING_EVIDENCE',disposition:'DISCLOSE_UNRESOLVED',
        privateRationale:'SLICE21-PRIVATE-REVIEW',publicExplanation:'Check the official size instructions.',
        affected:[{documentKey:key,checkKey:'unknown-size'}],evidenceKeys:[]}]},
  },201);
}
async function activate(p) {
  const submitted=await command(p,'submit',editor,expected(p));
  const approved=await command(submitted,'approve',reviewer,{...expected(submitted),limitations:['size-limit']});
  return command(approved,'activate',admin,release(approved),201);
}
const active = await activate(await profile(approvedSlug,scope.cycleKey));
const draft = await profile(draftSlug,scope.cycleKey);
const unrelated = await activate(await profile(hiddenSlug,scope.cycleKey));
const listed = await publicRead('/exam-categories/jee/exams');
assert.equal(listed.find(x=>x.slug===approvedSlug)?.availability,'VERIFIED_SUPPORTED');
assert.equal(listed.find(x=>x.slug===draftSlug)?.availability,'NOT_YET_VERIFIED');
assert(!listed.some(x=>x.slug===hiddenSlug));
assert.deepEqual((await publicRead('/exam-catalog/'+draftSlug+'/requirements')).scopes,[]);
await publicRead('/exam-catalog/'+hiddenSlug+'/requirements',404);
await publicRead('/requirement-profiles/'+draft.id+'/active',404);
await publicRead('/requirement-profiles/'+unrelated.id+'/active',404);
await request(adminBase+'/profiles/'+active.id,401);
console.log('PASS actual HTTP category, eligibility, draft/inactive privacy, anonymous admin boundary');

const current = await publicRead('/requirement-profiles/'+active.id+'/active');
const selection = await publicRead('/exam-catalog/'+approvedSlug+'/requirements');
assert.equal(current.profileId,String(active.id));
assert.equal(current.versionId,String(active.activeVersionId));
assert.deepEqual(current.scope,scope);
assert(selection.scopes.some(p=>p.profileId===current.profileId && p.versionId===current.versionId));
assert.equal(current.rules[0].preparationMethod,'PHOTO');
assert.equal(current.sources[0].locator,'p. 2');
assert.equal(current.limitations[0].publicExplanation,'Check the official size instructions.');
assert.doesNotMatch(JSON.stringify(current),/SLICE21-PRIVATE|createdBy|reviewer|checkedByAdminId|privateRationale|excerpt/);
console.log('PASS actual HTTP active exact scope/version, preparation method and safe references');

const pinned = statusPath(active.id,active.activeVersionId);
const first = await publicRead(pinned,200,{'If-None-Match':'*'});
const second = await publicRead(pinned,200,{'If-Modified-Since':'Thu, 31 Dec 2099 00:00:00 GMT'});
assert.equal(first.status,'ACTIVE_UNCHANGED');
assert.equal(second.status,'ACTIVE_UNCHANGED');
assert.equal(first.currentActiveVersionId,current.versionId);
assert.deepEqual(second.scope,scope);
assert(second.checkedAt>first.checkedAt,'Status timestamps should come from a fresh read');
async function unknown(route,code,p,v) {
  const body=await publicRead(route,code);
  assert.equal(body.status,'STATUS_UNKNOWN');
  assert.equal(body.profileId,p); assert.equal(body.requestedVersionId,v);
  for (const key of ['checkedAt','currentActiveVersionId','scope']) assert.equal(body[key],null);
}
await unknown(statusPath(active.id,'0'),400,current.profileId,null);
await unknown(statusPath('invalid',current.versionId),400,null,current.versionId);
await unknown(statusPath(active.id,'9223372036854775808'),400,current.profileId,null);
await unknown(statusPath(active.id,'9223372036854775807'),404,current.profileId,'9223372036854775807');
await unknown(statusPath(active.id,unrelated.activeVersionId),404,current.profileId,String(unrelated.activeVersionId));
await unknown(statusPath(unrelated.id,unrelated.activeVersionId),404,String(unrelated.id),String(unrelated.activeVersionId));
console.log('PASS actual HTTP no-store/no 304, fresh DB timestamp, malformed/unknown/foreign/hidden IDs');

const draft2=await command(active,'fork',editor,{expectedToken:active.lockToken,sourceVersionId:active.activeVersionId});
const replacement=await activate(draft2);
const replaced=await publicRead(pinned);
assert.equal(replaced.status,'REPLACED');
assert.equal(replaced.currentActiveVersionId,String(replacement.activeVersionId));
await command(replacement,'withdraw',admin,{...release(replacement),reason:'SLICE21-PRIVATE-WITHDRAWAL'});
const withdrawn=await publicRead(pinned);
assert.equal(withdrawn.status,'WITHDRAWN');
assert.equal(withdrawn.currentActiveVersionId,null);
assert.doesNotMatch(JSON.stringify(withdrawn),/SLICE21-PRIVATE|rules|sources/);
await publicRead('/requirement-profiles/'+active.id+'/active',404);
console.log('PASS actual HTTP replacement/withdrawal and private history boundaries');

const legacy=await request('/api/public/examinations',200);
assert(Array.isArray(legacy),'Legacy list response must remain an array');
await request('/api/admin/authorities',401);
console.log('PASS actual HTTP legacy public list and legacy admin authorization');

await request(publicBase+'/exam-categories',405,{method:'POST',noStore:true,allowGetOnly:true});
console.log('PASS actual HTTP unsupported mutation receives 405 and Allow without caching');
