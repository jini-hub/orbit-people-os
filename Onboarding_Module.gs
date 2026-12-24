/**
 * ORBIT People OS v1.4.1 · Onboarding Workflow Safety Update
 * Additive module. Existing ATS / People / Diagnosis / Performance data is not migrated or rewritten.
 */
var ORBIT_ONBOARDING_VERSION='1.4.2';
var ORBIT_ONBOARDING_TABLES=[
  'Onboarding','OnboardingChecklist','OnboardingTimeline','OnboardingMailLog',
  'OnboardingReview','OnboardingApproval','OnboardingPolicy'
];
var ORBIT_ONBOARDING_CACHE_PREFIX='ORBIT_ONB_V142_';

function onboardingNow_(){return new Date().toISOString();}
function onboardingDateOnly_(v){
  if(!v)return '';
  if(Object.prototype.toString.call(v)==='[object Date]')return Utilities.formatDate(v,Session.getScriptTimeZone()||'Asia/Seoul','yyyy-MM-dd');
  const s=String(v).trim();return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:s.slice(0,10);
}
function onboardingAddDays_(dateStr,days){
  const s=onboardingDateOnly_(dateStr);if(!s)return '';
  const p=s.split('-').map(Number),d=new Date(p[0],p[1]-1,p[2],12,0,0);d.setDate(d.getDate()+Number(days||0));
  return Utilities.formatDate(d,Session.getScriptTimeZone()||'Asia/Seoul','yyyy-MM-dd');
}
function onboardingToday_(){return Utilities.formatDate(new Date(),Session.getScriptTimeZone()||'Asia/Seoul','yyyy-MM-dd');}
function onboardingCompareDate_(a,b){a=onboardingDateOnly_(a);b=onboardingDateOnly_(b);if(!a||!b)return 0;return a===b?0:(a<b?-1:1);}
function onboardingRequireReached_(scheduledDate,label,payload){
  const scheduled=onboardingDateOnly_(scheduledDate),today=onboardingToday_();if(!scheduled||today>=scheduled)return true;
  payload=payload||{};const reason=String(payload.forceReason||'').trim();if(payload.force===true&&reason){return true;}
  throw new Error((label||'해당 단계')+' 예정일은 '+scheduled+'입니다. 예정일 전에는 완료할 수 없습니다. 조기 진행이 필요하면 사유를 입력해 강제 진행하세요.');
}
function onboardingRequireActualDate_(actualDate,label){const d=onboardingDateOnly_(actualDate);if(!d)throw new Error((label||'진행')+'일을 입력하세요.');if(d>onboardingToday_())throw new Error((label||'진행')+'일은 오늘 이후 날짜로 완료 처리할 수 없습니다.');return d;}
function onboardingHasReviewProgress_(rev){return !!(rev&&(rev.selfCompleted||rev.managerCompleted||rev.hrInterviewCompleted||rev.employeeConfirmed||rev.completedAt||(rev.stage==='DAY60'&&rev.improvementChecked)));}
function onboardingApprovalProgress_(a){return !!(a&&(a.managerStatus!=='PENDING'||a.hrStatus!=='PENDING'||a.finalStatus!=='PENDING'||a.result||a.approvedAt));}
function onboardingAuditEvent_(r,actor,type,label,meta){return onboardingTimelineAdd_(r.id,type,label,actor,meta||{});}
function onboardingClone_(v){return JSON.parse(JSON.stringify(v==null?null:v));}
function onboardingId_(prefix){return String(prefix||'ONB')+'-'+Utilities.getUuid();}
function onboardingTableAllowed_(name){if(ORBIT_ONBOARDING_TABLES.indexOf(name)<0)throw new Error('허용되지 않은 Onboarding 테이블입니다: '+name);return name;}
function onboardingCacheKey_(name){return ORBIT_ONBOARDING_CACHE_PREFIX+name;}
function onboardingInvalidate_(name){try{const c=CacheService.getScriptCache();if(name)c.remove(onboardingCacheKey_(name));else c.removeAll(ORBIT_ONBOARDING_TABLES.map(onboardingCacheKey_));}catch(e){}}
function onboardingEnsureTable_(name){
  onboardingTableAllowed_(name);const ss=SpreadsheetApp.openById(dbId_());let sh=ss.getSheetByName(name);
  if(!sh){sh=ss.insertSheet(name);sh.getRange(1,1,1,3).setValues([['id','version','data_json']]);sh.getRange(1,1,1,3).setFontWeight('bold').setBackground('#eef5ff');sh.setFrozenRows(1);sh.setColumnWidth(1,220);sh.setColumnWidth(2,90);sh.setColumnWidth(3,900);}
  return sh;
}
function onboardingRead_(name){
  onboardingTableAllowed_(name);const cache=CacheService.getScriptCache(),key=onboardingCacheKey_(name);let raw='';
  try{raw=cache.get(key)||'';if(raw)return JSON.parse(raw);}catch(e){try{cache.remove(key);}catch(_){} }
  const sh=onboardingEnsureTable_(name),last=sh.getLastRow();if(last<2)return [];
  const rows=sh.getRange(2,1,last-1,3).getValues().filter(r=>r[0]).map(r=>{try{return JSON.parse(r[2]);}catch(e){return null;}}).filter(Boolean);
  try{const j=JSON.stringify(rows);if(Utilities.newBlob(j).getBytes().length<90000)cache.put(key,j,45);}catch(e){}
  return rows;
}
function onboardingSave_(name,records){
  onboardingTableAllowed_(name);records=(records||[]).filter(Boolean);if(!records.length)return true;
  const sh=onboardingEnsureTable_(name),existing={},last=sh.getLastRow();
  if(last>=2)sh.getRange(2,1,last-1,1).getValues().forEach((r,i)=>{if(r[0])existing[String(r[0])]=i+2;});
  records.forEach(rec=>{if(!rec.id)throw new Error(name+' 레코드 id가 필요합니다.');rec.version=Number(rec.version||0)+1;rec.updatedAt=onboardingNow_();const row=[rec.id,rec.version,JSON.stringify(rec)];if(existing[String(rec.id)])sh.getRange(existing[String(rec.id)],1,1,3).setValues([row]);else sh.appendRow(row);});
  onboardingInvalidate_(name);return true;
}
function onboardingFind_(table,id){return onboardingRead_(table).find(x=>String(x.id)===String(id))||null;}
function onboardingActor_(token,permission){
  const st=orbitReadTables_(['Users','Orgs']),u=sessionUser_(token,st);if(permission&&!orbitHasPermission_(u,permission))throw new Error('권한이 필요합니다: '+permission);return {user:u,state:st};
}
function onboardingPolicyDefaults_(){
  return {
    id:'ONB-POLICY-DEFAULT',probationDays:60,day7Enabled:true,firstReviewDay:30,secondReviewDay:60,
    email:{senderName:'HR Team',senderEmail:'',subjectTemplate:'[입사안내] {{name}}님, 입사를 환영합니다.',bodyTemplate:'{{name}}님, 입사를 진심으로 환영합니다.\n입사일: {{hireDate}}\n문의사항은 HR 담당자에게 연락해주세요.',demoMode:true},
    preboardingChecklist:['입사일 확정','입사정보 확인','입사서류 요청','입사서류 수령 확인','급여기초정보 확인','People 정보 생성','조직배치','회사 이메일 준비','업무계정 준비','PC/장비 준비','사원증 준비','좌석 확인'],
    day1Checklist:['근로계약서 작성/체결 확인','개인정보 관련 동의 확인','인사정보 확인','급여기초정보 확인','비상연락처 확인','취업규칙/사규 안내','보안 관련 문서 확인','4대보험 관련 입사처리 확인','회사 이메일/계정 확인','PC 및 장비 지급 확인','사원증 확인','좌석 확인','조직정보 확인','People Master 최종확인'],
    createdAt:onboardingNow_(),updatedAt:onboardingNow_()
  };
}
function onboardingPolicy_(){let p=onboardingFind_('OnboardingPolicy','ONB-POLICY-DEFAULT');if(!p){p=onboardingPolicyDefaults_();onboardingSave_('OnboardingPolicy',[p]);}return p;}
function onboardingStageLabel_(stage){return ({DRAFT:'입사정보 설정',PREBOARDING:'Preboarding',DAY1:'Day 1',DAY7:'Day 7 Check-in',DAY30:'1차 시용평가',DAY60:'2차 시용평가',APPROVAL:'본채용 심사',COMPLETED:'완료',FOLLOWUP_REQUIRED:'부적합 후속처리',CLOSED:'종료',CANCELLED:'온보딩 취소'}[stage]||stage||'');}
function onboardingNextAction_(r){
  if(!r)return '';if(r.status==='DRAFT')return '입사정보 설정';if(r.status==='PREBOARDING')return 'Day 1 시작';if(r.status==='DAY1')return 'Day 7 Check-in';if(r.status==='DAY7')return '1차 시용평가';if(r.status==='DAY30')return '2차 시용평가';if(r.status==='DAY60')return '본채용 심사';if(r.status==='APPROVAL')return '승인 진행';if(r.status==='FOLLOWUP_REQUIRED')return 'HR 후속처리';if(r.status==='CANCELLED')return '취소됨';return '-';
}
function onboardingSummary_(records){
  records=records||onboardingRead_('Onboarding');const c={planned:0,day1:0,day7:0,review1:0,review2:0,approval:0,completed:0,cancelled:0,total:records.length,active:0};
  records.forEach(r=>{if(r.status==='CANCELLED'){c.cancelled++;return;}if(['COMPLETED','CLOSED'].indexOf(r.status)<0)c.active++;if(['DRAFT','PREBOARDING'].indexOf(r.status)>=0)c.planned++;else if(r.status==='DAY1')c.day1++;else if(r.status==='DAY7')c.day7++;else if(r.status==='DAY30')c.review1++;else if(r.status==='DAY60')c.review2++;else if(r.status==='APPROVAL')c.approval++;else if(r.status==='COMPLETED'||r.status==='CLOSED')c.completed++;});return c;
}
function onboardingPublicRecord_(r,orgs,users){
  if(!r)return null;orgs=orgs||[];users=users||[];const org=orgs.find(o=>o.id===r.orgId)||{},mgr=users.find(u=>u.id===r.managerId)||{},hr=users.find(u=>u.id===r.hrUserId)||{},approver=users.find(u=>u.id===r.finalApproverId)||{};
  return Object.assign(onboardingClone_(r),{stageLabel:onboardingStageLabel_(r.status),nextAction:onboardingNextAction_(r),orgName:org.name||'',managerName:mgr.name||'',hrName:hr.name||'',finalApproverName:approver.name||''});
}
function onboardingTimelineAdd_(onboardingId,type,label,actor,meta,effectiveDate){
  const rec={id:onboardingId_('ONT'),onboardingId:String(onboardingId),type:String(type||'EVENT'),label:String(label||type||'Event'),at:onboardingNow_(),effectiveDate:onboardingDateOnly_(effectiveDate)||onboardingNow_().slice(0,10),actorId:(actor&&actor.id)||'SYSTEM',actorName:(actor&&actor.name)||'SYSTEM',meta:meta||{}};onboardingSave_('OnboardingTimeline',[rec]);return rec;
}
function onboardingEmployeeHistory_(r,actor,type,label,meta){if(!r||!r.employeeId)return;try{orbitAppendHistory_('EmployeeHistory',actor,r.employeeId,type,null,{onboardingId:r.id,label:label,meta:meta||{}},onboardingNow_().slice(0,10));}catch(e){console.log('Onboarding EmployeeHistory warning: '+e.message);}}
function onboardingEnsureChecklistStage_(r,stage,labels){
  labels=(labels||[]).map(String).map(x=>x.trim()).filter(Boolean);const all=onboardingRead_('OnboardingChecklist'),existing=all.filter(x=>x.onboardingId===r.id&&x.stage===stage),keys={};existing.forEach(x=>keys[String(x.label||'').trim()]=true);let maxOrder=all.reduce((m,x)=>Math.max(m,Number(x.order||0)),0),add=[];
  labels.forEach(label=>{if(keys[label])return;add.push({id:onboardingId_('ONC'),onboardingId:r.id,stage:stage,label:label,status:'TODO',assigneeId:r.hrUserId||'',completedAt:'',memo:'',order:++maxOrder,createdAt:onboardingNow_()});keys[label]=true;});if(add.length)onboardingSave_('OnboardingChecklist',add);return existing.concat(add);
}
function onboardingSeedChecklist_(r,policy){policy=policy||onboardingPolicy_();return onboardingEnsureChecklistStage_(r,'PREBOARDING',policy.preboardingChecklist||[]).concat(onboardingEnsureChecklistStage_(r,'DAY1',policy.day1Checklist||[]));}
function onboardingChecklistComplete_(r,stage){const rows=onboardingRead_('OnboardingChecklist').filter(x=>x.onboardingId===r.id&&x.stage===stage);return {total:rows.length,done:rows.filter(x=>x.status==='DONE').length,complete:rows.length>0&&rows.every(x=>x.status==='DONE')};}
function onboardingEnsureReviews_(r){
  const all=onboardingRead_('OnboardingReview'),out=[];
  ['DAY30','DAY60'].forEach(stage=>{let x=all.find(v=>v.onboardingId===r.id&&v.stage===stage);if(!x){x={id:'ONR-'+r.id+'-'+stage,onboardingId:r.id,stage:stage,selfCompleted:false,selfCompletedAt:'',managerCompleted:false,managerCompletedAt:'',improvementChecked:stage==='DAY30',improvementCheckedAt:'',hrInterviewCompleted:false,hrInterviewAt:'',employeeConfirmed:false,employeeConfirmedAt:'',externalDocumentNo:'',externalDocumentUrl:'',memo:'',completedAt:'',createdAt:onboardingNow_()};onboardingSave_('OnboardingReview',[x]);}out.push(x);});return out;
}
function onboardingEnsureApproval_(r){let a=onboardingRead_('OnboardingApproval').find(x=>x.onboardingId===r.id);if(!a){a={id:'ONA-'+r.id,onboardingId:r.id,managerStatus:'PENDING',managerAt:'',hrStatus:'PENDING',hrAt:'',finalStatus:'PENDING',finalAt:'',result:'',approvedAt:'',documentNo:'',documentUrl:'',managerOpinion:'',hrOpinion:'',createdAt:onboardingNow_()};onboardingSave_('OnboardingApproval',[a]);}return a;}
function onboardingCandidateSnapshot_(c){
  c=c||{};let job=null;try{const st=atsLoadState_()||{};job=(st.jobs||[]).find(j=>String(j.id)===String(c.job))||null;}catch(e){}
  return {candidateId:String(c.id||''),name:String(c.name||'').trim(),email:normalizeEmail_(c.email||''),phone:String(c.phone||'').trim(),position:String(c.position||(job&&job.title)||'').trim(),careerYears:Number(c.years||0)||0};
}

