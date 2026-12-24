/** ORBIT People OS v1.2 shared core: single login, People Master, role/permission, diagnosis privacy, ATS persistence. */
function orbitConfig_(){
  const p=PropertiesService.getScriptProperties();
  return {companyName:p.getProperty('ORBIT_COMPANY_NAME')||'ORBIT Demo Company',hrEmail:p.getProperty('ORBIT_HR_EMAIL')||'admin@orbit.local',big5Password:p.getProperty('ORBIT_BIG5_ADMIN_PASSWORD')||'',leadPassword:p.getProperty('ORBIT_LEAD_ADMIN_PASSWORD')||''};
}
function orbitApplyBig5RuntimeConfig_(){const c=orbitConfig_();if(!ORBIT_BIG5||!ORBIT_BIG5.CONFIG)return;ORBIT_BIG5.CONFIG.ADMIN_EMAIL=c.hrEmail;ORBIT_BIG5.CONFIG.ADMIN_PASSWORD=c.big5Password;}
function orbitApplyLeadershipRuntimeConfig_(){try{ORBIT_LEAD.CONFIG.SURVEY_TITLE='리더십 스타일 진단';}catch(e){}}
function big5PublicConfig_(){orbitApplyBig5RuntimeConfig_();const c=ORBIT_BIG5.CONFIG;return {surveyTitle:c.SURVEY_TITLE,retentionPeriod:c.RETENTION_PERIOD,domainRestrictionEnabled:c.ENFORCE_EMAIL_DOMAIN,allowedEmailDomain:c.ALLOWED_EMAIL_DOMAIN};}
function leadershipPublicConfig_(){orbitApplyLeadershipRuntimeConfig_();let s={};try{s=ORBIT_LEAD.getSettings_();}catch(e){}return {surveyTitle:s.SURVEY_TITLE||'리더십 스타일 진단',retentionPeriod:s.RETENTION_PERIOD||'관리자가 정한 기간 동안 보관',companyName:s.COMPANY_NAME||orbitConfig_().companyName,version:(ORBIT_LEAD.CONFIG&&ORBIT_LEAD.CONFIG.VERSION)||'4.6'};}

function orbitAdminLogin(email,password){const r=authLogin(email,password);orbitAuthorizeAdmin(r.token);return r.token;}
function orbitPeopleLogin(email,password){const r=authLogin(email,password);return r.token;}
function orbitSession(token){
  const st=orbitReadTables_(['Users','Orgs']),u=sessionUser_(token,st),org=(st.Orgs||[]).find(o=>o.id===u.orgId)||null,permissions=orbitPermissionsForUser_(u);
  return {user:publicUser_(u),org:org,isHR:orbitIsAdminUser_(u),permissions:permissions,leadershipEligible:['MANAGER','DIVISION_HEAD','CEO'].includes(u.positionRole)||orbitHasPermission_(u,'MANAGE_DIAGNOSIS'),roleLevel:u.positionRole,version:'1.4.2'};
}
function orbitAuthorizeAdmin(token){const st=orbitReadTables_(['Users','Orgs']),u=sessionUser_(token,st);if(!orbitIsAdminUser_(u))throw new Error('HR Admin 접근 권한이 필요합니다.');return true;}
function orbitAuthorizePermission_(token,permission){const st=orbitReadTables_(['Users','Orgs']),u=sessionUser_(token,st);if(!orbitHasPermission_(u,permission))throw new Error('권한이 필요합니다: '+permission);return u;}
function big5_orbitAdminLogin(orbitToken){orbitAuthorizePermission_(orbitToken,'VIEW_DIAGNOSIS_DETAIL');const t=Utilities.getUuid()+'-'+Utilities.getUuid();orbitPutAuxSession_('BIG5_ADMIN_SESSION',t,'OK',7200);return {ok:true,token:t,expiresInSeconds:7200};}
function lead_orbitAdminLogin(orbitToken){const st=orbitReadTables_(['Users','Orgs']),u=sessionUser_(orbitToken,st);if(!orbitHasPermission_(u,'VIEW_DIAGNOSIS_DETAIL'))throw new Error('진단 상세 결과 열람 권한이 필요합니다.');const t=Utilities.getUuid().replace(/-/g,'');orbitPutAuxSession_('LEAD_ADMIN',t,u.email||'ORBIT_HR',21600);return {token:t,adminEmail:u.email||'ORBIT HR',companyName:orbitConfig_().companyName,surveyTitle:'리더십 스타일 진단'};}

