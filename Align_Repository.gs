/** Generic JSON-record repository backed by Google Sheets. */
const DB_TABLES = [
  'Users','Orgs','Cycles','KPIPlans','Achievements','KPIAssessments','Reviews',
  'CompetencyTemplates','HRAdjustments','RatingRules','FinalResults','Compensation','Audit'
];

function dbId_(){
  const id = PropertiesService.getScriptProperties().getProperty('DB_SPREADSHEET_ID');
  if(!id) throw new Error('시스템이 설치되지 않았습니다. 신규 설치라면 ORBIT_setup()을 먼저 실행하세요.');
  return id;
}

const ALIGN_STATE_CACHE_PREFIX_ = 'ORBIT_ALIGN_V132_';
const ALIGN_STATE_CACHE_TTL_ = 45;

function alignStateCacheKey_(table){ return ALIGN_STATE_CACHE_PREFIX_ + table; }
function alignInvalidateStateCache_(table){
  try{
    const cache=CacheService.getScriptCache();
    if(table) cache.remove(alignStateCacheKey_(table));
    else cache.removeAll(DB_TABLES.map(alignStateCacheKey_));
  }catch(e){}
}
function alignCachePut_(cache,key,value){
  try{
    const raw=JSON.stringify(value||[]);
    if(Utilities.newBlob(raw).getBytes().length < 90000) cache.put(key,raw,ALIGN_STATE_CACHE_TTL_);
  }catch(e){}
}

function loadState_(){ return loadTables_(DB_TABLES); }
function loadTables_(tables){
  const wanted = (tables && tables.length ? tables : DB_TABLES).filter(n => DB_TABLES.includes(n));
  const cache = CacheService.getScriptCache();
  const state = {};
  let ss = null;
  wanted.forEach(name => {
    const key=alignStateCacheKey_(name);
    let raw='';
    try{ raw=cache.get(key)||''; }catch(e){}
    if(raw){
      try{ state[name]=JSON.parse(raw); return; }catch(e){ try{cache.remove(key);}catch(_){} }
    }
    if(!ss) ss=SpreadsheetApp.openById(dbId_());
    const sh = ss.getSheetByName(name);
    if(!sh) throw new Error('DB 시트가 없습니다: ' + name);
    const last = sh.getLastRow();
    if(last < 2){ state[name] = []; alignCachePut_(cache,key,state[name]); return; }
    const values = sh.getRange(2,1,last-1,3).getValues();
    state[name] = values.filter(r => r[0]).map(r => JSON.parse(r[2]));
    alignCachePut_(cache,key,state[name]);
  });
  return state;
}

function saveRecords_(table, records){
  if(!DB_TABLES.includes(table)) throw new Error('허용되지 않은 테이블입니다.');
  alignInvalidateStateCache_(table);
  const ss = SpreadsheetApp.openById(dbId_());
  const sh = ss.getSheetByName(table);
  const existing = {};
  const last = sh.getLastRow();
  if(last >= 2){
    sh.getRange(2,1,last-1,1).getValues().forEach((r,i)=>{ if(r[0]) existing[r[0]] = i + 2; });
  }
  const appends = [];
  records.forEach(rec => {
    rec.version = Number(rec.version || 0) + 1;
    const row = [rec.id, rec.version, JSON.stringify(rec)];
    if(existing[rec.id]) sh.getRange(existing[rec.id],1,1,3).setValues([row]);
    else appends.push(row);
  });
  if(appends.length) sh.getRange(Math.max(2, sh.getLastRow()+1),1,appends.length,3).setValues(appends);
  alignInvalidateStateCache_(table);
  if(table==='Users'||table==='Orgs'){ try{orbitInvalidateCoreCache_();}catch(e){} }
}

function deleteRecord_(table,id){
  alignInvalidateStateCache_(table);
  const ss = SpreadsheetApp.openById(dbId_());
  const sh = ss.getSheetByName(table);
  const last = sh.getLastRow();
  if(last < 2) return;
  const ids = sh.getRange(2,1,last-1,1).getValues();
  for(let i=0;i<ids.length;i++){
    if(ids[i][0] === id){ sh.deleteRow(i+2); alignInvalidateStateCache_(table); if(table==='Users'||table==='Orgs'){try{orbitInvalidateCoreCache_();}catch(e){}} return; }
  }
}

function auditSanitize_(value){
  if(Array.isArray(value)) return value.map(auditSanitize_);
  if(value && typeof value === 'object'){
    const out = {};
    Object.keys(value).forEach(k => {
      if(['passwordHash','passwordSalt','passwordHashIterations','aiKey'].includes(k)) return;
      out[k] = auditSanitize_(value[k]);
    });
    return out;
  }
  return value;
}
function audit_(actor,action,entityType,entityId,before,after){
  const rec = {
    id:'AUD-' + Utilities.getUuid(), at:new Date().toISOString(), actorId:actor.id,
    actorName:actor.name, action, entityType, entityId,
    before: auditSanitize_(before || null), after: auditSanitize_(after || null)
  };
  saveRecords_('Audit',[rec]);
  try{orbitHistoryFromAudit_(actor,action,entityType,entityId,before,after);}catch(e){}
}

function createDatabase_(){
  alignInvalidateStateCache_();
  const props = PropertiesService.getScriptProperties();
  if(props.getProperty('DB_SPREADSHEET_ID')) throw new Error('이미 DB가 설치되어 있습니다.');
  const ss = SpreadsheetApp.create('ORBIT People OS · Confidential DB');
  const first = ss.getSheets()[0];
  first.setName(DB_TABLES[0]);
  DB_TABLES.slice(1).forEach(n => ss.insertSheet(n));
  DB_TABLES.forEach(n => {
    const sh = ss.getSheetByName(n);
    sh.getRange(1,1,1,3).setValues([['id','version','data_json']]);
    sh.getRange(1,1,1,3).setFontWeight('bold').setBackground('#eef2ff');
    sh.setFrozenRows(1); sh.setColumnWidth(1,220); sh.setColumnWidth(2,90); sh.setColumnWidth(3,900);
  });
  props.setProperty('DB_SPREADSHEET_ID', ss.getId());
  return ss;
}