/** ATS final candidate -> Onboarding draft. Does not create a People employee yet. */
function orbitOnboardingCreateFromCandidate(token,c){
  const ctx=onboardingActor_(token,'MANAGE_RECRUIT'),actor=ctx.user,snap=onboardingCandidateSnapshot_(c);if(!snap.candidateId)throw new Error('지원자 ID가 필요합니다.');if(!snap.name||!snap.email)throw new Error('지원자 이름과 이메일이 필요합니다.');
  const list=onboardingRead_('Onboarding'),old=list.find(x=>String(x.candidateId)===snap.candidateId&&x.status!=='CANCELLED')||list.find(x=>normalizeEmail_(x.email)===snap.email&&['COMPLETED','CLOSED','CANCELLED'].indexOf(x.status)<0);if(old)return {existed:true,onboardingId:old.id,status:old.status};
  const now=onboardingNow_(),r={id:onboardingId_('ONB'),personId:'PER-CAND-'+snap.candidateId,candidateId:snap.candidateId,employeeId:'',name:snap.name,email:snap.email,phone:snap.phone,position:snap.position,careerYears:snap.careerYears,status:'DRAFT',hireDate:'',orgId:'',grade:'사원',title:snap.position,positionRole:'EMPLOYEE',managerId:'',employmentType:'정규직',hrUserId:actor.id,finalApproverId:'',probationDays:60,day1Date:'',day7Date:'',day30Date:'',day60Date:'',day1StartedAt:'',day1StartedBy:'',day1EmployeeCreated:false,source:'ATS',createdAt:now,updatedAt:now};
  onboardingSave_('Onboarding',[r]);onboardingTimelineAdd_(r.id,'ATS_TRANSFER','ATS 최종합격 → Onboarding 입사전환',actor,{candidateId:snap.candidateId});return {created:true,onboardingId:r.id,status:r.status};
}
function onboardingUnlinkCandidate_(r){
  if(!r||!r.candidateId)return false;try{const st=atsLoadState_()||{},list=st.candidates||[],c=list.find(x=>String(x.id)===String(r.candidateId));if(!c)return false;c.onboardingId='';c.onboardingStatus='';c.updated='온보딩 전환 취소';atsSaveState_(st);return true;}catch(e){console.log('ATS Onboarding unlink warning: '+e.message);return false;}
}