function orbitIdentityPayload_(orbitToken,payload,module){
  const st=orbitReadTables_(['Users','Orgs']),u=sessionUser_(orbitToken,st),org=(st.Orgs||[]).find(o=>o.id===u.orgId)||{};
  if(String(module||'').toUpperCase()==='LEADERSHIP'&&!['MANAGER','DIVISION_HEAD','CEO'].includes(u.positionRole)&&!orbitHasPermission_(u,'MANAGE_DIAGNOSIS')) throw new Error('리더십 스타일 진단은 팀장급 이상에게 제공됩니다.');
  const out=Object.assign({},payload||{});out.name=u.name||'';out.email=u.email||'';out.department=org.name||'';out.position=[u.grade,u.title].filter(Boolean).join(' · ');return out;
}
function orbitBig5Submit(orbitToken,payload){orbitApplyBig5RuntimeConfig_();return ORBIT_BIG5.submitSurvey(orbitIdentityPayload_(orbitToken,payload,'BIG5'));}
function orbitLeadershipSubmit(orbitToken,payload){orbitApplyLeadershipRuntimeConfig_();return ORBIT_LEAD.submitSurvey(orbitIdentityPayload_(orbitToken,payload,'LEADERSHIP'));}

function orbitAssertLeadershipEligible_(email){
  const id=PropertiesService.getScriptProperties().getProperty('DB_SPREADSHEET_ID');if(!id)return true;
  const st=orbitReadTables_(['Users','Orgs']),e=String(email||'').trim().toLowerCase(),u=(st.Users||[]).find(x=>x.active&&String(x.email||'').toLowerCase()===e);
  if(!u)throw new Error('ORBIT에 등록된 임직원 계정으로 진단해 주세요.');
  if(!['MANAGER','DIVISION_HEAD','CEO'].includes(u.positionRole)&&!orbitHasPermission_(u,'MANAGE_DIAGNOSIS'))throw new Error('리더십 스타일 진단은 팀장급 이상에게 제공됩니다.');
  return true;
}

function orbitAdminDashboardData_(s){
  const active=(s.Users||[]).filter(u=>u.active),ats=atsLoadState_()||{jobs:[],candidates:[]};let b5=0,lead=0;
  try{const sh=ORBIT_BIG5.getDataSheet_();b5=Math.max(0,sh.getLastRow()-1);}catch(e){}
  try{lead=ORBIT_LEAD.getResponseObjects_(false).length;}catch(e){}
  const annual=(s.Cycles||[]).filter(c=>c.type==='ANNUAL').sort((a,b)=>Number(b.year)-Number(a.year))[0],finals=annual?(s.FinalResults||[]).filter(x=>x.cycleId===annual.id):[];
  let onboarding={total:0,active:0};try{const rows=onboardingRead_('Onboarding');const sm=onboardingSummary_(rows);onboarding={total:rows.length,active:rows.filter(r=>!['COMPLETED','CLOSED'].includes(r.status)).length,summary:sm};}catch(e){}
  return {people:active.length,jobs:(ats.jobs||[]).filter(j=>j.status==='진행중').length,candidates:(ats.candidates||[]).length,onboarding:onboarding,big5:b5,leadership:lead,finals:finals.length,orgs:(s.Orgs||[]).filter(o=>o.active!==false).length};
}
function orbitAdminDashboard(token){
  orbitAuthorizePermission_(token,'ACCESS_HR_ADMIN');
  const cache=CacheService.getScriptCache(),key='ORBIT_ADMIN_DASHBOARD_V142';
  try{const raw=cache.get(key);if(raw)return JSON.parse(raw);}catch(e){}
  const s=orbitReadTables_(['Users','Orgs','Cycles','FinalResults']),d=orbitAdminDashboardData_(s);
  try{cache.put(key,JSON.stringify(d),30);}catch(e){}
  return d;
}
function orbitSessionFromState_(token,st){
  const u=sessionUser_(token,st),org=(st.Orgs||[]).find(o=>o.id===u.orgId)||null,permissions=orbitPermissionsForUser_(u);
  return {user:publicUser_(u),org:org,isHR:orbitIsAdminUser_(u),permissions:permissions,leadershipEligible:['MANAGER','DIVISION_HEAD','CEO'].includes(u.positionRole)||orbitHasPermission_(u,'MANAGE_DIAGNOSIS'),roleLevel:u.positionRole,version:'1.4.2'};
}
function orbitAdminBootstrap(token){
  // Login path stays intentionally lightweight; module/dashboard data loads after the shell is visible.
  const s=orbitReadTables_(['Users','Orgs']),session=orbitSessionFromState_(token,s);
  if(!session.isHR)throw new Error('HR Admin 접근 권한이 필요합니다.');
  return {session:session,version:'1.4.2'};
}
function orbitPeopleBootstrap(token){
  // Login path stays intentionally lightweight; profile/diagnosis/performance data is lazy-loaded by each view.
  const s=orbitReadTables_(['Users','Orgs']),session=orbitSessionFromState_(token,s);
  return {session:session,version:'1.4.2'};
}

