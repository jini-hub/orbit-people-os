/** ORBIT People OS v1.4.2 - integrated top-level workspace router (Onboarding added non-destructively). */
function doGet(e){
  e=e||{parameter:{}};
  const param=e.parameter||{};
  const app=String(param.app||'people').toLowerCase();
  const map={
    'people':['Orbit_People','ORBIT People Portal'],
    'admin':['Orbit_Admin','ORBIT HR Admin'],
    'ats':['ATS','Recruit · ATS · ORBIT'],
    'onboarding-admin':['Onboarding_Admin','Onboarding · ORBIT'],
    'big5':['Big5_Index','Diagnosis · Big5 · ORBIT'],
    'big5-admin':['Big5_Admin','Diagnosis · Big5 Admin · ORBIT'],
    'leadership':['Leadership_Index','Diagnosis · Leadership · ORBIT'],
    'leadership-admin':['Leadership_Admin','Diagnosis · Leadership Admin · ORBIT'],
    'performance':['Align_Performance','Performance · ORBIT'],
    'performance-admin':['Align_HR','Performance Admin · ORBIT']
  };
  const target=map[app]||map.people;
  const tpl=HtmlService.createTemplateFromFile(target[0]);
  const base=ScriptApp.getService().getUrl();
  const integrated=String(param.integrated||'')==='1';
  const embedded=String(param.embed||'')==='1';
  tpl.baseUrl=base;
  tpl.appMode=app;
  tpl.integratedMode=integrated;
  // Existing module SSO handlers use embedMode. In v1.3 Integrated mode we deliberately
  // reuse that login-bypass path, but the page itself is top-level and wrapped by ORBIT Chrome.
  tpl.embedMode=embedded||integrated;
  tpl.embedTicket=String(param.ticket||'');
  tpl.embedOrbitToken='';
  tpl.embedAuthError='';
  tpl.orbitVersion='1.4.2';
  tpl.portalMode=(app==='ats'||/-admin$/.test(app))?'admin':'people';

  if((embedded||integrated) && tpl.embedTicket && ['ats','onboarding-admin','big5','big5-admin','leadership','leadership-admin','performance','performance-admin'].indexOf(app)>=0){
    try{
      const auth=orbitConsumeModuleTicket(tpl.embedTicket,app);
      tpl.embedOrbitToken=String((auth&&auth.token)||'');
    }catch(err){
      // A refreshed integrated page can reuse the ORBIT token already in localStorage.
      // Keep the server error only as a diagnostic; client bootstrap prefers local token fallback.
      tpl.embedAuthError=String((err&&err.message)||err||'ORBIT 모듈 인증에 실패했습니다.');
    }
  }
  if(app==='big5' || app==='big5-admin') tpl.publicConfig=big5PublicConfig_();
  if(app==='leadership' || app==='leadership-admin') tpl.publicConfig=leadershipPublicConfig_();
  return tpl.evaluate()
    .setTitle(target[1])
    .addMetaTag('viewport','width=device-width,initial-scale=1,viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function align_include_(name){
  if(!['Align_Styles','Align_Scripts'].includes(name)) throw new Error('Invalid Align template');
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

function orbit_include_(name){
  const allowed=['Orbit_People_Core','Orbit_Assets','Orbit_V13_Chrome'];
  if(allowed.indexOf(String(name||''))<0) throw new Error('Invalid ORBIT template include: '+name);
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}