function orbitOnboardingAdminBootstrap(token){
  const ctx=onboardingActor_(token,'MANAGE_ONBOARDING'),users=(ctx.state.Users||[]).map(publicUser_),orgs=(ctx.state.Orgs||[]).filter(o=>o.active!==false).map(onboardingClone_),records=onboardingRead_('Onboarding').map(r=>onboardingPublicRecord_(r,orgs,users)).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  return {version:ORBIT_ONBOARDING_VERSION,records:records,summary:onboardingSummary_(records),users:users,orgs:orgs,policy:onboardingPolicy_(),loadedAt:onboardingNow_()};
}
function orbitOnboardingDetail(token,onboardingId){
  const ctx=onboardingActor_(token,'MANAGE_ONBOARDING'),r=onboardingFind_('Onboarding',onboardingId);if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');const users=(ctx.state.Users||[]).map(publicUser_),orgs=(ctx.state.Orgs||[]).filter(o=>o.active!==false).map(onboardingClone_);
  return {record:onboardingPublicRecord_(r,orgs,users),checklist:onboardingRead_('OnboardingChecklist').filter(x=>x.onboardingId===r.id).sort((a,b)=>Number(a.order||0)-Number(b.order||0)),timeline:onboardingRead_('OnboardingTimeline').filter(x=>x.onboardingId===r.id).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||''))),mailLog:onboardingRead_('OnboardingMailLog').filter(x=>x.onboardingId===r.id).sort((a,b)=>String(b.sentAt||'').localeCompare(String(a.sentAt||''))),reviews:onboardingEnsureReviews_(r),approval:onboardingEnsureApproval_(r),policy:onboardingPolicy_(),users:users,orgs:orgs};
}
function onboardingSetStatus_(r,status,actor,label,meta){r.status=status;r.updatedAt=onboardingNow_();onboardingSave_('Onboarding',[r]);onboardingTimelineAdd_(r.id,status,label||onboardingStageLabel_(status),actor,meta||{});onboardingEmployeeHistory_(r,actor,'ONBOARDING_'+status,label||onboardingStageLabel_(status),meta||{});return r;}
function onboardingSaveSetup_(r,payload,actor){
  payload=payload||{};if(!payload.hireDate)throw new Error('입사예정일을 입력하세요.');if(!payload.orgId)throw new Error('소속을 선택하세요.');
  const previousStatus=r.status||'DRAFT';
  r.hireDate=onboardingDateOnly_(payload.hireDate);r.orgId=String(payload.orgId||'');r.grade=String(payload.grade||'사원');r.title=String(payload.title||r.position||'');r.position=String(payload.position||r.position||r.title||'');r.positionRole=String(payload.positionRole||'EMPLOYEE');r.managerId=String(payload.managerId||'');r.employmentType=String(payload.employmentType||'정규직');r.hrUserId=String(payload.hrUserId||actor.id);r.finalApproverId=String(payload.finalApproverId||'');r.employeeNo=String(payload.employeeNo||r.employeeNo||'');
  const p=onboardingPolicy_(),prob=Number(payload.probationDays||p.probationDays||60);r.probationDays=prob;r.day1Date=r.hireDate;r.day7Date=p.day7Enabled===false?'':onboardingAddDays_(r.hireDate,7);r.day30Date=onboardingAddDays_(r.hireDate,Number(p.firstReviewDay||30));r.day60Date=onboardingAddDays_(r.hireDate,Number(p.secondReviewDay||prob||60));if(['DRAFT','PREBOARDING'].indexOf(previousStatus)>=0)r.status='PREBOARDING';r.updatedAt=onboardingNow_();onboardingSave_('Onboarding',[r]);onboardingSeedChecklist_(r,p);onboardingEnsureReviews_(r);onboardingEnsureApproval_(r);onboardingTimelineAdd_(r.id,previousStatus==='DRAFT'?'PREBOARDING':'SETUP_UPDATE',previousStatus==='DRAFT'?'입사정보 설정 완료 · Preboarding 시작':'입사정보 업데이트',actor,{hireDate:r.hireDate,orgId:r.orgId});return r;
}
function onboardingCreateEmployee_(r,actor){
  const st=orbitReadTables_(['Users','Orgs']);let u=(st.Users||[]).find(x=>String(x.id)===String(r.employeeId||''))||(st.Users||[]).find(x=>normalizeEmail_(x.email)===normalizeEmail_(r.email));
  if(u){r.employeeId=u.id;r.personId=r.personId||('PER-USR-'+u.id);if(u.active===false){u.active=true;u.leftAt='';u.terminationReason='';saveRecords_('Users',[u]);}return {user:u,existed:true};}
  const org=(st.Orgs||[]).find(o=>o.id===r.orgId&&o.active!==false);if(!org)throw new Error('Onboarding에 지정된 소속 조직을 찾을 수 없습니다.');
  u={id:'USR-'+Utilities.getUuid(),employeeNo:r.employeeNo||('NEW-'+new Date().getTime()),name:r.name,email:normalizeEmail_(r.email),grade:r.grade||'사원',title:r.title||r.position||'',orgId:r.orgId,positionRole:r.positionRole||'EMPLOYEE',systemRoles:[],permissionOverrides:{allow:[],deny:[]},managerId:r.managerId||org.leaderUserId||'',active:true,locked:false,evaluationEligible:false,hireDate:r.hireDate||onboardingNow_().slice(0,10),leftAt:'',lastRehireAt:'',terminationReason:'',createdAt:onboardingNow_(),sourceCandidateId:r.candidateId||'',onboardingId:r.id,employmentStatus:'PROBATION'};
  setPassword_(u,tempPassword_(),true);saveRecords_('Users',[u]);audit_(actor,'USER_SAVE','Users',u.id,null,publicUser_(u));r.employeeId=u.id;r.personId=r.personId||('PER-USR-'+u.id);return {user:u,created:true};
}
function onboardingReviewComplete_(rev){return !!(rev.selfCompleted&&rev.managerCompleted&&rev.hrInterviewCompleted&&(rev.stage!=='DAY60'||rev.improvementChecked)&&(rev.stage!=='DAY30'||rev.employeeConfirmed));}
function onboardingDownstreamStarted_(r,stage){const reviews=onboardingEnsureReviews_(r),r30=reviews.find(x=>x.stage==='DAY30'),r60=reviews.find(x=>x.stage==='DAY60'),a=onboardingEnsureApproval_(r);if(stage==='DAY1')return !!((r.day7Checkin&&r.day7Checkin.completed)||onboardingHasReviewProgress_(r30)||onboardingHasReviewProgress_(r60)||onboardingApprovalProgress_(a));if(stage==='DAY7')return !!(onboardingHasReviewProgress_(r30)||onboardingHasReviewProgress_(r60)||onboardingApprovalProgress_(a));if(stage==='DAY30')return !!(onboardingHasReviewProgress_(r60)||onboardingApprovalProgress_(a));if(stage==='DAY60')return onboardingApprovalProgress_(a);return false;}
function onboardingMaybeAdvanceReview_(r,rev,actor){
  if(!onboardingReviewComplete_(rev))return r;if(!rev.completedAt){rev.completedAt=onboardingNow_();onboardingSave_('OnboardingReview',[rev]);onboardingTimelineAdd_(r.id,rev.stage+'_COMPLETE',(rev.stage==='DAY30'?'1차':'2차')+' 시용평가 완료',actor,{reviewId:rev.id});onboardingEmployeeHistory_(r,actor,'ONBOARDING_'+rev.stage+'_COMPLETE',(rev.stage==='DAY30'?'1차':'2차')+' 시용평가 완료',{});}
  if(rev.stage==='DAY30'&&['DAY1','DAY7','DAY30'].indexOf(r.status)>=0){r.status='DAY60';onboardingSave_('Onboarding',[r]);}
  if(rev.stage==='DAY60'&&r.status!=='APPROVAL'&&r.status!=='COMPLETED'){r.status='APPROVAL';onboardingSave_('Onboarding',[r]);onboardingTimelineAdd_(r.id,'APPROVAL','본채용 심사 시작',actor,{});}return r;
}