function orbitPeopleList(token){orbitAuthorizePermission_(token,'MANAGE_PEOPLE');const s=orbitReadTables_(['Users','Orgs']);return (s.Users||[]).filter(u=>u.active).map(u=>({id:u.id,employeeNo:u.employeeNo,name:u.name,email:u.email,grade:u.grade,title:u.title,orgId:u.orgId,orgName:((s.Orgs||[]).find(o=>o.id===u.orgId)||{}).name||'',positionRole:u.positionRole,isHR:orbitIsAdminUser_(u),hireDate:u.hireDate}));}

function orbitBig5Latest_(email){let big5=null;try{const sh=ORBIT_BIG5.getDataSheet_(),last=sh.getLastRow(),lc=sh.getLastColumn();if(last>1){const hs=sh.getRange(1,1,1,lc).getValues()[0].map(String),m={};hs.forEach((h,i)=>m[h]=i);const rows=sh.getRange(2,1,last-1,lc).getValues(),rr=rows.filter(r=>String(r[m.email]||'').toLowerCase()===String(email||'').toLowerCase()&&!r[m.deletedAt]).pop();if(rr)big5={submissionId:rr[m.submissionId],submittedAt:String(rr[m.submittedAt]||''),scores:{O:rr[m.O_pct],C:rr[m.C_pct],E:rr[m.E_pct],A:rr[m.A_pct],N:rr[m.N_pct]},profile:rr[m.profileName]||rr[m.profile]||''};}}catch(e){}return big5;}
function orbitLeadershipLatest_(email){let lead=null;try{const rr=ORBIT_LEAD.getResponseObjects_(false).filter(r=>String(r.email||'').toLowerCase()===String(email||'').toLowerCase()).sort((a,b)=>new Date(b.timestamp)-new Date(a.timestamp))[0];if(rr)lead={id:rr.id,timestamp:rr.timestamp,dominant:rr.dominant,backup:rr.backup,range:rr.range,profile:rr.profile};}catch(e){}return lead;}
function orbitDiagnosisIndexes_(){
  const out={big5:{},leadership:{}};
  try{const sh=ORBIT_BIG5.getDataSheet_(),last=sh.getLastRow(),lc=sh.getLastColumn();if(last>1){const hs=sh.getRange(1,1,1,lc).getValues()[0].map(String),m={};hs.forEach((h,i)=>m[h]=i);sh.getRange(2,1,last-1,lc).getValues().forEach(r=>{const e=String(r[m.email]||'').toLowerCase();if(e&&!r[m.deletedAt])out.big5[e]={submissionId:r[m.submissionId],submittedAt:String(r[m.submittedAt]||''),scores:{O:r[m.O_pct],C:r[m.C_pct],E:r[m.E_pct],A:r[m.A_pct],N:r[m.N_pct]},profile:r[m.profileName]||r[m.profile]||''};});}}catch(e){}
  try{ORBIT_LEAD.getResponseObjects_(false).sort((a,b)=>new Date(a.timestamp)-new Date(b.timestamp)).forEach(r=>{const e=String(r.email||'').toLowerCase();if(e)out.leadership[e]={id:r.id,timestamp:r.timestamp,dominant:r.dominant,backup:r.backup,range:r.range,profile:r.profile};});}catch(e){}
  return out;
}
function orbitBuildPersonDetail_(s,u,viewer,diagIndex){
  const email=String(u.email||'').toLowerCase(),org=(s.Orgs||[]).find(o=>o.id===u.orgId)||{},manager=(s.Users||[]).find(x=>x.id===u.managerId)||null;
  const plans=(s.KPIPlans||[]).filter(x=>x.employeeId===u.id).sort((a,b)=>Number(b.year)-Number(a.year)),pubs=(s.FinalResults||[]).filter(x=>x.employeeId===u.id&&x.published).sort((a,b)=>String(b.id).localeCompare(String(a.id)));
  const rawBig5=diagIndex?(diagIndex.big5[email]||null):orbitBig5Latest_(email),rawLead=diagIndex?(diagIndex.leadership[email]||null):orbitLeadershipLatest_(email);
  const bLevel=orbitPrivacyLevel_(viewer||u,u,'BIG5',s),lLevel=orbitPrivacyLevel_(viewer||u,u,'LEADERSHIP',s);
  const canHistory=viewer&&orbitHasPermission_(viewer,'MANAGE_PEOPLE');
  return {user:publicUser_(u),org:{id:org.id||'',name:org.name||'',type:org.type||''},manager:manager?publicUser_(manager):null,big5:orbitRedactBig5_(rawBig5,bLevel),leadership:orbitRedactLeadership_(rawLead,lLevel),diagnosisAccess:{big5:bLevel,leadership:lLevel},kpi:plans.slice(0,20),published:pubs.slice(0,10),history:canHistory?orbitHistoryRows_('EmployeeHistory',u.id,50):[]};
}
function orbitMyProfile(token){const s=orbitReadTables_(['Users','Orgs','KPIPlans','FinalResults']),u=sessionUser_(token,s);return orbitBuildPersonDetail_(s,u,u);}
function orbitPersonDetail(token,userId){
  const s=orbitReadTables_(['Users','Orgs','KPIPlans','FinalResults']),viewer=sessionUser_(token,s),u=find_(s.Users,userId,'임직원');
  if(viewer.id!==u.id&&!orbitHasPermission_(viewer,'MANAGE_PEOPLE')){const ids=typeof subordinateIds_==='function'?subordinateIds_(s,viewer.id):[];if(ids.indexOf(u.id)<0)throw new Error('해당 구성원 정보를 조회할 권한이 없습니다.');}
  return orbitBuildPersonDetail_(s,u,viewer);
}
function orbitTeamView(token){
  const s=orbitReadTables_(['Users','Orgs','KPIPlans','FinalResults']),viewer=sessionUser_(token,s);if(!orbitHasPermission_(viewer,'VIEW_TEAM')&&!orbitHasPermission_(viewer,'VIEW_DIVISION')&&!orbitHasPermission_(viewer,'VIEW_ENTERPRISE'))throw new Error('조직 구성원 조회 권한이 없습니다.');
  const ids=typeof subordinateIds_==='function'?subordinateIds_(s,viewer.id):[],set=new Set(ids),diag=orbitDiagnosisIndexes_();
  return {viewer:publicUser_(viewer),people:(s.Users||[]).filter(u=>u.active&&set.has(u.id)).map(u=>{const d=orbitBuildPersonDetail_(s,u,viewer,diag);return {user:d.user,org:d.org,big5:d.big5,leadership:d.leadership,diagnosisAccess:d.diagnosisAccess,kpiCount:d.kpi.length,publishedCount:d.published.length};})};
}

