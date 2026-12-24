const SESSION_TTL_SEC = 21600; // 6 hours
const MIN_PASSWORD_LENGTH = 10;
const PASSWORD_HASH_ITERATIONS = 6000;
var ORBIT_ISSUED_TEMP_PASSWORD = '';

function normalizeEmail_(v){ return String(v || '').trim().toLowerCase(); }
function hashPassword_(salt,password,iterations){
  let value = salt + '|' + String(password);
  const rounds = Math.max(1, Number(iterations || PASSWORD_HASH_ITERATIONS));
  for(let i=0;i<rounds;i++){
    value = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8));
  }
  return value;
}
function randomSalt_(){ return Utilities.getUuid() + Utilities.getUuid(); }
function assertPassword_(pw){
  if(String(pw||'').length < MIN_PASSWORD_LENGTH) throw new Error('비밀번호는 10자 이상이어야 합니다.');
}
function generateSecureTempPassword_(){
  return 'Or!' + Utilities.getUuid().replace(/-/g,'').slice(0,14) + '9a';
}
function tempPassword_(){
  // v1.4.2: never share one initial password across accounts.
  // The caller surfaces ORBIT_ISSUED_TEMP_PASSWORD to the acting HR user once.
  ORBIT_ISSUED_TEMP_PASSWORD = generateSecureTempPassword_();
  return ORBIT_ISSUED_TEMP_PASSWORD;
}
function setPassword_(user,password,mustChange){
  assertPassword_(password);
  const salt = randomSalt_();
  user.passwordSalt = salt;
  user.passwordHashIterations = PASSWORD_HASH_ITERATIONS;
  user.passwordHash = hashPassword_(salt,password,PASSWORD_HASH_ITERATIONS);
  user.mustChangePassword = !!mustChange;
  user.passwordChangedAt = mustChange ? '' : new Date().toISOString();
}
function checkPassword_(user,password){
  return user.passwordHash && hashPassword_(user.passwordSalt,password,user.passwordHashIterations || 1) === user.passwordHash;
}
function orbitSessionKey_(token){ return 'ORBIT_SESS_' + String(token||''); }
function orbitSessionWrite_(token,payload,ttlSec){
  const ttl=Number(ttlSec||SESSION_TTL_SEC), body=Object.assign({},payload||{}, {expiresAt:Date.now()+ttl*1000});
  const raw=JSON.stringify(body), key=orbitSessionKey_(token);
  CacheService.getScriptCache().put(key,raw,Math.min(ttl,21600));
  PropertiesService.getScriptProperties().setProperty(key,raw);
  return body;
}
function orbitSessionRead_(token){
  token=String(token||'').trim(); if(!token)return null;
  const key=orbitSessionKey_(token), cache=CacheService.getScriptCache(), props=PropertiesService.getScriptProperties();
  let raw=cache.get(key)||props.getProperty(key); if(!raw)return null;
  let sess=null; try{sess=JSON.parse(raw);}catch(e){cache.remove(key);props.deleteProperty(key);return null;}
  if(!sess.expiresAt||Number(sess.expiresAt)<=Date.now()){cache.remove(key);props.deleteProperty(key);return null;}
  try{cache.put(key,raw,Math.max(1,Math.min(21600,Math.ceil((Number(sess.expiresAt)-Date.now())/1000))));}catch(e){}
  return sess;
}
function orbitSessionDelete_(token){const key=orbitSessionKey_(token);CacheService.getScriptCache().remove(key);PropertiesService.getScriptProperties().deleteProperty(key);}
function orbitCleanupExpiredSessions_(){
  const props=PropertiesService.getScriptProperties(),all=props.getProperties(),now=Date.now();
  Object.keys(all).filter(k=>k.indexOf('ORBIT_SESS_')===0||k.indexOf('ORBIT_AUX_')===0).forEach(k=>{try{const o=JSON.parse(all[k]);if(!o.expiresAt||Number(o.expiresAt)<=now)props.deleteProperty(k);}catch(e){props.deleteProperty(k);}});
}
function orbitAuxKey_(prefix,token){return 'ORBIT_AUX_'+String(prefix||'').replace(/[^A-Z0-9_]/gi,'_')+'_'+String(token||'');}
function orbitPutAuxSession_(prefix,token,value,ttlSec){
  const ttl=Number(ttlSec||7200),raw=JSON.stringify({value:String(value==null?'OK':value),expiresAt:Date.now()+ttl*1000}),key=orbitAuxKey_(prefix,token);
  CacheService.getScriptCache().put(key,raw,Math.min(ttl,21600));PropertiesService.getScriptProperties().setProperty(key,raw);return true;
}
function orbitGetAuxSession_(prefix,token){
  const key=orbitAuxKey_(prefix,token),cache=CacheService.getScriptCache(),props=PropertiesService.getScriptProperties();let raw=cache.get(key)||props.getProperty(key);if(!raw)return '';
  try{const o=JSON.parse(raw);if(!o.expiresAt||Number(o.expiresAt)<=Date.now()){cache.remove(key);props.deleteProperty(key);return '';}try{cache.put(key,raw,Math.max(1,Math.min(21600,Math.ceil((Number(o.expiresAt)-Date.now())/1000))));}catch(e){}return String(o.value||'OK');}catch(e){cache.remove(key);props.deleteProperty(key);return '';}
}
function orbitRemoveAuxSession_(prefix,token){const key=orbitAuxKey_(prefix,token);CacheService.getScriptCache().remove(key);PropertiesService.getScriptProperties().deleteProperty(key);}
function login_(email,password){
  const key = normalizeEmail_(email);
  const cache = CacheService.getScriptCache();
  const failKey = 'LOGIN_FAIL_' + key;
  const fails = Number(cache.get(failKey) || 0);
  if(fails >= 8) throw new Error('로그인 시도가 너무 많습니다. 잠시 후 다시 시도하세요.');
  const state = loadTables_(['Users']);
  const user = state.Users.find(u => u.active && !u.locked && normalizeEmail_(u.email) === key);
  if(!user || !checkPassword_(user,password)){
    cache.put(failKey,String(fails+1),300);
    throw new Error('이메일 또는 비밀번호를 확인하세요.');
  }
  cache.remove(failKey);
  try{orbitCleanupExpiredSessions_();}catch(e){}
  const token = Utilities.getUuid() + Utilities.getUuid();
  orbitSessionWrite_(token,{userId:user.id,at:Date.now()},SESSION_TTL_SEC);
  return {token, mustChangePassword:!!user.mustChangePassword, user:publicUser_(user)};
}
function sessionUser_(token,state){
  const sess = orbitSessionRead_(token);
  if(!sess) throw new Error('로그인이 만료되었습니다. 다시 로그인하세요.');
  const user = state.Users.find(u => u.id === sess.userId && u.active && !u.locked);
  if(!user) throw new Error('활성 계정을 확인할 수 없습니다.');
  return user;
}
function logout_(token){ orbitSessionDelete_(token); return true; }
function changePassword_(token,newPassword){
  assertPassword_(newPassword);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    const state = loadTables_(['Users']), user = sessionUser_(token,state), before = JSON.parse(JSON.stringify(user));
    setPassword_(user,newPassword,false); saveRecords_('Users',[user]); audit_(user,'PASSWORD_CHANGE','Users',user.id,before,{id:user.id,passwordChangedAt:user.passwordChangedAt});
    return true;
  } finally { lock.releaseLock(); }
}
function publicUser_(u){
  return {id:u.id,employeeNo:u.employeeNo,name:u.name,email:u.email,grade:u.grade,title:u.title,orgId:u.orgId,positionRole:u.positionRole,systemRoles:u.systemRoles||[],permissionOverrides:u.permissionOverrides||{allow:[],deny:[]},managerId:u.managerId,active:u.active,locked:!!u.locked,evaluationEligible:u.evaluationEligible,hireDate:u.hireDate||'',leftAt:u.leftAt||'',lastRehireAt:u.lastRehireAt||'',terminationReason:u.terminationReason||''};
}
function hasRole_(u,r){ return (u.systemRoles||[]).includes(r); }
function isHR_(u){ try{return orbitIsAdminUser_(u);}catch(e){return hasRole_(u,'HR_ADMIN')||hasRole_(u,'SYSTEM_ADMIN')||hasRole_(u,'HR');} }