function orbitOnboardingAdminAction(token,action,payload){ ORBIT_ISSUED_TEMP_PASSWORD=''; const result=orbitOnboardingAdminAction_(token,action,payload); if(result&&typeof result==='object'&&ORBIT_ISSUED_TEMP_PASSWORD) result.issuedTempPassword=ORBIT_ISSUED_TEMP_PASSWORD; return result; }
function orbitOnboardingAdminAction_(token,action,payload){
  const ctx=onboardingActor_(token,'MANAGE_ONBOARDING'),actor=ctx.user;payload=payload||{};const id=String(payload.onboardingId||payload.id||''),r=id?onboardingFind_('Onboarding',id):null;
  if(action==='setup.save'){if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(r.status==='CANCELLED')throw new Error('취소된 Onboarding은 수정할 수 없습니다.');onboardingSaveSetup_(r,payload,actor);return orbitOnboardingDetail(token,r.id);}
  if(action==='onboarding.cancel'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(['DRAFT','PREBOARDING'].indexOf(r.status)<0||r.employeeId)throw new Error('Day 1 시작 전의 입사예정 대상만 Onboarding 취소가 가능합니다.');const reason=String(payload.reason||'').trim();if(!reason)throw new Error('취소 사유를 입력하세요.');r.cancellation={reason:reason,cancelledAt:onboardingNow_(),cancelledBy:actor.id,cancelledByName:actor.name||''};onboardingSetStatus_(r,'CANCELLED',actor,'Onboarding 취소',{reason:reason});const unlinked=onboardingUnlinkCandidate_(r);r.atsUnlinked=!!unlinked;onboardingSave_('Onboarding',[r]);return orbitOnboardingDetail(token,r.id);
  }
  if(action==='mail.demo'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(r.status==='CANCELLED')throw new Error('취소된 Onboarding입니다.');const p=onboardingPolicy_(),to=normalizeEmail_(payload.to||r.email);if(!to)throw new Error('수신 이메일이 필요합니다.');const log={id:onboardingId_('ONM'),onboardingId:r.id,sentAt:onboardingNow_(),senderName:String(payload.senderName||p.email.senderName||actor.name||'HR'),senderEmail:String(payload.senderEmail||p.email.senderEmail||''),to:to,subject:String(payload.subject||''),body:String(payload.body||''),status:'DEMO_SENT',hrUserId:actor.id,hrName:actor.name||'',demoMode:true};onboardingSave_('OnboardingMailLog',[log]);onboardingTimelineAdd_(r.id,'MAIL_DEMO','입사안내 메일 Demo 발송 처리',actor,{to:to,subject:log.subject});return orbitOnboardingDetail(token,r.id);
  }
  if(action==='checklist.update'){
    const item=onboardingFind_('OnboardingChecklist',payload.checklistId);if(!item)throw new Error('Checklist 항목을 찾을 수 없습니다.');const owner=onboardingFind_('Onboarding',item.onboardingId);if(owner&&owner.status==='CANCELLED')throw new Error('취소된 Onboarding입니다.');const allowed=['TODO','DOING','DONE'],before=item.status,status=String(payload.status||item.status||'TODO').toUpperCase();if(allowed.indexOf(status)<0)throw new Error('Checklist 상태가 올바르지 않습니다.');item.status=status;item.assigneeId=String(payload.assigneeId||item.assigneeId||actor.id);item.memo=String(payload.memo==null?item.memo||'':payload.memo);item.completedAt=status==='DONE'?(item.completedAt||onboardingNow_()):'';onboardingSave_('OnboardingChecklist',[item]);if(before!==status&&owner)onboardingTimelineAdd_(owner.id,'CHECKLIST_'+status,(item.stage==='DAY1'?'Day 1 HR':'Preboarding')+' Checklist · '+item.label+' → '+({TODO:'미진행',DOING:'진행중',DONE:'완료'}[status]),actor,{checklistId:item.id,stage:item.stage,before:before,after:status});return orbitOnboardingDetail(token,item.onboardingId);
  }
  if(action==='day1.activate'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(r.status==='CANCELLED')throw new Error('취소된 Onboarding입니다.');if(!r.hireDate||!r.orgId)throw new Error('먼저 입사정보를 저장하세요.');if(r.employeeId&&r.status==='DAY1')throw new Error('Day 1이 이미 시작되었습니다.');onboardingRequireReached_(r.day1Date||r.hireDate,'Day 1',payload);const made=onboardingCreateEmployee_(r,actor);r.day1StartedAt=onboardingNow_();r.day1StartedBy=actor.id;r.day1EmployeeCreated=!!made.created;r.day1ForceReason=String(payload.forceReason||'');onboardingSave_('Onboarding',[r]);onboardingSetStatus_(r,'DAY1',actor,'Day 1 · 입사 및 People 계정 연결',{employeeId:r.employeeId,earlyOverride:!!payload.force,forceReason:r.day1ForceReason});return Object.assign(orbitOnboardingDetail(token,r.id),{employeeCreated:!!made.created,employeeExisted:!!made.existed,employeeId:r.employeeId});
  }
  if(action==='day1.reopen'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(r.status!=='DAY1')throw new Error('Day 1 단계에서만 재오픈할 수 있습니다.');if(onboardingDownstreamStarted_(r,'DAY1'))throw new Error('Day 7 이후 진행기록이 있어 Day 1을 되돌릴 수 없습니다. 먼저 이후 단계를 재오픈하세요.');const reason=String(payload.reason||'').trim();if(!reason)throw new Error('재오픈 사유를 입력하세요.');if(r.employeeId){const st=orbitReadTables_(['Users','Orgs']),u=(st.Users||[]).find(x=>x.id===r.employeeId);if(u&&u.onboardingId===r.id){u.active=false;u.employmentStatus='ONBOARDING_REOPENED';u.onboardingReopenedAt=onboardingNow_();saveRecords_('Users',[u]);audit_(actor,'USER_SAVE','Users',u.id,null,publicUser_(u));}}r.day1ReopenedAt=onboardingNow_();r.day1ReopenReason=reason;r.day1StartedAt='';r.day1StartedBy='';onboardingSetStatus_(r,'PREBOARDING',actor,'Day 1 시작 취소 · Preboarding 재오픈',{reason:reason,employeeId:r.employeeId||''});return orbitOnboardingDetail(token,r.id);
  }
  if(action==='day7.save'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(!r.employeeId||['PREBOARDING','DRAFT'].indexOf(r.status)>=0)throw new Error('Day 1을 먼저 시작하세요.');const actual=onboardingRequireActualDate_(payload.date,'Day 7 Check-in');onboardingRequireReached_(r.day7Date,'Day 7 Check-in',payload);const method=String(payload.method||'').trim();if(!method)throw new Error('Day 7 진행방식을 선택하세요.');r.day7Checkin={date:actual,method:method,completed:true,memo:String(payload.memo||''),hrUserId:actor.id,updatedAt:onboardingNow_(),forceReason:String(payload.forceReason||'')};onboardingSetStatus_(r,'DAY7',actor,'Day 7 HR Check-in 완료',{method:method,date:actual,earlyOverride:!!payload.force,forceReason:r.day7Checkin.forceReason});return orbitOnboardingDetail(token,r.id);
  }
  if(action==='day7.reopen'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(!(r.day7Checkin&&r.day7Checkin.completed))throw new Error('완료된 Day 7 Check-in이 없습니다.');if(onboardingDownstreamStarted_(r,'DAY7'))throw new Error('Day 30 이후 진행기록이 있어 Day 7을 되돌릴 수 없습니다. 먼저 이후 단계를 재오픈하세요.');const reason=String(payload.reason||'').trim();if(!reason)throw new Error('재오픈 사유를 입력하세요.');r.day7Checkin.completed=false;r.day7Checkin.reopenedAt=onboardingNow_();r.day7Checkin.reopenReason=reason;r.day7Checkin.updatedAt=onboardingNow_();onboardingSetStatus_(r,'DAY1',actor,'Day 7 Check-in 완료 취소 · 재오픈',{reason:reason});return orbitOnboardingDetail(token,r.id);
  }
  if(action==='review.update'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');const stage=String(payload.stage||'').toUpperCase();if(['DAY30','DAY60'].indexOf(stage)<0)throw new Error('평가 단계가 올바르지 않습니다.');const rev=onboardingEnsureReviews_(r).find(x=>x.stage===stage),schedule=stage==='DAY30'?r.day30Date:r.day60Date;let settingTrue=false,settingFalse=false;['selfCompleted','managerCompleted','improvementChecked','hrInterviewCompleted','employeeConfirmed'].forEach(k=>{if(payload[k]===true)settingTrue=true;if(payload[k]===false)settingFalse=true;});if(settingTrue)onboardingRequireReached_(schedule,stage==='DAY30'?'Day 30 1차 시용평가':'Day 60 2차 시용평가',payload);if(settingFalse&&rev.completedAt&&onboardingDownstreamStarted_(r,stage))throw new Error((stage==='DAY30'?'Day 60':'본채용 심사')+' 진행기록이 있어 완료 상태를 취소할 수 없습니다.');const beforeComplete=onboardingReviewComplete_(rev),tm={selfCompleted:'selfCompletedAt',managerCompleted:'managerCompletedAt',improvementChecked:'improvementCheckedAt',hrInterviewCompleted:'hrInterviewAt',employeeConfirmed:'employeeConfirmedAt'};['selfCompleted','managerCompleted','improvementChecked','hrInterviewCompleted','employeeConfirmed'].forEach(k=>{if(payload[k]!==undefined){rev[k]=!!payload[k];rev[tm[k]]=payload[k]?(rev[tm[k]]||onboardingNow_()):'';}});if(payload.externalDocumentNo!==undefined)rev.externalDocumentNo=String(payload.externalDocumentNo||'');if(payload.externalDocumentUrl!==undefined)rev.externalDocumentUrl=String(payload.externalDocumentUrl||'');if(payload.memo!==undefined)rev.memo=String(payload.memo||'');const afterComplete=onboardingReviewComplete_(rev);if(beforeComplete&&!afterComplete){rev.completedAt='';rev.reopenedAt=onboardingNow_();rev.reopenReason=String(payload.reopenReason||'수정/취소');onboardingTimelineAdd_(r.id,stage+'_REOPEN',(stage==='DAY30'?'1차':'2차')+' 시용평가 재오픈',actor,{reason:rev.reopenReason});if(stage==='DAY30')r.status='DAY30';else r.status='DAY60';onboardingSave_('Onboarding',[r]);}onboardingSave_('OnboardingReview',[rev]);if(stage==='DAY30'&&['DAY1','DAY7'].indexOf(r.status)>=0){r.status='DAY30';onboardingSave_('Onboarding',[r]);}if(stage==='DAY60'&&r.status==='DAY30'){r.status='DAY60';onboardingSave_('Onboarding',[r]);}onboardingMaybeAdvanceReview_(r,rev,actor);return orbitOnboardingDetail(token,r.id);
  }
  if(action==='approval.update'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');const reviews=onboardingEnsureReviews_(r),rev60=reviews.find(x=>x.stage==='DAY60');if(!onboardingReviewComplete_(rev60))throw new Error('Day 60 2차 시용평가를 먼저 완료하세요.');const a=onboardingEnsureApproval_(r);['managerStatus','hrStatus','finalStatus'].forEach(k=>{if(payload[k]!==undefined){const v=String(payload[k]||'PENDING').toUpperCase();if(['PENDING','APPROVED','REJECTED'].indexOf(v)<0)throw new Error('승인 상태가 올바르지 않습니다.');a[k]=v;a[k.replace('Status','At')]=v==='PENDING'?'':onboardingNow_();}});['documentNo','documentUrl','managerOpinion','hrOpinion'].forEach(k=>{if(payload[k]!==undefined)a[k]=String(payload[k]||'');});if(a.managerStatus==='APPROVED'&&a.hrStatus==='APPROVED'&&a.finalStatus==='APPROVED')a.approvedAt=a.approvedAt||onboardingNow_();onboardingSave_('OnboardingApproval',[a]);if(r.status!=='APPROVAL'){r.status='APPROVAL';onboardingSave_('Onboarding',[r]);}return orbitOnboardingDetail(token,r.id);
  }
  if(action==='outcome.fit'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');const a=onboardingEnsureApproval_(r);if(!(a.managerStatus==='APPROVED'&&a.hrStatus==='APPROVED'&&a.finalStatus==='APPROVED'))throw new Error('관리자 · HR · 최종승인자 승인이 모두 완료되어야 합니다.');if(!r.employeeId)onboardingCreateEmployee_(r,actor);const st=orbitReadTables_(['Users','Orgs']),u=(st.Users||[]).find(x=>x.id===r.employeeId);if(u){u.evaluationEligible=true;u.employmentStatus='EMPLOYEE';u.active=true;saveRecords_('Users',[u]);audit_(actor,'USER_SAVE','Users',u.id,null,publicUser_(u));}a.result='FIT';a.approvedAt=a.approvedAt||onboardingNow_();onboardingSave_('OnboardingApproval',[a]);onboardingSetStatus_(r,'COMPLETED',actor,'시용기간 종료 / 본채용 확정',{result:'FIT'});return orbitOnboardingDetail(token,r.id);
  }
  if(action==='outcome.unfit'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');const a=onboardingEnsureApproval_(r);a.result='UNFIT';a.approvedAt=onboardingNow_();onboardingSave_('OnboardingApproval',[a]);r.followup={type:String(payload.followupType||'기타'),processDate:onboardingDateOnly_(payload.processDate)||onboardingNow_().slice(0,10),leaveDate:onboardingDateOnly_(payload.leaveDate),memo:String(payload.memo||''),documentNo:String(payload.documentNo||''),documentUrl:String(payload.documentUrl||'')};onboardingSetStatus_(r,'FOLLOWUP_REQUIRED',actor,'본채용 부적합 · HR 후속처리 필요',{followupType:r.followup.type});return orbitOnboardingDetail(token,r.id);
  }
  if(action==='outcome.close'){
    if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');if(r.status!=='FOLLOWUP_REQUIRED')throw new Error('부적합 후속처리 상태에서만 종료할 수 있습니다.');onboardingSetStatus_(r,'CLOSED',actor,'Onboarding 후속처리 종료',{followup:r.followup||{}});return orbitOnboardingDetail(token,r.id);
  }
  if(action==='policy.save'){
    const p=onboardingPolicy_();p.probationDays=Math.max(1,Number(payload.probationDays||p.probationDays||60));p.day7Enabled=payload.day7Enabled!==false;p.firstReviewDay=Math.max(1,Number(payload.firstReviewDay||p.firstReviewDay||30));p.secondReviewDay=Math.max(p.firstReviewDay,Number(payload.secondReviewDay||p.secondReviewDay||60));p.email=Object.assign({},p.email||{},payload.email||{});if(Array.isArray(payload.preboardingChecklist))p.preboardingChecklist=payload.preboardingChecklist.map(String).map(x=>x.trim()).filter(Boolean);if(Array.isArray(payload.day1Checklist))p.day1Checklist=payload.day1Checklist.map(String).map(x=>x.trim()).filter(Boolean);onboardingSave_('OnboardingPolicy',[p]);return {ok:true,policy:p};
  }
  throw new Error('지원하지 않는 Onboarding 작업입니다: '+action);
}