/* ATS storage v1.4.2: record-level rows with hash diffing.
   Columns: record_type, record_id, version, hash, chunk_index, data_chunk.
   Only changed job/candidate records are rewritten; a revision check prevents
   two HR users from silently overwriting each other. */
function atsSheet_(){
  const id=dbId_(),ss=SpreadsheetApp.openById(id);
  let sh=ss.getSheetByName('ATS_Records');
  if(!sh){
    sh=ss.insertSheet('ATS_Records');
    sh.getRange(1,1,1,6).setValues([['record_type','record_id','version','hash','chunk_index','data_chunk']]);
    sh.setFrozenRows(1);
  }
  return sh;
}
function atsHash_(json){
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,json,Utilities.Charset.UTF_8));
}
function atsRecordsFromState_(state){
  const records=[];
  (state.jobs||[]).forEach(j=>records.push({type:'JOB',id:String(j.id||Utilities.getUuid()),data:j}));
  (state.candidates||[]).forEach(c=>records.push({type:'CANDIDATE',id:String(c.id||Utilities.getUuid()),data:c}));
  const meta=Object.assign({},state); delete meta.jobs; delete meta.candidates; delete meta.aiKey; meta._revision=Number(state._revision||0); meta._jobOrder=(state.jobs||[]).map(j=>String(j.id)); meta._candidateOrder=(state.candidates||[]).map(c=>String(c.id));
  records.push({type:'META',id:'state',data:meta});
  return records;
}
function atsReadRows_(sh,includeData){
  const last=sh.getLastRow(); if(last<2)return [];
  const width=includeData?6:5;
  return sh.getRange(2,1,last-1,width).getValues().map((r,i)=>({
    row:i+2,type:String(r[0]||''),id:String(r[1]||''),version:Number(r[2]||0),
    hash:String(r[3]||''),chunk:Number(r[4]||0),data:includeData?String(r[5]||''):''
  })).filter(r=>r.type&&r.id);
}
function atsLoadState_(){
  try{
    const sh=atsSheet_(),rows=atsReadRows_(sh,true);
    if(!rows.length){
      // One-time read fallback for a legacy ATS_State sheet.
      const ss=SpreadsheetApp.openById(dbId_()),legacy=ss.getSheetByName('ATS_State');
      if(!legacy||legacy.getLastRow()<2)return null;
      const vals=legacy.getRange(2,1,legacy.getLastRow()-1,2).getValues()
        .filter(r=>String(r[0]||'').indexOf('state_')===0)
        .sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
      const json=vals.map(r=>String(r[1]||'')).join('');
      return json?JSON.parse(json):null;
    }
    const grouped={};
    rows.forEach(r=>{
      const key=r.type+'\u0000'+r.id;
      if(!grouped[key])grouped[key]={type:r.type,id:r.id,version:r.version,chunks:[]};
      grouped[key].chunks[r.chunk]=r.data;
    });
    const state={jobs:[],candidates:[]};
    Object.keys(grouped).forEach(key=>{
      const g=grouped[key],obj=JSON.parse(g.chunks.join(''));
      if(g.type==='JOB')state.jobs.push(obj);
      else if(g.type==='CANDIDATE')state.candidates.push(obj);
      else if(g.type==='META'){Object.assign(state,obj);state._revision=Number(obj._revision||0);}
    });
    const sortBy=(list,order)=>{if(!Array.isArray(order))return list;const pos={};order.forEach((id,i)=>pos[id]=i);return list.sort((a,b)=>(pos[String(a.id)]??999999)-(pos[String(b.id)]??999999));};
    state.jobs=sortBy(state.jobs,state._jobOrder);
    state.candidates=sortBy(state.candidates,state._candidateOrder);
    state.aiKey='';
    return state;
  }catch(e){return null;}
}
function atsSaveState_(state){
  orbitSanitizeATSState_(state);
  const lock=LockService.getScriptLock(); lock.waitLock(30000);
  try{
    const sh=atsSheet_(),existingRows=atsReadRows_(sh,false),existing={};
    existingRows.forEach(r=>{
      const key=r.type+'\u0000'+r.id;
      if(!existing[key])existing[key]={hash:r.hash,version:r.version,rows:[]};
      existing[key].rows.push(r.row);
    });
    // Revision check against the stored META record.
    let currentRevision=0;
    const metaRows=existingRows.filter(r=>r.type==='META'&&r.id==='state');
    if(metaRows.length){
      const chunks=sh.getRange(2,1,Math.max(1,sh.getLastRow()-1),6).getValues()
        .filter(r=>String(r[0])==='META'&&String(r[1])==='state')
        .sort((a,b)=>Number(a[4])-Number(b[4])).map(r=>String(r[5]||'')).join('');
      try{currentRevision=Number(JSON.parse(chunks)._revision||0);}catch(e){}
    }
    const clientRevision=Number(state._revision||0);
    if(metaRows.length&&clientRevision&&clientRevision!==currentRevision){
      throw new Error('다른 사용자가 ATS를 먼저 수정했습니다. 화면을 새로고침한 뒤 다시 저장해 주세요.');
    }
    state._revision=currentRevision+1;
    const records=atsRecordsFromState_(state),seen={},deleteRows=[],appendRows=[];
    records.forEach(rec=>{
      const key=rec.type+'\u0000'+rec.id; seen[key]=true;
      const json=JSON.stringify(rec.data),hash=atsHash_(json),old=existing[key];
      if(old&&old.hash===hash)return; // unchanged: no sheet write
      if(old)deleteRows.push.apply(deleteRows,old.rows);
      const version=(old?old.version:0)+1,chunkSize=40000;
      for(let i=0,idx=0;i<json.length;i+=chunkSize,idx++){
        appendRows.push([rec.type,rec.id,version,hash,idx,json.slice(i,i+chunkSize)]);
      }
      if(!json.length)appendRows.push([rec.type,rec.id,version,hash,0,'']);
    });
    Object.keys(existing).forEach(key=>{if(!seen[key])deleteRows.push.apply(deleteRows,existing[key].rows);});
    deleteRows.sort((a,b)=>b-a).forEach(row=>sh.deleteRow(row));
    if(appendRows.length)sh.getRange(Math.max(2,sh.getLastRow()+1),1,appendRows.length,6).setValues(appendRows);
    return {ok:true,revision:state._revision,writtenRows:appendRows.length};
  }finally{lock.releaseLock();}
}
function orbitSanitizeATSState_(state){if(!state||typeof state!=='object')throw new Error('ATS state가 올바르지 않습니다.');state.aiKey='';return state;}
function orbitAtsLoadState(token){orbitAuthorizePermission_(token,'MANAGE_RECRUIT');return atsLoadState_();}
function orbitAtsSaveState(token,state){orbitAuthorizePermission_(token,'MANAGE_RECRUIT');return atsSaveState_(state);}
/** v1.4 compatibility bridge: legacy ATS promotion now creates an Onboarding draft instead of a People employee. */
function orbitAtsPromoteCandidate(token,c){return orbitOnboardingCreateFromCandidate(token,c);}
function atsPromoteCandidate_(c){throw new Error('v1.4.2부터 ATS 최종합격자는 Onboarding을 거쳐 People로 전환합니다. orbitOnboardingCreateFromCandidate()를 사용하세요.');}