/** People Portal: Welcome / self review / review confirmation / manager/final approver tasks. */
function orbitOnboardingMyView(token){
  const ctx=onboardingActor_(token,'ACCESS_PEOPLE_PORTAL'),u=ctx.user,records=onboardingRead_('Onboarding'),mine=records.find(r=>r.employeeId===u.id)||records.find(r=>normalizeEmail_(r.email)===normalizeEmail_(u.email)&&['COMPLETED','CLOSED'].indexOf(r.status)<0)||null,allReviews=onboardingRead_('OnboardingReview'),approvals=onboardingRead_('OnboardingApproval');
  const managerTasks=records.filter(r=>r.managerId===u.id&&['DAY30','DAY60','APPROVAL'].indexOf(r.status)>=0).map(r=>({record:onboardingPublicRecord_(r,ctx.state.Orgs||[],ctx.state.Users||[]),reviews:allReviews.filter(x=>x.onboardingId===r.id),approval:approvals.find(x=>x.onboardingId===r.id)||null}));
  const approverTasks=records.filter(r=>r.finalApproverId===u.id&&r.status==='APPROVAL').map(r=>({record:onboardingPublicRecord_(r,ctx.state.Orgs||[],ctx.state.Users||[]),approval:approvals.find(x=>x.onboardingId===r.id)||null}));
  return {mine:mine?onboardingPublicRecord_(mine,ctx.state.Orgs||[],ctx.state.Users||[]):null,reviews:mine?allReviews.filter(x=>x.onboardingId===mine.id):[],managerTasks:managerTasks,approverTasks:approverTasks};
}
function orbitOnboardingPeopleAction(token,action,payload){
  const ctx=onboardingActor_(token,'ACCESS_PEOPLE_PORTAL'),u=ctx.user;payload=payload||{};const r=onboardingFind_('Onboarding',payload.onboardingId);if(!r)throw new Error('Onboarding 대상을 찾을 수 없습니다.');
  if(action==='selfReview.complete'||action==='review.confirm'){
    if(r.employeeId!==u.id&&normalizeEmail_(r.email)!==normalizeEmail_(u.email))throw new Error('본인의 Onboarding 평가만 처리할 수 있습니다.');const stage=String(payload.stage||'DAY30').toUpperCase(),rev=onboardingEnsureReviews_(r).find(x=>x.stage===stage);if(!rev)throw new Error('평가 정보를 찾을 수 없습니다.');onboardingRequireReached_(stage==='DAY30'?r.day30Date:r.day60Date,stage==='DAY30'?'Day 30 1차 시용평가':'Day 60 2차 시용평가',{});if(action==='selfReview.complete'){rev.selfCompleted=true;rev.selfCompletedAt=onboardingNow_();}else{if(stage!=='DAY30')throw new Error('평가내용 확인은 1차 시용평가에서 사용합니다.');rev.employeeConfirmed=true;rev.employeeConfirmedAt=onboardingNow_();}onboardingSave_('OnboardingReview',[rev]);onboardingTimelineAdd_(r.id,action==='selfReview.complete'?stage+'_SELF_COMPLETE':stage+'_EMPLOYEE_CONFIRM',action==='selfReview.complete'?'시용근로자 자기평가 완료':'직원 평가내용 확인',u,{stage:stage});onboardingMaybeAdvanceReview_(r,rev,u);return orbitOnboardingMyView(token);
  }
  if(action==='managerReview.complete'){
    if(r.managerId!==u.id)throw new Error('직속 상급관리자만 처리할 수 있습니다.');const stage=String(payload.stage||'DAY30').toUpperCase();onboardingRequireReached_(stage==='DAY30'?r.day30Date:r.day60Date,stage==='DAY30'?'Day 30 1차 시용평가':'Day 60 2차 시용평가',{});const rev=onboardingEnsureReviews_(r).find(x=>x.stage===stage);rev.managerCompleted=true;rev.managerCompletedAt=onboardingNow_();if(stage==='DAY60'&&payload.improvementChecked!==false){rev.improvementChecked=true;rev.improvementCheckedAt=onboardingNow_();}onboardingSave_('OnboardingReview',[rev]);onboardingTimelineAdd_(r.id,stage+'_MANAGER_COMPLETE','직속 상급관리자 평가 완료',u,{stage:stage});onboardingMaybeAdvanceReview_(r,rev,u);return orbitOnboardingMyView(token);
  }
  if(action==='approval.manager'){
    if(r.managerId!==u.id)throw new Error('직속 상급관리자만 처리할 수 있습니다.');const rev60=onboardingEnsureReviews_(r).find(x=>x.stage==='DAY60');if(!onboardingReviewComplete_(rev60))throw new Error('Day 60 2차 시용평가를 먼저 완료하세요.');const a=onboardingEnsureApproval_(r);a.managerStatus='APPROVED';a.managerAt=onboardingNow_();a.managerOpinion=String(payload.opinion||a.managerOpinion||'');onboardingSave_('OnboardingApproval',[a]);onboardingTimelineAdd_(r.id,'APPROVAL_MANAGER','본채용 심사 · 관리자 작성 완료',u,{});return orbitOnboardingMyView(token);
  }
  if(action==='approval.final'){
    if(r.finalApproverId!==u.id)throw new Error('지정된 최종 승인자만 처리할 수 있습니다.');const rev60=onboardingEnsureReviews_(r).find(x=>x.stage==='DAY60');if(!onboardingReviewComplete_(rev60))throw new Error('Day 60 2차 시용평가를 먼저 완료하세요.');const a=onboardingEnsureApproval_(r);a.finalStatus=String(payload.approved===false?'REJECTED':'APPROVED');a.finalAt=onboardingNow_();onboardingSave_('OnboardingApproval',[a]);onboardingTimelineAdd_(r.id,'APPROVAL_FINAL','본채용 심사 · 최종 승인자 처리',u,{status:a.finalStatus});return orbitOnboardingMyView(token);
  }
  throw new Error('지원하지 않는 Onboarding People 작업입니다.');
}