/** People Master = Users / Orgs single source of truth. All writes reuse the existing Align mutation engine. */
function orbitPeopleAdminView(token){const actor=orbitAuthorizePermission_(token,'MANAGE_PEOPLE'),s=orbitReadTables_(['Users','Orgs']);return {users:(s.Users||[]).map(publicUser_),orgs:(s.Orgs||[]).map(o=>JSON.parse(JSON.stringify(o))),source:'Users/Orgs · ORBIT People Master',loadedAt:new Date().toISOString(),permissions:orbitPermissionsForUser_(actor)};}
function orbitPeopleAdminAction(token,action,payload){
  orbitAuthorizePermission_(token,'MANAGE_PEOPLE');const allowed={'org.save':1,'org.move':1,'org.deactivate':1,'user.save':1,'user.move':1,'user.lock':1,'user.resetPassword':1,'user.deactivate':1,'user.activate':1,'user.rehire':1,'user.delete':1};if(!allowed[action])throw new Error('People Hub에서 지원하지 않는 작업입니다: '+action);
  payload=payload||{};payload.appMode='hr';api(token,action,payload);orbitInvalidateCoreCache_();return orbitPeopleAdminView(token);
}
function orbitPeopleMasterHealth(token){orbitAuthorizePermission_(token,'MANAGE_PEOPLE');const s=orbitReadTables_(['Users','Orgs']);return {dbSpreadsheetId:dbId_(),users:(s.Users||[]).length,activeUsers:(s.Users||[]).filter(u=>u.active!==false).length,orgs:(s.Orgs||[]).length,activeOrgs:(s.Orgs||[]).filter(o=>o.active!==false).length,employeeHistory:orbitHistoryRows_('EmployeeHistory','',100000).length,orgHistory:orbitHistoryRows_('OrgHistory','',100000).length,onboarding:onboardingRead_('Onboarding').length,checkedAt:new Date().toISOString(),version:'1.4.2'};}


/** ORBIT v1.2.6 - reliable embedded module SSO via short-lived server ticket.
 * Google Apps Script web apps are rendered inside Google's own sandbox frame.
 * Direct parent/child postMessage between two separately served /exec pages is
 * therefore not a reliable authentication transport.  The outer ORBIT shell
 * creates a short-lived opaque ticket; the embedded module exchanges it on the
 * server for the already-authenticated ORBIT session token.
 */
function orbitModuleApp_(app){
  app=String(app||'').toLowerCase();
  const allowed=['ats','onboarding-admin','big5','big5-admin','leadership','leadership-admin','performance','performance-admin'];
  if(allowed.indexOf(app)<0) throw new Error('허용되지 않은 ORBIT 모듈입니다.');
  return app;
}
function orbitCreateModuleTicket(orbitToken,app){
  app=orbitModuleApp_(app);
  const st=orbitReadTables_(['Users','Orgs']);
  const u=sessionUser_(orbitToken,st); // verifies session is live
  if(app==='ats' && !orbitHasPermission_(u,'MANAGE_RECRUIT')) throw new Error('ATS 관리자 접근 권한이 필요합니다.');
  if(app==='onboarding-admin' && !orbitHasPermission_(u,'MANAGE_ONBOARDING')) throw new Error('Onboarding 관리자 접근 권한이 필요합니다.');
  if((app==='big5-admin'||app==='leadership-admin') && !orbitHasPermission_(u,'VIEW_DIAGNOSIS_DETAIL')) throw new Error('진단 상세 결과 열람 권한이 필요합니다.');
  if(app==='performance-admin' && !orbitIsAdminUser_(u)) throw new Error('Performance 관리자 접근 권한이 필요합니다.');
  if(app==='leadership' && !(['MANAGER','DIVISION_HEAD','CEO'].indexOf(u.positionRole)>=0 || orbitHasPermission_(u,'MANAGE_DIAGNOSIS'))) throw new Error('리더십스타일진단 대상 권한이 없습니다.');
  const ticket=(Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'');
  const payload={app:app,token:String(orbitToken),userId:u.id,createdAt:Date.now()};
  orbitPutAuxSession_('MODULE_TICKET',ticket,JSON.stringify(payload),120);
  return {ticket:ticket,app:app,expiresInSeconds:120};
}
function orbitConsumeModuleTicket(ticket,expectedApp){
  ticket=String(ticket||'').trim();
  expectedApp=orbitModuleApp_(expectedApp);
  if(!ticket) throw new Error('ORBIT 모듈 연결 티켓이 없습니다.');
  const raw=orbitGetAuxSession_('MODULE_TICKET',ticket);
  if(raw) orbitRemoveAuxSession_('MODULE_TICKET',ticket); // one-time use
  if(!raw) throw new Error('ORBIT 모듈 연결 티켓이 만료되었습니다. 메뉴를 다시 열어 주세요.');
  let payload=null; try{payload=JSON.parse(raw);}catch(e){throw new Error('ORBIT 모듈 연결 티켓이 손상되었습니다.');}
  if(String(payload.app||'')!==expectedApp) throw new Error('ORBIT 모듈 연결 대상이 일치하지 않습니다.');
  const st=orbitReadTables_(['Users','Orgs']);
  const u=sessionUser_(payload.token,st); // re-check parent session at exchange time
  if(String(u.id)!==String(payload.userId)) throw new Error('ORBIT 로그인 사용자가 일치하지 않습니다.');
  return {ok:true,token:String(payload.token),app:expectedApp,userId:u.id};
}