/** Non-destructive v1.4.1 upgrade. Preserves v1.4.0 records and backfills safety/checklist defaults only. */
function ORBIT_upgrade_v141(){
  const lock=LockService.getScriptLock();lock.waitLock(30000);try{ORBIT_ONBOARDING_TABLES.forEach(onboardingEnsureTable_);let p=onboardingPolicy_(),d=onboardingPolicyDefaults_();if(!Array.isArray(p.preboardingChecklist)||!p.preboardingChecklist.length)p.preboardingChecklist=d.preboardingChecklist.slice();if(!Array.isArray(p.day1Checklist)||!p.day1Checklist.length)p.day1Checklist=d.day1Checklist.slice();p.probationDays=Number(p.probationDays||60);p.firstReviewDay=Number(p.firstReviewDay||30);p.secondReviewDay=Number(p.secondReviewDay||60);p.day7Enabled=p.day7Enabled!==false;onboardingSave_('OnboardingPolicy',[p]);let backfilled=0;onboardingRead_('Onboarding').filter(r=>r.status!=='CANCELLED').forEach(r=>{const before=onboardingRead_('OnboardingChecklist').filter(x=>x.onboardingId===r.id).length;onboardingSeedChecklist_(r,p);const after=onboardingRead_('OnboardingChecklist').filter(x=>x.onboardingId===r.id).length;if(after>before)backfilled+=after-before;});PropertiesService.getScriptProperties().setProperty('ORBIT_VERSION',ORBIT_ONBOARDING_VERSION);onboardingInvalidate_();return {ok:true,version:ORBIT_ONBOARDING_VERSION,tables:ORBIT_ONBOARDING_TABLES.slice(),policyId:p.id,checklistBackfilled:backfilled,checkedAt:onboardingNow_()};}finally{lock.releaseLock();}
}
function ORBIT_selfTest_v141(){
  const report={ok:true,version:ORBIT_ONBOARDING_VERSION,checks:[],at:onboardingNow_()};function check(name,fn){try{const d=fn();report.checks.push({name:name,ok:true,detail:d===undefined?'OK':d});}catch(e){report.ok=false;report.checks.push({name:name,ok:false,error:e&&e.message?e.message:String(e)});}}
  check('v1.3 core preserved',()=>{if(typeof orbitAdminLogin!=='function'||typeof orbitPeopleLogin!=='function'||typeof orbitAtsLoadState!=='function'||typeof orbitPeopleAdminView!=='function'||typeof api!=='function')throw new Error('v1.3 core entry point 누락');return 'core entry points available';});
  check('Onboarding sheets',()=>{const ss=SpreadsheetApp.openById(dbId_()),missing=ORBIT_ONBOARDING_TABLES.filter(n=>!ss.getSheetByName(n));if(missing.length)throw new Error('누락 시트: '+missing.join(', '));return ORBIT_ONBOARDING_TABLES.length+' sheets';});
  check('Onboarding policy + Day1 checklist',()=>{const p=onboardingPolicy_();if(!p.probationDays||!p.firstReviewDay||!p.secondReviewDay)throw new Error('Onboarding Policy 기본값 오류');if(!Array.isArray(p.day1Checklist)||p.day1Checklist.length<10)throw new Error('Day 1 HR Checklist 기본값 누락');return {probationDays:p.probationDays,day7:p.day7Enabled,day30:p.firstReviewDay,day60:p.secondReviewDay,day1Checklist:p.day1Checklist.length};});
  check('Onboarding safety functions',()=>{['onboardingRequireReached_','onboardingUnlinkCandidate_','onboardingDownstreamStarted_'].forEach(n=>{if(typeof this[n]!=='function'&&eval('typeof '+n)!=='function')throw new Error(n+' 누락');});return 'date guards / cancel / reopen available';});
  check('Onboarding entry points',()=>{if(typeof orbitOnboardingCreateFromCandidate!=='function'||typeof orbitOnboardingAdminBootstrap!=='function'||typeof orbitOnboardingDetail!=='function'||typeof orbitOnboardingAdminAction!=='function'||typeof orbitOnboardingMyView!=='function'||typeof orbitOnboardingPeopleAction!=='function')throw new Error('Onboarding 함수 누락');return 'OK';});
  check('v1.4.1 templates',()=>{['Onboarding_Admin','Orbit_People','Orbit_Admin','ATS','Orbit_V13_Chrome'].forEach(n=>HtmlService.createTemplateFromFile(n));return '5 templates';});Logger.log(JSON.stringify(report,null,2));return report;
}
function ORBIT_finalize_v141(){const upgrade=ORBIT_upgrade_v141(),selfTest=ORBIT_selfTest_v141(),result={ok:!!selfTest.ok,version:ORBIT_ONBOARDING_VERSION,upgrade:upgrade,selfTest:selfTest};Logger.log(JSON.stringify(result,null,2));if(!selfTest.ok)throw new Error('ORBIT v1.4.1 Self Test에서 실패 항목이 있습니다. 실행 로그의 checks를 확인하세요.');return result;}
/* v1.4.0 compatibility aliases: existing bookmarks/manual run references remain harmless. */
function ORBIT_upgrade_v140(){return ORBIT_upgrade_v141();}
function ORBIT_selfTest_v140(){return ORBIT_selfTest_v141();}
function ORBIT_finalize_v140(){return ORBIT_finalize_v141();}