/* Gemini is called server-side in v1.4.2. Set GEMINI_API_KEY (and optionally
   GEMINI_MODEL) in Script Properties. The key never reaches the browser. */
function orbitGeminiStatus(token){
  orbitAuthorizePermission_(token,'MANAGE_RECRUIT');
  const props=PropertiesService.getScriptProperties();
  return {configured:!!String(props.getProperty('GEMINI_API_KEY')||'').trim(),
    model:String(props.getProperty('GEMINI_MODEL')||'gemini-3.6-flash')};
}
function orbitGeminiAnalyzeResume(token,prompt,pdfBase64){
  orbitAuthorizePermission_(token,'MANAGE_RECRUIT');
  const props=PropertiesService.getScriptProperties();
  const apiKey=String(props.getProperty('GEMINI_API_KEY')||'').trim();
  if(!apiKey)throw new Error('서버에 GEMINI_API_KEY가 설정되지 않았습니다. Apps Script 프로젝트 설정의 스크립트 속성에 추가해 주세요.');
  prompt=String(prompt||''); pdfBase64=String(pdfBase64||'');
  if(!prompt||prompt.length>200000)throw new Error('Gemini 분석 요청이 올바르지 않습니다.');
  if(pdfBase64.length>14000000)throw new Error('PDF가 너무 큽니다. 10MB 이하 파일로 다시 시도해 주세요.');
  const model=String(props.getProperty('GEMINI_MODEL')||'gemini-3.6-flash').trim();
  const parts=[{text:prompt}];
  if(pdfBase64)parts.push({inlineData:{mimeType:'application/pdf',data:pdfBase64}});
  const url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent';
  const options={method:'post',contentType:'application/json',muteHttpExceptions:true,
    headers:{'x-goog-api-key':apiKey},
    payload:JSON.stringify({contents:[{parts:parts}],generationConfig:{responseMimeType:'application/json'}})};
  let response=null;
  for(let attempt=0;attempt<3;attempt++){
    response=UrlFetchApp.fetch(url,options);
    const code=response.getResponseCode();
    if(code<300||[429,500,502,503,504].indexOf(code)<0)break;
    if(attempt<2)Utilities.sleep(attempt===0?1800:4500);
  }
  const code=response.getResponseCode(); let data=null;
  try{data=JSON.parse(response.getContentText());}catch(e){throw new Error('Gemini 응답을 읽을 수 없습니다.');}
  if(code>=300){
    if([429,500,502,503,504].indexOf(code)>=0)throw new Error('Gemini 서버가 혼잡합니다. 잠시 후 다시 시도해 주세요. ('+code+')');
    throw new Error((data&&data.error&&data.error.message)||('Gemini API 오류 '+code));
  }
  const out=((data.candidates||[]).flatMap(c=>(c.content&&c.content.parts)||[]).map(x=>x.text||'').join(''));
  if(!out)throw new Error('Gemini가 분석 결과를 반환하지 않았습니다.');
  return out;
}
