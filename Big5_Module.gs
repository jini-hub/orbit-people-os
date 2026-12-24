/** ORBIT embedded BIG5 V5.1. Original business/scoring logic preserved inside module scope. */
var ORBIT_BIG5 = (function(){
/**
 * BIG5 사내 성격진단 V5.1 - Google Apps Script
 * 관리자 인증은 ORBIT SSO를 우선 사용하며, 레거시 직접접속 키는 Script Properties에서만 읽습니다.
 *
 * [나중에 회사 이메일 도메인 제한을 켜려면]
 * 1) ENFORCE_EMAIL_DOMAIN: false -> true
 * 2) ALLOWED_EMAIL_DOMAIN: 'example.com' -> 실제 회사 도메인
 */
const CONFIG = {
  SURVEY_TITLE: 'BIG5 임직원 성격진단',
  ADMIN_EMAIL: '',
  ADMIN_PASSWORD: '',
  ENFORCE_EMAIL_DOMAIN: false,
  ALLOWED_EMAIL_DOMAIN: 'example.com',
  RETENTION_PERIOD: '수집일로부터 1년',
  SHEET_NAME: 'BIG5_응답데이터',
  SPREADSHEET_PROPERTY_KEY: 'BIG5_SPREADSHEET_ID',
  ADMIN_SESSION_TTL_SECONDS: 7200
};

const QUESTIONS = [
  { id: 1, text: '나는 공상하는데 시간을 낭비하는 것을 좋아하지 않는다.', category: 'Openness', reverse: true },
  { id: 2, text: '나는 어떤 일에 대해 적절한 방법을 찾으면 그 방법을 고수한다.', category: 'Openness', reverse: true },
  { id: 3, text: '자연이나 예술 작품에 흥미가 끌릴 때가 많다.', category: 'Openness', reverse: false },
  { id: 4, text: '학생들에게 논란의 소지가 많은 강연을 듣게 하는 것은 단지 그들을 혼란스럽게 하거나 호도할 뿐이라고 생각한다.', category: 'Openness', reverse: true },
  { id: 5, text: '시를 감상해도 그다지 감흥이 없다.', category: 'Openness', reverse: true },
  { id: 6, text: '나는 자주 새로운 음식이나 외국 음식을 먹어보려 한다.', category: 'Openness', reverse: false },
  { id: 7, text: '나는 바뀐 환경이 주는 분위기나 느낌의 차이를 거의 알아채지 못한다.', category: 'Openness', reverse: true },
  { id: 8, text: '도덕적 문제에 대한 결정은 종교적 권위에 기반해야 한다고 생각한다.', category: 'Openness', reverse: true },
  { id: 9, text: '나는 시를 읽거나 미술 작품을 볼 때, 전율을 느끼곤 한다.', category: 'Openness', reverse: false },
  { id: 10, text: '나는 인간 존재나 우주의 본질에 관해 생각하는 것에는 별로 흥미가 없다.', category: 'Openness', reverse: true },
  { id: 11, text: '나는 지적인 호기심이 강하다.', category: 'Openness', reverse: false },
  { id: 12, text: '나는 이론이나 추상적인 아이디어를 생각해 내는 것을 자주 즐긴다.', category: 'Openness', reverse: false },

  { id: 13, text: '나는 내 소지품을 깔끔하고 깨끗하게 정리해 둔다.', category: 'Conscientiousness', reverse: false },
  { id: 14, text: '나는 해야 할 일의 분량을 잘 조절하여 정해진 시간 내에 해낸다.', category: 'Conscientiousness', reverse: false },
  { id: 15, text: '나는 아주 꼼꼼한 사람은 아니다.', category: 'Conscientiousness', reverse: true },
  { id: 16, text: '나는 주어진 모든 일을 성실하게 수행하려고 노력한다.', category: 'Conscientiousness', reverse: false },
  { id: 17, text: '나는 분명한 목표를 세우고 이를 단계적으로 차근차근 추진해 나간다.', category: 'Conscientiousness', reverse: false },
  { id: 18, text: '나는 일에 착수하기 전에 많은 시간을 허비한다.', category: 'Conscientiousness', reverse: true },
  { id: 19, text: '나는 목표를 달성하기 위해 열심히 일한다.', category: 'Conscientiousness', reverse: false },
  { id: 20, text: '나는 한번 하기로 마음 먹으면 끝까지 해낸다는 믿음을 주는 사람이다.', category: 'Conscientiousness', reverse: false },
  { id: 21, text: '나는 생각만큼 믿음직스럽고 신뢰할 만한 사람이 되지는 못한다.', category: 'Conscientiousness', reverse: true },
  { id: 22, text: '나는 언제나 맡은 일을 완수하는 생산적인 사람이다.', category: 'Conscientiousness', reverse: false },
  { id: 23, text: '나는 전혀 체계적/계획적으로 생활할 수가 없는 것 같다.', category: 'Conscientiousness', reverse: true },
  { id: 24, text: '나는 내가 하는 모든 일에서 뛰어난 성과를 보이기 위해 노력한다.', category: 'Conscientiousness', reverse: false },

  { id: 25, text: '여러 사람들과 함께 어울려 지내는 것이 좋다.', category: 'Extraversion', reverse: false },
  { id: 26, text: '나는 잘 웃는다.', category: 'Extraversion', reverse: false },
  { id: 27, text: '나는 내가 유난히 근심 걱정 없는 사람이라 생각하진 않는다.', category: 'Extraversion', reverse: true },
  { id: 28, text: '나는 사람들과 이야기하는 것이 정말 즐겁다.', category: 'Extraversion', reverse: false },
  { id: 29, text: '나는 활기찬 생활을 좋아한다.', category: 'Extraversion', reverse: false },
  { id: 30, text: '나는 주로 혼자 일하는 것을 선호한다.', category: 'Extraversion', reverse: true },
  { id: 31, text: '나는 명랑하고, 활발한 사람이다.', category: 'Extraversion', reverse: false },
  { id: 32, text: '나는 내가 에너지로 가득 차 있다고 느낄 때가 많다.', category: 'Extraversion', reverse: false },
  { id: 33, text: '나의 삶은 빠르게 진행된다.', category: 'Extraversion', reverse: false },
  { id: 34, text: '나는 매우 활동적인 사람이다.', category: 'Extraversion', reverse: false },
  { id: 35, text: '나는 리더 역할을 하기보다는 나만의 길을 가겠다.', category: 'Extraversion', reverse: true },
  { id: 36, text: '나는 명랑한 사람이 아니다.', category: 'Extraversion', reverse: true },

  { id: 37, text: '나는 만나는 모든 사람들에게 공손하게 대하려고 노력한다.', category: 'Agreeableness', reverse: false },
  { id: 38, text: '나는 가족이나 직장 동료들과 언쟁을 벌이곤 한다.', category: 'Agreeableness', reverse: true },
  { id: 39, text: '어떤 사람들은 나를 이기적이고 자기중심적인 사람이라고 생각한다.', category: 'Agreeableness', reverse: true },
  { id: 40, text: '나는 다른 이들과 경쟁하기보다는 협력할 것이다.', category: 'Agreeableness', reverse: false },
  { id: 41, text: '나는 다른 사람들을 부정적으로 보고 잘 믿으려 하지 않는 편이다.', category: 'Agreeableness', reverse: true },
  { id: 42, text: '나는 대부분의 사람들이 기회만 주어지면 남을 이용하려 든다고 생각한다.', category: 'Agreeableness', reverse: true },
  { id: 43, text: '내가 아는 대부분의 사람들은 나를 좋아한다.', category: 'Agreeableness', reverse: false },
  { id: 44, text: '어떤 사람들은 나를 차갑고 계산적인 사람으로 생각한다.', category: 'Agreeableness', reverse: true },
  { id: 45, text: '나는 단호하고 의지가 강하다.', category: 'Agreeableness', reverse: false },
  { id: 46, text: '나는 남을 배려하고 사려 깊게 행동하려고 노력한다.', category: 'Agreeableness', reverse: false },
  { id: 47, text: '어떤 사람이 싫으면, 나는 쉽게 싫다고 표현한다.', category: 'Agreeableness', reverse: true },
  { id: 48, text: '내가 원하는 것을 얻기 위해 필요하다면 다른 사람들을 이용할 용의가 있다.', category: 'Agreeableness', reverse: true },

  { id: 49, text: '나는 걱정이 많은 사람은 아니다.', category: 'Neuroticism', reverse: true },
  { id: 50, text: '나는 다른 사람들에 비해 열등하다고 느낀다.', category: 'Neuroticism', reverse: false },
  { id: 51, text: '스트레스를 많이 받으면, 때때로 나의 몸과 마음이 부스러지는 것처럼 느껴진다.', category: 'Neuroticism', reverse: false },
  { id: 52, text: '나는 외롭거나 우울하다고 느끼는 일이 드물다.', category: 'Neuroticism', reverse: true },
  { id: 53, text: '나는 신경이 예민하고 자주 긴장되곤 한다.', category: 'Neuroticism', reverse: false },
  { id: 54, text: '때때로 내 자신이 전혀 쓸모 없는 존재로 느껴진다.', category: 'Neuroticism', reverse: false },
  { id: 55, text: '나는 걱정이나 불안을 거의 느끼지 않는다.', category: 'Neuroticism', reverse: true },
  { id: 56, text: '다른 사람들이 나를 대하는 태도 때문에 화가 날 때가 종종 있다.', category: 'Neuroticism', reverse: false },
  { id: 57, text: '일이 잘못되면, 용기를 잃고 포기해버리고 싶을 때가 많다.', category: 'Neuroticism', reverse: false },
  { id: 58, text: '나는 슬퍼하거나 우울해하는 일이 드물다.', category: 'Neuroticism', reverse: true },
  { id: 59, text: '나는 자주 무기력해져서 누가 내 문제를 대신 해결해 줬으면 하고 생각한다.', category: 'Neuroticism', reverse: false },
  { id: 60, text: '이따금 너무 창피해서 숨어버리고 싶었던 적이 있다.', category: 'Neuroticism', reverse: false }
];

const CATEGORY_INFO = {
  Openness: { short: 'O', name: '개방성' },
  Conscientiousness: { short: 'C', name: '성실성' },
  Extraversion: { short: 'E', name: '외향성' },
  Agreeableness: { short: 'A', name: '친화성' },
  Neuroticism: { short: 'N', name: '정서민감성' }
};

function doGet(e) {
  const page = (e && e.parameter && e.parameter.page) || 'survey';
  const file = page === 'admin' ? 'Big5_Admin' : 'Big5_Index';
  const template = HtmlService.createTemplateFromFile(file);
  template.publicConfig = {
    surveyTitle: CONFIG.SURVEY_TITLE,
    retentionPeriod: CONFIG.RETENTION_PERIOD,
    domainRestrictionEnabled: CONFIG.ENFORCE_EMAIL_DOMAIN,
    allowedEmailDomain: CONFIG.ALLOWED_EMAIL_DOMAIN
  };
  return template.evaluate()
    .setTitle(page === 'admin' ? 'BIG5 관리자' : CONFIG.SURVEY_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** 최초 1회만 실행: 응답 저장용 Google Sheet를 자동 생성합니다. */
function setupProject() {
  const props = PropertiesService.getScriptProperties();
  let spreadsheetId = props.getProperty(CONFIG.SPREADSHEET_PROPERTY_KEY);
  let ss;

  if (spreadsheetId) {
    ss = SpreadsheetApp.openById(spreadsheetId);
  } else {
    ss = SpreadsheetApp.create('BIG5 임직원 성격진단 - 응답 DB');
    props.setProperty(CONFIG.SPREADSHEET_PROPERTY_KEY, ss.getId());
  }

  let sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_NAME);

  const headers = buildHeaders_();
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  } else {
    const lastCol = Math.max(sheet.getLastColumn(), 1);
    const existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    if (existing[0] !== 'submissionId') {
      throw new Error('기존 시트의 형식이 예상과 다릅니다. 새 프로젝트에서 setupProject()를 다시 실행해 주세요.');
    }

    // 이전 버전에서 V5로 업데이트할 때 삭제/HR관리용 컬럼을 뒤에 자동 추가합니다.
    const missingHeaders = headers.filter(h => !existing.includes(h));
    if (missingHeaders.length > 0) {
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
    }
  }

  sheet.autoResizeColumns(1, Math.min(sheet.getLastColumn(), 20));
  Logger.log('설정 완료');
  Logger.log('응답 DB: ' + ss.getUrl());
  Logger.log('관리자 이메일: ' + CONFIG.ADMIN_EMAIL);
  return { spreadsheetUrl: ss.getUrl(), adminEmail: CONFIG.ADMIN_EMAIL };
}

function getSurveyDefinition() {
  return {
    title: CONFIG.SURVEY_TITLE,
    questions: QUESTIONS.map(q => ({ id: q.id, text: q.text })),
    scale: [1, 2, 3, 4, 5, 6, 7]
  };
}


/** 관리자 로그인: 비밀번호 확인 후 짧은 수명의 세션 토큰을 발급합니다. */
function adminLogin(password) {
  assertAdmin_(password);
  const token = Utilities.getUuid() + '-' + Utilities.getUuid();
  orbitPutAuxSession_('BIG5_ADMIN_SESSION', token, 'OK', CONFIG.ADMIN_SESSION_TTL_SECONDS);
  return { ok: true, token: token, expiresInSeconds: CONFIG.ADMIN_SESSION_TTL_SECONDS };
}

/** 관리자 로그아웃: 발급된 세션 토큰을 즉시 폐기합니다. */
function adminLogout(adminToken) {
  if (adminToken) orbitRemoveAuxSession_('BIG5_ADMIN_SESSION', String(adminToken));
  return { ok: true };
}

function assertAdminSession_(adminToken) {
  const token = String(adminToken || '').trim();
  if (!token) throw new Error('관리자 로그인이 필요합니다.');
  const ok = orbitGetAuxSession_('BIG5_ADMIN_SESSION', token);
  if (ok !== 'OK') throw new Error('관리자 세션이 만료되었습니다. 다시 로그인해 주세요.');
}

function submitSurvey(payload) {
  validatePayload_(payload);

  const normalizedEmail = String(payload.email).trim().toLowerCase();
  if (CONFIG.ENFORCE_EMAIL_DOMAIN) {
    const requiredSuffix = '@' + CONFIG.ALLOWED_EMAIL_DOMAIN.toLowerCase();
    if (!normalizedEmail.endsWith(requiredSuffix)) {
      throw new Error('회사 이메일(@' + CONFIG.ALLOWED_EMAIL_DOMAIN + ')만 제출할 수 있습니다.');
    }
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const sheet = getDataSheet_();
    if (emailAlreadySubmitted_(sheet, normalizedEmail)) {
      throw new Error('이미 진단을 완료한 이메일입니다. 1인 1회만 제출할 수 있습니다.');
    }

    const result = calculateResults_(payload.answers);
    const profile = buildProfile_(result);
    const report = buildDetailedReport_(result, profile);
    const submissionId = Utilities.getUuid();
    const now = new Date();

    const row = buildRow_({
      submissionId,
      now,
      payload,
      normalizedEmail,
      result,
      profile
    });
    sheet.appendRow(row);
    const savedRow = sheet.getLastRow();

    let mailStatus = 'SENT';
    try {
      sendAdminEmail_({
        submissionId,
        now,
        payload,
        normalizedEmail,
        result,
        profile,
        report
      });
    } catch (mailError) {
      mailStatus = 'ERROR: ' + (mailError && mailError.message ? mailError.message : String(mailError));
    }

    const headerMap = indexMap_(sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]);
    sheet.getRange(savedRow, headerMap.mailStatus + 1).setValue(mailStatus);

    return {
      ok: true,
      adminMailSent: mailStatus === 'SENT',
      submissionId,
      respondent: {
        name: payload.name,
        department: payload.department,
        position: payload.position
      },
      scores: result,
      profile,
      report
    };
  } finally {
    lock.releaseLock();
  }
}

function getAdminRows(adminToken) {
  assertAdminSession_(adminToken);
  const sheet = getDataSheet_();
  ensureDeleteColumns_(sheet);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return {
      rows: [],
      spreadsheetUrl: getSpreadsheet_().getUrl(),
      counts: { total: 0, active: 0, deleted: 0 }
    };
  }

  const headers = values[0];
  const idx = indexMap_(headers);
  const rows = values.slice(1).filter(r => String(r[idx.submissionId] || '').trim()).map(r => {
    const status = idx.deleteStatus == null || idx.deleteStatus < 0
      ? 'ACTIVE'
      : String(r[idx.deleteStatus] || 'ACTIVE').toUpperCase();
    const deleted = status === 'DELETED';
    return {
      submissionId: r[idx.submissionId],
      submittedAt: formatDate_(r[idx.submittedAt]),
      name: r[idx.name],
      department: r[idx.department],
      position: r[idx.position],
      email: r[idx.email],
      O: r[idx.O_pct],
      C: r[idx.C_pct],
      E: r[idx.E_pct],
      A: r[idx.A_pct],
      N: r[idx.N_pct],
      profileName: r[idx.profileName],
      mailStatus: r[idx.mailStatus],
      deleteStatus: deleted ? 'DELETED' : 'ACTIVE',
      deleted: deleted,
      deletedAt: deleted && r[idx.deletedAt] ? formatDate_(r[idx.deletedAt]) : '',
      deletedBy: deleted ? String(r[idx.deletedBy] || '') : ''
    };
  }).reverse();

  const deletedCount = rows.filter(r => r.deleted).length;
  return {
    rows,
    spreadsheetUrl: getSpreadsheet_().getUrl(),
    counts: {
      total: rows.length,
      active: rows.length - deletedCount,
      deleted: deletedCount
    }
  };
}

function getAdminDetail(adminToken, submissionId) {
  assertAdminSession_(adminToken);
  const sheet = getDataSheet_();
  ensureDeleteColumns_(sheet);
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) throw new Error('저장된 응답이 없습니다.');

  const headers = values[0];
  const idx = indexMap_(headers);
  const row = values.slice(1).find(r => String(r[idx.submissionId]) === String(submissionId));
  if (!row) throw new Error('해당 응답을 찾지 못했습니다.');

  const answers = [];
  for (let i = 1; i <= 60; i++) {
    answers.push({
      id: i,
      question: QUESTIONS[i - 1].text,
      answer: row[idx['Q' + i]]
    });
  }

  const scores = {
    Openness: { avg: row[idx.O_avg], pct: row[idx.O_pct] },
    Conscientiousness: { avg: row[idx.C_avg], pct: row[idx.C_pct] },
    Extraversion: { avg: row[idx.E_avg], pct: row[idx.E_pct] },
    Agreeableness: { avg: row[idx.A_avg], pct: row[idx.A_pct] },
    Neuroticism: { avg: row[idx.N_avg], pct: row[idx.N_pct] }
  };

  const profile = {
    name: row[idx.profileName],
    summary: row[idx.profileSummary],
    strengths: row[idx.profileStrengths],
    cautions: row[idx.profileCautions],
    top1: row[idx.top1],
    top2: row[idx.top2],
    disclaimer: '이 프로파일은 BIG5의 공식 유형명이 아니라 상위 요인 조합을 이해하기 쉽게 표현한 내부 해석용 명칭입니다.'
  };

  const status = String(row[idx.deleteStatus] || 'ACTIVE').toUpperCase();
  const employeeReport = buildDetailedReport_(scores, profile);
  // 중요: HR 전용 분석은 관리자 인증이 성공한 이 함수 안에서만 생성·반환합니다.
  // submitSurvey()나 직원용 Index.html에는 HR 분석 데이터가 전달되지 않습니다.
  const hrReport = buildHRReport_(scores, profile, employeeReport);
  return {
    submissionId: row[idx.submissionId],
    submittedAt: formatDate_(row[idx.submittedAt]),
    name: row[idx.name],
    department: row[idx.department],
    position: row[idx.position],
    email: row[idx.email],
    scores,
    profile,
    report: employeeReport,
    hrReport,
    hrNotes: {
      memo: idx.hrMemo != null ? String(row[idx.hrMemo] || '') : '',
      strengthNote: idx.hrStrengthNote != null ? String(row[idx.hrStrengthNote] || '') : '',
      developmentNote: idx.hrDevelopmentNote != null ? String(row[idx.hrDevelopmentNote] || '') : '',
      nextFollowUp: idx.nextFollowUp != null && row[idx.nextFollowUp] ? formatDateOnly_(row[idx.nextFollowUp]) : '',
      updatedAt: idx.hrNotesUpdatedAt != null && row[idx.hrNotesUpdatedAt] ? formatDate_(row[idx.hrNotesUpdatedAt]) : ''
    },
    answers,
    deleted: status === 'DELETED',
    deletedAt: status === 'DELETED' && row[idx.deletedAt] ? formatDate_(row[idx.deletedAt]) : '',
    deletedBy: status === 'DELETED' ? String(row[idx.deletedBy] || '') : ''
  };
}

/** 관리자 전용 HR 메모 저장 */
function saveAdminHRNotes(adminToken, submissionId, notes) {
  assertAdminSession_(adminToken);
  const id = String(submissionId || '').trim();
  if (!id) throw new Error('응답 ID가 없습니다.');
  const clean = notes && typeof notes === 'object' ? notes : {};

  return withDataLock_(function() {
    const sheet = getDataSheet_();
    ensureDeleteColumns_(sheet);
    const values = sheet.getDataRange().getValues();
    const idx = indexMap_(values[0]);
    let targetRow = -1;
    for (let r = 1; r < values.length; r++) {
      if (String(values[r][idx.submissionId]) === id) { targetRow = r + 1; break; }
    }
    if (targetRow < 0) throw new Error('해당 응답을 찾지 못했습니다.');

    const memo = String(clean.memo || '').slice(0, 5000);
    const strengthNote = String(clean.strengthNote || '').slice(0, 3000);
    const developmentNote = String(clean.developmentNote || '').slice(0, 3000);
    const nextFollowUp = String(clean.nextFollowUp || '').trim();
    const followUpValue = nextFollowUp ? new Date(nextFollowUp + 'T00:00:00') : '';
    if (nextFollowUp && isNaN(followUpValue.getTime())) throw new Error('다음 확인일 형식을 확인해 주세요.');

    sheet.getRange(targetRow, idx.hrMemo + 1).setValue(memo);
    sheet.getRange(targetRow, idx.hrStrengthNote + 1).setValue(strengthNote);
    sheet.getRange(targetRow, idx.hrDevelopmentNote + 1).setValue(developmentNote);
    if (followUpValue) sheet.getRange(targetRow, idx.nextFollowUp + 1).setValue(followUpValue);
    else sheet.getRange(targetRow, idx.nextFollowUp + 1).clearContent();
    sheet.getRange(targetRow, idx.hrNotesUpdatedAt + 1).setValue(new Date());
    return { ok: true, updatedAt: formatDate_(new Date()) };
  });
}

/** 관리자: 응답을 휴지통으로 이동(Soft Delete) */
function softDeleteAdminResponses(adminToken, submissionIds) {
  assertAdminSession_(adminToken);
  const ids = normalizeSubmissionIds_(submissionIds);
  if (!ids.length) throw new Error('삭제할 응답을 선택해 주세요.');

  return withDataLock_(function() {
    const sheet = getDataSheet_();
    ensureDeleteColumns_(sheet);
    const values = sheet.getDataRange().getValues();
    const idx = indexMap_(values[0]);
    const now = new Date();
    let changed = 0;

    for (let r = 1; r < values.length; r++) {
      if (!ids.includes(String(values[r][idx.submissionId]))) continue;
      const status = String(values[r][idx.deleteStatus] || 'ACTIVE').toUpperCase();
      if (status === 'DELETED') continue;
      sheet.getRange(r + 1, idx.deleteStatus + 1).setValue('DELETED');
      sheet.getRange(r + 1, idx.deletedAt + 1).setValue(now);
      sheet.getRange(r + 1, idx.deletedBy + 1).setValue('ADMIN');
      changed++;
    }
    return { ok: true, changed };
  });
}

/** 관리자: 휴지통 응답 복원 */
function restoreAdminResponses(adminToken, submissionIds) {
  assertAdminSession_(adminToken);
  const ids = normalizeSubmissionIds_(submissionIds);
  if (!ids.length) throw new Error('복원할 응답을 선택해 주세요.');

  return withDataLock_(function() {
    const sheet = getDataSheet_();
    ensureDeleteColumns_(sheet);
    const values = sheet.getDataRange().getValues();
    const idx = indexMap_(values[0]);
    let changed = 0;

    for (let r = 1; r < values.length; r++) {
      if (!ids.includes(String(values[r][idx.submissionId]))) continue;
      const status = String(values[r][idx.deleteStatus] || 'ACTIVE').toUpperCase();
      if (status !== 'DELETED') continue;
      sheet.getRange(r + 1, idx.deleteStatus + 1).setValue('ACTIVE');
      sheet.getRange(r + 1, idx.deletedAt + 1).clearContent();
      sheet.getRange(r + 1, idx.deletedBy + 1).clearContent();
      changed++;
    }
    return { ok: true, changed };
  });
}

/** 관리자: 휴지통의 응답을 실제 행에서 영구 삭제 */
function permanentlyDeleteAdminResponses(adminToken, submissionIds) {
  assertAdminSession_(adminToken);
  const ids = normalizeSubmissionIds_(submissionIds);
  if (!ids.length) throw new Error('영구 삭제할 응답을 선택해 주세요.');

  return withDataLock_(function() {
    const sheet = getDataSheet_();
    ensureDeleteColumns_(sheet);
    const values = sheet.getDataRange().getValues();
    const idx = indexMap_(values[0]);
    const rowNumbers = [];

    for (let r = 1; r < values.length; r++) {
      const id = String(values[r][idx.submissionId]);
      if (!ids.includes(id)) continue;
      const status = String(values[r][idx.deleteStatus] || 'ACTIVE').toUpperCase();
      if (status !== 'DELETED') {
        throw new Error('영구 삭제는 먼저 휴지통으로 이동한 응답만 가능합니다.');
      }
      rowNumbers.push(r + 1);
    }

    // 아래 행부터 지워야 행번호가 밀리지 않습니다.
    rowNumbers.sort((a, b) => b - a).forEach(rowNumber => sheet.deleteRow(rowNumber));
    return { ok: true, changed: rowNumbers.length };
  });
}

function normalizeSubmissionIds_(submissionIds) {
  const raw = Array.isArray(submissionIds) ? submissionIds : [submissionIds];
  return [...new Set(raw.map(v => String(v || '').trim()).filter(Boolean))];
}

function withDataLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function ensureDeleteColumns_(sheet) {
  const required = ['deleteStatus', 'deletedAt', 'deletedBy', 'hrMemo', 'hrStrengthNote', 'hrDevelopmentNote', 'nextFollowUp', 'hrNotesUpdatedAt'];
  const lastCol = Math.max(sheet.getLastColumn(), 1);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  const missing = required.filter(h => !headers.includes(h));
  if (missing.length) {
    sheet.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  }
}

function validatePayload_(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('전송된 데이터가 올바르지 않습니다.');

  const required = ['name', 'department', 'position', 'email'];
  required.forEach(key => {
    if (!String(payload[key] || '').trim()) throw new Error('기본정보를 모두 입력해 주세요.');
  });

  const email = String(payload.email).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('이메일 주소 형식을 확인해 주세요.');
  if (payload.consent !== true) throw new Error('개인정보 수집 및 이용 동의가 필요합니다.');

  if (!payload.answers || typeof payload.answers !== 'object') throw new Error('설문 응답이 없습니다.');
  QUESTIONS.forEach(q => {
    const value = Number(payload.answers[q.id]);
    if (!Number.isInteger(value) || value < 1 || value > 7) {
      throw new Error(q.id + '번 문항의 응답을 확인해 주세요.');
    }
  });
}

function calculateResults_(answers) {
  const totals = {
    Openness: 0,
    Conscientiousness: 0,
    Extraversion: 0,
    Agreeableness: 0,
    Neuroticism: 0
  };
  const counts = {
    Openness: 0,
    Conscientiousness: 0,
    Extraversion: 0,
    Agreeableness: 0,
    Neuroticism: 0
  };

  QUESTIONS.forEach(q => {
    let score = Number(answers[q.id]);
    if (q.reverse) score = 8 - score;
    totals[q.category] += score;
    counts[q.category] += 1;
  });

  const final = {};
  Object.keys(totals).forEach(cat => {
    const avg = totals[cat] / counts[cat];
    final[cat] = {
      avg: Number(avg.toFixed(2)),
      pct: Math.round(((avg - 1) / 6) * 100)
    };
  });
  return final;
}

/**
 * BIG5 공식 유형명이 아니라, 상위 2개 요인을 조합한 내부 해석용 프로파일입니다.
 */
function buildProfile_(result) {
  const sorted = Object.entries(result).sort((a, b) => b[1].pct - a[1].pct);
  const top1 = sorted[0][0];
  const top2 = sorted[1][0];
  const pair = [top1, top2].sort().join('+');
  const spread = Number(sorted[0][1].pct) - Number(sorted[sorted.length - 1][1].pct);

  if (spread <= 10) {
    return {
      name: '균형 프로파일',
      summary: '다섯 성향이 한쪽으로 크게 치우치지 않고 비교적 고르게 나타나는 프로파일입니다. 상황과 역할에 따라 서로 다른 행동 방식을 선택할 여지가 큰 편입니다.',
      strengths: '상황 적응, 균형 판단, 다양한 방식의 활용',
      cautions: '뚜렷한 한 가지 성향보다 상황의 영향을 많이 받을 수 있으므로 실제 행동 패턴과 함께 해석하는 것이 중요합니다.',
      top1: '5요인',
      top2: '균형',
      disclaimer: '이 프로파일은 BIG5의 공식 유형명이 아니라 5요인 점수 패턴을 이해하기 쉽게 표현한 내부 해석용 명칭입니다.'
    };
  }

  const profiles = {
    'Conscientiousness+Openness': {
      name: '전략적 실행형',
      summary: '새로운 관점과 아이디어를 받아들이면서도 계획과 실행을 통해 구체적인 결과로 연결하려는 경향이 두드러집니다.',
      strengths: '학습·개선, 구조화, 목표 설정, 새로운 방식의 실행',
      cautions: '완성도와 새로운 가능성을 동시에 추구하면서 판단이나 착수에 시간이 길어질 수 있습니다.'
    },
    'Extraversion+Openness': {
      name: '변화 주도형',
      summary: '새로운 경험을 적극적으로 탐색하고 사람들과의 상호작용 속에서 아이디어를 확장하는 경향이 두드러집니다.',
      strengths: '아이디어 확산, 네트워킹, 변화 수용, 초기 추진력',
      cautions: '새로운 자극에 관심이 분산되거나 세부 실행이 뒤로 밀리지 않도록 점검하는 것이 도움이 됩니다.'
    },
    'Agreeableness+Openness': {
      name: '개방적 협력형',
      summary: '다양한 관점을 받아들이고 타인과 조화롭게 협력하면서 새로운 대안을 찾으려는 경향이 두드러집니다.',
      strengths: '공감, 협업, 학습, 다양한 의견 연결',
      cautions: '조화를 중시하다가 자신의 반대 의견이나 우선순위를 충분히 드러내지 못할 수 있습니다.'
    },
    'Neuroticism+Openness': {
      name: '민감한 탐색형',
      summary: '새로운 가능성을 탐색하는 동시에 변화와 위험 신호에 비교적 민감하게 반응하는 경향이 나타납니다.',
      strengths: '세밀한 관찰, 가능성 탐색, 위험 신호 인지, 깊은 검토',
      cautions: '불확실성이 큰 상황에서는 생각이 많아지거나 부담을 크게 느낄 수 있어 우선순위 정리가 도움이 됩니다.'
    },
    'Conscientiousness+Extraversion': {
      name: '추진 실행형',
      summary: '목표를 분명히 하고 적극적인 상호작용과 실행을 통해 과제를 앞으로 밀어가는 경향이 두드러집니다.',
      strengths: '추진력, 목표 관리, 의사표현, 실행 속도',
      cautions: '속도와 목표 달성에 집중할 때 다른 구성원의 의견이나 속도를 충분히 확인하는 것이 도움이 됩니다.'
    },
    'Agreeableness+Conscientiousness': {
      name: '안정적 협력형',
      summary: '책임감 있게 맡은 일을 수행하면서 주변 사람들과 신뢰와 협력을 유지하려는 경향이 두드러집니다.',
      strengths: '신뢰, 책임감, 협업, 꾸준한 실행',
      cautions: '책임을 많이 떠맡거나 갈등을 피하려는 방향으로 부담이 누적되지 않도록 경계할 필요가 있습니다.'
    },
    'Conscientiousness+Neuroticism': {
      name: '신중 관리형',
      summary: '책임감과 계획성을 중시하며 문제 가능성이나 위험 요소를 미리 살피려는 경향이 나타납니다.',
      strengths: '점검, 준비, 리스크 관리, 마감·기준 관리',
      cautions: '실수 가능성을 크게 의식하면 확인 과정이 과도해지거나 긴장 수준이 높아질 수 있습니다.'
    },
    'Agreeableness+Extraversion': {
      name: '관계 촉진형',
      summary: '사람들과 적극적으로 교류하면서 협력적 분위기를 만들고 관계를 연결하려는 경향이 두드러집니다.',
      strengths: '소통, 관계 형성, 협업 분위기, 참여 촉진',
      cautions: '관계를 유지하려는 마음 때문에 필요한 반대 의견이나 경계 설정을 늦추지 않는 것이 중요합니다.'
    },
    'Extraversion+Neuroticism': {
      name: '반응적 추진형',
      summary: '외부 상황과 사람에게 빠르게 반응하고 행동으로 옮기는 편이며, 동시에 주변 변화와 평가에도 민감한 경향이 나타납니다.',
      strengths: '빠른 반응, 현장 대응, 의사표현, 상황 감지',
      cautions: '긴장이나 압박이 높을 때 반응 속도가 판단보다 앞서지 않도록 여유를 두는 것이 도움이 됩니다.'
    },
    'Agreeableness+Neuroticism': {
      name: '세심한 관계형',
      summary: '타인의 감정과 관계의 변화를 세심하게 살피고 조화를 유지하려는 경향이 나타납니다.',
      strengths: '배려, 분위기 감지, 관계 유지, 갈등 신호 포착',
      cautions: '타인의 반응을 지나치게 의식하거나 갈등을 개인적으로 받아들이지 않도록 경계를 세우는 것이 도움이 됩니다.'
    }
  };

  const p = profiles[pair] || {
    name: '균형 프로파일',
    summary: '여러 성향이 비교적 고르게 나타나는 프로파일입니다.',
    strengths: '상황에 따른 유연한 대응',
    cautions: '특정 성향 하나만으로 해석하기보다 전체 점수 패턴을 함께 보는 것이 중요합니다.'
  };

  return {
    name: p.name,
    summary: p.summary,
    strengths: p.strengths,
    cautions: p.cautions,
    top1: CATEGORY_INFO[top1].name,
    top2: CATEGORY_INFO[top2].name,
    disclaimer: '이 프로파일은 BIG5의 공식 유형명이 아니라 상위 요인 조합을 이해하기 쉽게 표현한 내부 해석용 명칭입니다.'
  };
}


/**
 * 5개 BIG5 요인의 절대 환산점수와 요인 간 조합을 바탕으로 상세 해석을 만듭니다.
 * pct는 규준집단 백분위가 아니라 1~7 응답 평균을 0~100으로 선형 환산한 값입니다.
 */

function getPattern_(r) {
  const keys = ['Openness','Conscientiousness','Extraversion','Agreeableness','Neuroticism'];
  const factors = keys.map(key => ({
    key,
    name: CATEGORY_INFO[key].name,
    score: Number(r[key].pct),
    avg: Number(r[key].avg),
    level: scoreBand_(Number(r[key].pct)).level
  }));
  const sorted = factors.slice().sort((a,b)=>b.score-a.score);
  const mean = factors.reduce((sum,f)=>sum+f.score,0)/factors.length;
  const variance = factors.reduce((sum,f)=>sum+Math.pow(f.score-mean,2),0)/factors.length;
  return {
    factors,
    sorted,
    top: sorted[0],
    second: sorted[1],
    third: sorted[2],
    fourth: sorted[3],
    lowest: sorted[4],
    spread: sorted[0].score-sorted[4].score,
    mean: Math.round(mean),
    sd: Math.sqrt(variance)
  };
}

function scorePhrase_(f) {
  return `${f.name} ${f.score}점(${f.level})`;
}

function uniquePush_(arr, text) {
  const clean = String(text || '').trim();
  if (clean && !arr.includes(clean)) arr.push(clean);
}

function relativeSignal_(pattern, key) {
  const f = pattern.factors.find(x=>x.key===key);
  if (!f) return 'mid';
  const diff = f.score - pattern.mean;
  if (diff >= 10) return 'relHigh';
  if (diff <= -10) return 'relLow';
  return 'mid';
}

function pairKey_(a,b) {
  return [a,b].sort().join('+');
}

function buildDetailedReport_(result, profile) {
  const order = ['Openness', 'Conscientiousness', 'Extraversion', 'Agreeableness', 'Neuroticism'];
  const factorCopy = {
    Openness: {
      high: {
        headline: '새로운 관점과 가능성을 적극적으로 탐색하는 편입니다.',
        description: '새로운 경험, 아이디어, 추상적인 주제와 다양한 관점을 받아들이는 데 비교적 열려 있습니다. 익숙한 방식만 반복하기보다 더 나은 방법이나 새로운 접근을 탐색하면서 배우는 과정 자체에서 자극을 받을 가능성이 큽니다.',
        work: '변화가 있거나 학습이 필요한 과제, 개선 아이디어를 찾는 일, 여러 대안을 비교하는 상황에서 강점이 드러날 수 있습니다.',
        watch: '새로운 가능성을 계속 검토하다가 우선순위가 넓어지거나 검증된 방식의 장점을 충분히 활용하지 못하는 상황은 주의할 필요가 있습니다.'
      },
      mid: {
        headline: '새로움과 익숙함 사이에서 균형을 잡는 편입니다.',
        description: '새로운 아이디어를 무조건 선호하거나 거부하기보다 상황의 필요성과 실용성을 보고 선택하려는 경향이 있습니다. 변화가 필요한 이유가 납득되면 새로운 방식도 받아들이지만, 검증된 방법이 효율적이라면 그대로 활용할 수 있습니다.',
        work: '기존 프로세스를 유지하면서 필요한 부분만 개선하는 일, 실용성과 창의성을 함께 요구하는 과제에서 균형을 잡기 좋습니다.',
        watch: '상황에 따라 태도가 달라질 수 있으므로 변화가 필요한 기준과 유지해야 할 기준을 명확히 두면 판단이 더 쉬워집니다.'
      },
      low: {
        headline: '검증된 방법과 구체적이고 실용적인 접근을 선호하는 편입니다.',
        description: '새롭고 추상적인 가능성보다 익숙하고 명확한 방법, 실제로 효과가 확인된 기준을 편하게 느낄 가능성이 큽니다. 복잡한 아이디어를 현실적인 절차와 구체적인 결과로 연결하는 데 초점을 두는 편일 수 있습니다.',
        work: '명확한 기준과 절차가 있는 업무, 반복적으로 품질을 유지해야 하는 과제, 현실적 실행 가능성을 점검하는 역할에서 편안함을 느낄 수 있습니다.',
        watch: '환경이 빠르게 바뀌는 상황에서는 새로운 방법을 충분히 검토하기 전에 기존 방식으로 판단하지 않도록 의식적인 탐색이 도움이 됩니다.'
      }
    },
    Conscientiousness: {
      high: {
        headline: '계획, 책임, 마무리를 중요하게 보는 편입니다.',
        description: '목표를 세우고 일을 구조화하며 맡은 과제를 끝까지 완수하려는 경향이 비교적 강합니다. 일정, 기준, 세부사항을 관리하고 자신이 맡은 일의 완성도에 책임을 지려는 성향이 나타날 수 있습니다.',
        work: '마감 관리, 계획 수립, 체크리스트 운영, 품질 관리, 장기 과제를 꾸준히 추진하는 상황에서 강점이 나타날 수 있습니다.',
        watch: '기준이 높아질수록 지나친 확인, 완벽주의, 일을 혼자 떠안는 패턴으로 이어지지 않도록 완료 기준과 우선순위를 명확히 하는 것이 좋습니다.'
      },
      mid: {
        headline: '계획성과 유연성을 상황에 따라 조절하는 편입니다.',
        description: '필요할 때는 계획을 세우고 책임 있게 수행하지만, 모든 일을 엄격한 방식으로 관리하려 하지는 않는 편입니다. 업무의 중요도와 상황에 따라 구조화 수준을 조절할 수 있습니다.',
        work: '정해진 절차와 예상치 못한 변수가 함께 존재하는 환경에서 계획과 즉흥 대응을 적절히 섞어 사용할 수 있습니다.',
        watch: '중요도가 낮다고 판단한 일은 관리 강도가 떨어질 수 있으므로 핵심 마감과 반드시 지켜야 할 기준만은 명시적으로 관리하는 것이 좋습니다.'
      },
      low: {
        headline: '엄격한 계획보다 유연하고 즉각적인 대응을 편하게 느낄 수 있습니다.',
        description: '세밀한 계획과 반복적인 관리보다 상황에 맞춰 움직이고 필요할 때 집중하는 방식을 선호할 가능성이 있습니다. 예상치 못한 변화에 빠르게 적응하는 장점이 있을 수 있습니다.',
        work: '짧은 주기의 과제, 빠른 전환이 필요한 상황, 자율적으로 방법을 선택할 수 있는 환경에서 편안함을 느낄 수 있습니다.',
        watch: '장기 일정, 반복 업무, 문서화, 세부 마감은 의도적으로 체크리스트나 외부 도구를 활용해 보완하면 안정성이 높아집니다.'
      }
    },
    Extraversion: {
      high: {
        headline: '사람과의 상호작용과 활동적인 환경에서 에너지를 얻는 편입니다.',
        description: '대화, 교류, 활동적인 분위기를 비교적 편하게 느끼며 자신의 생각을 외부로 표현하는 속도가 빠를 수 있습니다. 여러 사람과 함께 움직이거나 즉각적인 피드백이 있는 상황에서 활력이 올라갈 가능성이 큽니다.',
        work: '회의, 협업, 발표, 관계 형성, 이해관계자 조율처럼 사람과 접촉이 많은 상황에서 자연스럽게 존재감을 보일 수 있습니다.',
        watch: '말하거나 행동하는 속도가 상대의 생각을 들을 시간보다 빨라지지 않도록 의식적으로 질문과 경청의 비중을 확보하면 좋습니다.'
      },
      mid: {
        headline: '혼자 집중하는 시간과 사람과 함께하는 시간을 모두 활용하는 편입니다.',
        description: '상황에 따라 대화와 교류를 즐기기도 하고, 혼자 생각을 정리하거나 집중하는 시간도 필요로 할 수 있습니다. 사람 수와 업무 맥락에 따라 에너지 사용 방식이 달라질 수 있습니다.',
        work: '개인 업무와 팀 협업이 적절히 섞인 환경에서 무리 없이 전환하며 일할 가능성이 큽니다.',
        watch: '중요한 의견이 있을 때는 상황에 맞춰 적극적으로 표현하고, 반대로 과도한 상호작용 뒤에는 집중 시간을 확보하는 것이 도움이 됩니다.'
      },
      low: {
        headline: '조용한 환경과 깊은 집중을 선호하는 편입니다.',
        description: '많은 사람과 지속적으로 상호작용하기보다 혼자 생각을 정리한 뒤 필요한 말을 하는 방식이 편할 수 있습니다. 넓은 관계보다 목적이 분명한 대화와 깊이 있는 관계를 선호할 가능성이 있습니다.',
        work: '독립적인 과제, 분석, 집중 작업, 사전에 준비할 수 있는 커뮤니케이션에서 강점을 발휘할 수 있습니다.',
        watch: '생각이 충분해도 표현 빈도가 낮으면 주변에서 의견이나 기여도를 알아차리지 못할 수 있으므로 핵심 의견을 의식적으로 가시화하는 것이 좋습니다.'
      }
    },
    Agreeableness: {
      high: {
        headline: '협력과 배려, 관계의 조화를 중요하게 보는 편입니다.',
        description: '다른 사람의 입장을 고려하고 원만한 관계를 유지하려는 경향이 비교적 강합니다. 경쟁보다 협력을 선호하고, 갈등 상황에서도 상대의 관점을 먼저 이해하려 할 가능성이 있습니다.',
        work: '팀워크, 지원, 고객 대응, 구성원 간 조정처럼 신뢰와 협력이 중요한 상황에서 긍정적인 역할을 할 수 있습니다.',
        watch: '관계를 해치지 않으려는 마음 때문에 필요한 반대 의견, 거절, 경계 설정을 늦추지 않도록 사실과 관계를 분리해 표현하는 연습이 도움이 됩니다.'
      },
      mid: {
        headline: '협력과 자기주장을 상황에 맞게 조절하는 편입니다.',
        description: '타인과의 관계를 중요하게 보면서도 필요할 때는 자신의 기준과 의견을 지키려는 편입니다. 협조적 태도와 비판적 판단 사이에서 상황에 맞는 수준을 선택할 수 있습니다.',
        work: '협업하면서도 역할과 책임을 분명히 해야 하는 환경에서 균형감 있게 움직일 수 있습니다.',
        watch: '상대나 상황에 따라 대응이 달라질 수 있으므로 중요한 갈등에서는 판단 기준을 미리 정해두면 일관성이 높아집니다.'
      },
      low: {
        headline: '관계의 조화보다 사실, 기준, 자기주장을 우선할 수 있습니다.',
        description: '필요한 경우 반대 의견을 분명히 말하고, 상대와의 관계보다 문제의 핵심이나 결과를 먼저 보는 경향이 나타날 수 있습니다. 경쟁이나 협상 상황에서 감정보다 논리를 우선하기 쉬울 수 있습니다.',
        work: '비판적 검토, 협상, 오류 지적, 기준을 지켜야 하는 상황에서 명확한 입장을 유지하는 데 도움이 될 수 있습니다.',
        watch: '내용이 맞더라도 전달 방식이 강하게 받아들여질 수 있으므로 결론뿐 아니라 배경과 상대의 입장을 함께 확인하면 협업 비용을 줄일 수 있습니다.'
      }
    },
    Neuroticism: {
      high: {
        headline: '압박과 불확실성, 주변의 반응에 비교적 민감하게 반응하는 편입니다.',
        description: '걱정, 긴장, 실수 가능성, 관계 변화 같은 신호를 빠르게 감지할 가능성이 있습니다. 이러한 민감성은 위험을 미리 살피는 데 도움이 될 수 있지만, 압박이 오래 지속되면 생각과 감정의 소모가 커질 수 있습니다.',
        work: '리스크나 문제 징후를 조기에 발견하고 세밀하게 점검하는 상황에서 강점이 될 수 있습니다.',
        watch: '불확실한 상황에서 최악의 가능성을 반복적으로 검토하거나 타인의 반응을 과도하게 해석하지 않도록 사실, 통제 가능한 행동, 회복 시간을 구분하는 것이 좋습니다.'
      },
      mid: {
        headline: '상황에 따라 긴장을 느끼지만 비교적 회복 가능한 범위에서 반응하는 편입니다.',
        description: '중요한 상황에서는 걱정이나 긴장이 생길 수 있으나 모든 상황에서 크게 흔들리는 편은 아닐 가능성이 있습니다. 스트레스 수준은 업무량, 관계, 통제 가능성에 따라 달라질 수 있습니다.',
        work: '적정 수준의 긴장을 집중력으로 활용하면서도 상황이 정리되면 다시 평상 상태로 돌아올 수 있습니다.',
        watch: '스트레스가 누적될 때 본인이 어떤 신호를 먼저 보이는지 알아두고, 회복 루틴을 미리 마련하면 안정적인 컨디션 유지에 도움이 됩니다.'
      },
      low: {
        headline: '압박 상황에서도 비교적 차분하고 정서적으로 안정적인 편입니다.',
        description: '걱정이나 긴장에 쉽게 휩쓸리기보다 상황을 한 발 떨어져 바라보고 대응하는 경향이 있을 수 있습니다. 예상치 못한 문제에도 감정적 동요가 상대적으로 적을 가능성이 있습니다.',
        work: '변수가 생기거나 긴급한 상황에서도 침착하게 우선순위를 정하고 다른 구성원에게 안정감을 줄 수 있습니다.',
        watch: '본인은 괜찮다고 느껴도 다른 구성원은 압박을 크게 느낄 수 있으므로, 감정 신호나 관계상의 불편을 지나치게 가볍게 판단하지 않는 것이 좋습니다.'
      }
    }
  };

  const factors = order.map(key => {
    const pct = Number(result[key].pct);
    const band = scoreBand_(pct);
    const tone = pct >= 56 ? 'high' : (pct < 45 ? 'low' : 'mid');
    const copy = factorCopy[key][tone];
    return {
      key,
      name: CATEGORY_INFO[key].name,
      score: pct,
      average: Number(result[key].avg),
      level: band.level,
      headline: copy.headline,
      description: copy.description,
      work: copy.work,
      watch: copy.watch
    };
  });

  const pattern = getPattern_(result);
  const p1 = pattern.top, p2 = pattern.second, p3 = pattern.third, low = pattern.lowest;
  const n = pattern.factors.find(f=>f.key==='Neuroticism');
  let overall = `${profile.name} 프로파일입니다. 가장 두드러진 축은 ${scorePhrase_(p1)}과 ${scorePhrase_(p2)}이며, ${scorePhrase_(p3)}이 이 두 성향의 표현 방식을 보조합니다. `;
  if (pattern.spread <= 10) {
    overall += `다섯 요인의 점수 차이가 크지 않아 한 가지 특성이 압도적으로 행동을 이끈다기보다 상황과 역할에 따라 서로 다른 성향을 비교적 유연하게 꺼내 쓰는 편으로 해석할 수 있습니다. `;
  } else if (pattern.spread >= 35) {
    overall += `가장 높은 요인과 가장 낮은 요인의 차이가 ${pattern.spread}점으로 비교적 커, 선호하는 행동 방식과 덜 자연스러운 행동 방식의 대비가 뚜렷한 편입니다. `;
  } else {
    overall += `요인 간 차이는 분명하지만 한쪽으로 극단적으로 치우친 형태는 아니어서, 강점 성향과 보완 성향이 함께 작동하는 프로파일로 볼 수 있습니다. `;
  }
  overall += `상대적으로 낮은 ${scorePhrase_(low)}은 약점이라기보다 ${p1.name}·${p2.name}이 과도하게 작동하지 않도록 균형을 만드는 축으로 볼 수 있습니다. `;
  if (n.score >= 56) overall += `정서민감성은 ${n.score}점으로 압박·불확실성·관계의 변화 신호를 비교적 빠르게 감지하는 편이므로, 업무 강도가 높아질수록 다른 강점들이 긴장과 함께 나타날 수 있습니다.`;
  else if (n.score < 45) overall += `정서민감성은 ${n.score}점으로 상대적으로 낮아 압박 상황에서 비교적 차분하게 판단할 가능성이 있으며, 이 안정감이 다른 강점의 실행을 뒷받침할 수 있습니다.`;
  else overall += `정서민감성은 ${n.score}점으로 중간 범위여서 중요 상황에서는 긴장하더라도 상황이 정리되면 회복하는 형태가 나타날 가능성이 있습니다.`;

  return {
    overall,
    factors,
    workStyle: buildWorkStyle_(result),
    collaboration: buildCollaboration_(result),
    decisionStyle: buildDecisionStyle_(result),
    stressResponse: buildStressResponse_(result),
    environment: buildEnvironment_(result),
    developmentTips: buildDevelopmentTips_(result),
    keywords: buildKeywords_(result),
    scoreNote: '0~100 점수는 인구 규준상의 백분위가 아니라 1~7점 응답 평균을 이해하기 쉽게 선형 환산한 값입니다. 따라서 72점이 전체 사람 중 상위 28%라는 의미는 아닙니다.',
    interpretationNote: '본 결과는 자기보고식 BIG5 성향을 이해하기 위한 참고자료입니다. 개인의 능력, 성과, 직무 적합성, 채용·평가·배치를 단독으로 판단하는 자료로 사용하지 않습니다.'
  };
}

function scoreBand_(pct) {
  if (pct >= 70) return { level: '높음' };
  if (pct >= 56) return { level: '다소 높음' };
  if (pct >= 45) return { level: '중간' };
  if (pct >= 30) return { level: '다소 낮음' };
  return { level: '낮음' };
}

function buildWorkStyle_(r) {
  const p=getPattern_(r);
  const O=Number(r.Openness.pct), C=Number(r.Conscientiousness.pct), E=Number(r.Extraversion.pct), A=Number(r.Agreeableness.pct), N=Number(r.Neuroticism.pct);
  let text='';
  if (C>=56 && O>=56) text='새로운 방법을 탐색한 뒤 목표·일정·완료기준으로 구체화하려는 경향이 함께 나타납니다. 단순히 아이디어를 내는 데서 끝나기보다 실제 적용 방식과 후속 실행을 정리할 때 강점이 살아날 가능성이 큽니다.';
  else if (C>=56 && O<45) text='검증된 기준과 계획을 바탕으로 안정적으로 일을 완수하는 방식이 자연스럽습니다. 변화 자체보다 목적, 절차, 예상결과가 분명할수록 실행속도가 올라갈 가능성이 있습니다.';
  else if (C<45 && O>=56) text='가능성을 빠르게 탐색하고 상황 변화에 맞춰 방법을 바꾸는 유연성이 두드러질 수 있습니다. 반면 장기 마감이나 반복 관리에서는 아이디어의 수보다 완료할 우선순위를 줄이는 것이 실행력을 높이는 데 중요합니다.';
  else text='업무의 중요도와 상황에 따라 필요한 만큼 계획하고 대응하는 실용적인 방식이 나타날 가능성이 있습니다. 과도한 구조화보다는 핵심 기준만 잡고 움직일 때 효율이 높을 수 있습니다.';

  if (E>=60) text += ' 외향성도 상대적으로 높아 혼자 설계한 뒤 조용히 실행하기보다 대화·회의·즉각적인 피드백을 통해 속도를 내는 방식이 자연스러울 수 있습니다.';
  else if (E<40) text += ' 외향성은 상대적으로 낮아 충분히 생각하고 정리한 뒤 실행하는 편이 자연스러울 수 있으므로, 깊은 집중시간이 실제 산출물의 질에 영향을 줄 가능성이 있습니다.';
  if (A>=60) text += ' 친화성이 높아 개인 성과뿐 아니라 팀의 일정과 협업 흐름을 함께 고려하려는 경향이 업무 방식에 섞일 수 있습니다.';
  else if (A<40) text += ' 친화성이 상대적으로 낮다면 관계의 편안함보다 기준과 결과를 우선해 업무를 정리하는 장점이 나타날 수 있습니다.';
  if (N>=60) text += ' 압박이 높아질 때는 책임감이나 탐색성이 “더 확인해야 한다”는 방향으로 확대될 수 있으므로 우선순위와 완료기준을 명시하면 에너지 소모를 줄이는 데 도움이 됩니다.';
  else if (N<40) text += ' 정서적 안정성이 비교적 높아 변수나 돌발상황에서 계획을 다시 세우는 데 감정적 소모가 상대적으로 적을 수 있습니다.';
  return { title:'업무 수행 방식', text };
}

function buildCollaboration_(r) {
  const E=Number(r.Extraversion.pct), A=Number(r.Agreeableness.pct), C=Number(r.Conscientiousness.pct), O=Number(r.Openness.pct), N=Number(r.Neuroticism.pct);
  let text='';
  if (E>=56 && A>=56) text='사람들과 적극적으로 상호작용하면서도 관계의 조화를 중요하게 보는 편입니다. 회의·협업·온보딩·조율처럼 참여를 끌어내고 분위기를 연결하는 상황에서 자연스럽게 역할을 맡을 수 있습니다.';
  else if (E>=56 && A<45) text='의견을 빠르고 직접적으로 표현하며 논점을 분명히 하는 편일 수 있습니다. 토론이나 협상에서 추진력이 장점이 되지만, 상대가 받아들이는 방식까지 확인하면 영향력이 더 안정적으로 유지됩니다.';
  else if (E<45 && A>=56) text='관계를 배려하면서도 표현 방식은 조용하고 신중할 수 있습니다. 넓은 네트워킹보다 신뢰가 쌓인 관계에서 협업의 질을 높이는 편이며, 중요한 의견을 의식적으로 가시화하는 것이 도움이 됩니다.';
  else text='필요한 관계는 유지하되 감정적 조율보다 업무의 핵심과 개인의 자율성을 중요하게 볼 수 있습니다. 협업 시 역할·기준·의사결정권을 분명히 하면 불필요한 마찰을 줄이기 쉽습니다.';

  if (C>=65 && A>=55) text += ' 성실성이 함께 높다면 약속한 일정과 후속조치를 지키는 방식으로 신뢰를 쌓을 가능성이 높지만, 협조 요청을 과도하게 떠안지 않는 경계도 중요합니다.';
  if (O>=65 && A>=55) text += ' 개방성도 높다면 서로 다른 의견을 연결하거나 대안을 조정하는 역할에서 강점이 나타날 수 있습니다.';
  if (N>=60) text += ' 관계의 작은 변화나 평가 신호를 빠르게 감지할 수 있어 분위기 파악에는 도움이 되지만, 상대의 의도를 사실 확인 없이 추정하지 않는 것이 중요합니다.';
  else if (N<40 && A<45) text += ' 갈등 상황에서도 비교적 담담하게 기준을 유지할 수 있으나, 다른 사람이 느끼는 정서적 부담을 별도로 확인하면 협업 비용을 줄일 수 있습니다.';
  return { title:'협업·커뮤니케이션', text };
}

function buildDecisionStyle_(r) {
  const O=Number(r.Openness.pct), C=Number(r.Conscientiousness.pct), E=Number(r.Extraversion.pct), A=Number(r.Agreeableness.pct), N=Number(r.Neuroticism.pct);
  let text='';
  if (O>=56 && C>=56) text='대안을 넓게 살핀 뒤 기준을 세워 좁혀가는 의사결정이 자연스러울 수 있습니다. 새로운 가능성을 받아들이면서도 실행 가능성·일정·후속 영향을 함께 보려는 경향이 있어, 충분한 정보가 있을 때 판단의 질이 높아질 가능성이 있습니다.';
  else if (O>=56 && C<45) text='가능성을 넓게 탐색하고 새로운 선택지를 빠르게 발견하는 데 강점이 있을 수 있습니다. 다만 선택지가 계속 늘어나면 결정이 늦어질 수 있으므로 “언제까지 무엇을 기준으로 정할 것인지”를 먼저 정해두는 것이 효과적입니다.';
  else if (O<45 && C>=56) text='검증된 정보와 기준, 위험요소를 확인한 뒤 결론을 내리는 방식이 편할 수 있습니다. 안정적 판단이 장점이지만, 변화가 필요한 상황에서는 기존 방식 외 대안을 의도적으로 한 번 더 비교하면 판단 폭이 넓어질 수 있습니다.';
  else text='상황의 실용성과 현재 가능한 자원을 보고 비교적 현실적으로 판단하는 편일 수 있습니다. 중요한 결정에서는 근거와 후속 체크포인트를 짧게라도 기록하면 일관성이 높아집니다.';

  if (A>=65) text += ' 친화성이 높아 결정 과정에서 이해관계자의 수용 가능성을 중요하게 볼 수 있으므로, 합의가 필요한 부분과 원칙상 양보하기 어려운 기준을 구분하면 판단이 선명해집니다.';
  else if (A<40) text += ' 친화성이 상대적으로 낮다면 관계적 부담보다 사실과 기준을 우선해 결론을 내릴 수 있어 어려운 의사결정에서 명확성이 강점이 될 수 있습니다.';
  if (N>=65) text += ' 정서민감성이 높을 때는 실패 가능성이나 부정적 결과를 많이 시뮬레이션할 수 있으므로 “확률이 높은 위험”과 “가능하지만 근거가 약한 걱정”을 분리하면 도움이 됩니다.';
  if (E>=70) text += ' 표현속도가 빠른 편이라면 결론을 말하기 전에 다른 사람의 정보와 반대 의견을 먼저 수집하는 순서를 두는 것이 판단의 균형을 높일 수 있습니다.';
  return { title:'의사결정·리더십 경향', text };
}

function buildStressResponse_(r) {
  const N=Number(r.Neuroticism.pct), C=Number(r.Conscientiousness.pct), A=Number(r.Agreeableness.pct), E=Number(r.Extraversion.pct), O=Number(r.Openness.pct);
  let text='';
  if (N>=70) text='압박이 높아지면 걱정·긴장·실수 가능성에 대한 점검이 빠르게 증가할 수 있습니다. 이는 위험 신호를 조기에 발견하는 장점이 될 수 있지만, 불확실성이 오래 지속되면 판단보다 확인에 에너지가 더 많이 쓰일 수 있습니다.';
  else if (N>=56) text='중요한 상황의 위험과 주변 반응을 비교적 빠르게 감지하는 편일 수 있습니다. 적절한 긴장은 준비와 점검에 도움이 되지만, 정보가 부족한 상태가 오래가면 생각이 많아질 가능성이 있습니다.';
  else if (N>=45) text='중요한 상황에서는 긴장을 느끼지만 상황이 정리되면 비교적 회복 가능한 범위에서 반응할 가능성이 있습니다. 스트레스 강도는 업무량보다 통제 가능성이나 관계 상황에 따라 달라질 수 있습니다.';
  else if (N>=30) text='예상치 못한 문제에서도 비교적 차분함을 유지하는 편일 수 있습니다. 감정에 휩쓸리기보다 해야 할 일을 먼저 정리하는 방식이 자연스러울 가능성이 있습니다.';
  else text='압박 상황에서도 정서적 동요를 크게 느끼지 않는 편일 수 있습니다. 긴급한 상황에서 침착함이 강점이 되지만, 주변 구성원이 느끼는 긴장 수준과 자신의 체감이 다를 수 있다는 점은 별도로 확인할 필요가 있습니다.';

  if (C>=65 && N>=56) text += ' 성실성이 함께 높아지면 부담을 줄이기보다 더 준비하고 더 확인하는 방식으로 대응할 수 있으므로, “반드시 해야 할 것”과 “추가로 하면 좋은 것”을 분리하는 것이 중요합니다.';
  if (A>=65 && N>=56) text += ' 친화성이 높다면 갈등이나 타인의 실망 가능성을 개인적인 부담으로 받아들이지 않도록 사실과 관계를 분리해서 확인하는 습관이 도움이 됩니다.';
  if (E>=65 && N>=56) text += ' 외향성이 높다면 압박 시 말과 행동의 반응속도도 빨라질 수 있어, 중요한 갈등은 즉시 결론내기보다 한 번 정리한 뒤 재논의하는 방식이 안정적입니다.';
  if (O>=65 && N>=56) text += ' 개방성이 높으면 여러 가능성을 동시에 검토하는 과정에서 걱정 시나리오도 많아질 수 있으므로 핵심 리스크 몇 가지로 범위를 좁히는 것이 효과적입니다.';
  return { title:'압박·스트레스 반응', text };
}

function buildEnvironment_(r) {
  const O=Number(r.Openness.pct), C=Number(r.Conscientiousness.pct), E=Number(r.Extraversion.pct), A=Number(r.Agreeableness.pct), N=Number(r.Neuroticism.pct);
  const parts=[];
  parts.push(O>=56?'학습·개선 여지가 있고 새로운 방법을 시험할 수 있는 환경':(O<45?'역할·기준·절차가 비교적 명확한 환경':'안정성과 변화가 적절히 섞인 환경'));
  parts.push(C>=56?'목표와 책임범위, 완료기준이 분명한 환경':(C<45?'방법 선택의 자율성과 짧은 실행주기가 있는 환경':'필요한 수준의 구조만 제공되는 환경'));
  parts.push(E>=56?'사람과의 상호작용과 즉각적 피드백이 활발한 환경':(E<45?'독립적으로 깊게 집중할 시간이 보장되는 환경':'개인 집중과 팀 협업이 균형 잡힌 환경'));
  parts.push(A>=56?'상호존중과 협업 규범이 안정적으로 유지되는 환경':(A<45?'논리와 역할 기준이 분명하고 불필요한 관계 조율이 적은 환경':'협력과 자기주장을 모두 허용하는 환경'));
  parts.push(N>=56?'변화 시 정보와 우선순위가 비교적 투명하게 공유되는 환경':(N<45?'변수가 있어도 자율적으로 판단하고 대응할 수 있는 환경':'예측 가능성과 자율성이 적절히 섞인 환경'));
  return {title:'편안하게 일하기 쉬운 환경 경향',text:`${parts.join(', ')}에서 에너지를 비교적 자연스럽게 사용할 가능성이 있습니다. 다섯 요인이 동시에 반영된 선호 경향이며, 특정 직무의 적합·부적합을 판정하는 의미는 아닙니다.`};
}

function buildDevelopmentTips_(r) {
  const p=getPattern_(r);
  const O=Number(r.Openness.pct), C=Number(r.Conscientiousness.pct), E=Number(r.Extraversion.pct), A=Number(r.Agreeableness.pct), N=Number(r.Neuroticism.pct);
  const tips=[];
  const pair=pairKey_(p.top.key,p.second.key);

  const topTip={
    Openness:'높게 나타난 개방성은 새로운 관점과 개선안을 찾는 데 활용하되, 좋은 아이디어를 발견했을 때 “실행할 것 1개”를 먼저 정해 탐색이 실행을 밀어내지 않게 해보세요.',
    Conscientiousness:'높게 나타난 성실성은 신뢰와 완결성을 만드는 핵심 강점입니다. 동시에 모든 일에 같은 완성도 기준을 적용하지 말고 중요도에 따라 완료기준을 다르게 두면 에너지를 더 효율적으로 쓸 수 있습니다.',
    Extraversion:'높게 나타난 외향성은 관계 형성과 추진력에 활용하되, 중요한 회의에서는 먼저 질문과 정보수집을 하고 마지막에 자신의 의견을 정리하는 순서를 사용하면 영향력의 질이 높아질 수 있습니다.',
    Agreeableness:'높게 나타난 친화성은 협업과 신뢰 형성에 활용하되, 동의와 배려가 꼭 같은 것은 아니므로 필요한 반대 의견이나 업무 한계를 명확하게 말하는 연습도 함께 가져가세요.',
    Neuroticism:'높게 나타난 정서민감성은 문제와 위험을 일찍 감지하는 강점으로 활용하되, 걱정이 커질 때는 “사실 / 추정 / 지금 통제 가능한 행동”을 분리해 에너지 소모를 줄여보세요.'
  };
  const topText = p.top.score >= 56 ? topTip[p.top.key] : `다섯 요인 중 상대적으로 가장 두드러진 ${p.top.name}은 ${p.top.score}점으로 중간 범위에 가깝습니다. 이를 고정된 강점으로 단정하기보다 실제 업무에서 어떤 상황에 이 성향이 반복적으로 나타나는지 확인해보세요.`;
  uniquePush_(tips,topText);

  const lowTip={
    Openness:'상대적으로 낮은 개방성은 검증된 방식을 안정적으로 유지하는 데 도움이 됩니다. 변화가 필요한 상황에서는 완전한 전환보다 작은 시험 적용을 통해 새로운 방법을 검증해보세요.',
    Conscientiousness:'상대적으로 낮은 성실성은 상황 변화에 유연하게 반응하는 장점이 될 수 있습니다. 장기 과제만큼은 중간기한·체크리스트·캘린더처럼 외부 구조를 이용하면 강점은 살리고 누락은 줄일 수 있습니다.',
    Extraversion:'상대적으로 낮은 외향성은 깊은 집중과 숙고에 유리할 수 있습니다. 다만 중요한 기여와 의견은 자연스럽게 알아주기를 기다리기보다 문서·정기공유·1:1로 가시화해보세요.',
    Agreeableness:'상대적으로 낮은 친화성은 어려운 기준을 지키고 반대 의견을 명확히 말하는 데 도움이 됩니다. 결론을 전달할 때 상대의 관점이나 영향을 한 문장 먼저 확인하면 협업 저항을 줄일 수 있습니다.',
    Neuroticism:'상대적으로 낮은 정서민감성은 압박 상황에서 침착함을 유지하는 강점이 될 수 있습니다. 본인이 괜찮다고 느끼는 정도와 팀원이 느끼는 부담은 다를 수 있으니 주변의 긴장 신호를 의식적으로 확인해보세요.'
  };
  const lowText = p.lowest.score < 45 ? lowTip[p.lowest.key] : `다섯 요인 중 ${p.lowest.name}이 상대적으로 가장 낮지만 ${p.lowest.score}점으로 중간 범위입니다. 이를 약점으로 보기보다 상황에 따라 다른 성향보다 덜 우선적으로 나타날 수 있는 축으로 이해하는 것이 적절합니다.`;
  uniquePush_(tips,lowText);

  const pairTips={
    'Conscientiousness+Openness':'개방성과 성실성이 함께 강하면 “새로운 방법을 찾아 구조화해 실행하는 것”이 핵심 강점이 됩니다. 개선과제를 잡을 때 아이디어-실행계획-완료기준을 한 세트로 설계해보세요.',
    'Extraversion+Openness':'개방성과 외향성이 함께 강하면 새로운 아이디어를 사람들과 빠르게 확산시키는 데 강점이 있습니다. 초기 흥미가 지나간 뒤에도 남아야 할 한두 개의 실행과제를 명확히 정해두세요.',
    'Agreeableness+Openness':'개방성과 친화성이 함께 강하면 서로 다른 의견을 연결하고 공통점을 찾는 능력이 강점이 될 수 있습니다. 합의를 만드는 과정에서 본인의 기준과 반대 의견도 함께 명료하게 남겨보세요.',
    'Neuroticism+Openness':'개방성과 정서민감성이 함께 높으면 가능성과 위험을 모두 많이 떠올릴 수 있습니다. 대안을 늘리는 단계와 최종 선택을 좁히는 단계를 의도적으로 분리하면 생각의 밀도를 강점으로 바꾸기 쉽습니다.',
    'Conscientiousness+Extraversion':'성실성과 외향성이 함께 강하면 목표를 사람들과 공유하고 추진하는 힘이 장점이 됩니다. 본인이 속도를 내는 만큼 구성원의 이해·동의·준비 수준도 중간중간 확인해보세요.',
    'Agreeableness+Conscientiousness':'성실성과 친화성이 함께 강하면 “믿고 맡길 수 있는 사람”으로 인식되기 쉽습니다. 신뢰가 업무 과수용으로 바뀌지 않도록 우선순위와 수용 가능한 업무량을 명확히 표현해보세요.',
    'Conscientiousness+Neuroticism':'성실성과 정서민감성이 함께 높으면 실수 예방과 준비에는 강하지만 확인이 과도해질 수 있습니다. 시작 전에 완료기준과 검토 횟수를 정해두면 신중함을 효율적으로 사용할 수 있습니다.',
    'Agreeableness+Extraversion':'외향성과 친화성이 함께 강하면 관계를 연결하고 협업 분위기를 만드는 데 강점이 있습니다. 관계를 유지하는 것과 어려운 피드백을 미루는 것을 구분해보세요.',
    'Extraversion+Neuroticism':'외향성과 정서민감성이 함께 높으면 상황 변화에 빠르게 반응하는 장점이 있습니다. 압박이 높을 때 중요한 말이나 결론은 한 번 정리한 뒤 전달하는 습관이 안정성을 높일 수 있습니다.',
    'Agreeableness+Neuroticism':'친화성과 정서민감성이 함께 높으면 타인의 감정과 관계 변화를 세밀하게 읽는 강점이 있습니다. 상대의 반응을 자신의 책임으로 과도하게 받아들이지 않도록 사실과 해석을 분리해보세요.'
  };
  uniquePush_(tips,pairTips[pair]);

  if (C>=60 && N>=55) uniquePush_(tips,'책임감과 긴장이 함께 올라가는 시기에는 업무를 더 떠안기보다 우선순위·완료기준·지원 필요사항을 먼저 명확히 하세요. 강점이 과부하로 바뀌는 지점을 관리하는 것이 중요합니다.');
  else if (C<45 && O>=55) uniquePush_(tips,'아이디어와 유연성은 충분하므로 실행을 돕는 최소 구조만 보완해보세요. 한 주 단위 산출물이나 중간 마감처럼 짧은 리듬을 두면 완료율을 높이기 쉽습니다.');
  else uniquePush_(tips,`현재 ${p.third.name} ${p.third.score}점은 상위 두 성향을 보조하는 축입니다. 이 성향이 잘 발휘됐던 실제 업무 사례를 떠올려 보면 자신의 강점 조합을 더 구체적으로 이해하는 데 도움이 됩니다.`);

  if (A>=60 && E<45) uniquePush_(tips,'배려와 협력 의지는 충분하지만 표현량이 적으면 주변이 이를 알아차리지 못할 수 있습니다. 중요한 지원·제안·반대 의견은 문서나 1:1을 통해 분명히 남겨보세요.');
  else if (A<45 && E>=60) uniquePush_(tips,'직접적인 표현과 추진력은 강점이 될 수 있습니다. 의견을 낸 뒤 “상대는 무엇을 다르게 보고 있는가”를 한 번 더 질문하면 협업 저항을 줄일 수 있습니다.');
  else uniquePush_(tips,`가장 높은 ${p.top.name}과 가장 낮은 ${p.lowest.name}의 차이는 ${p.spread}점입니다. 강한 성향을 더 키우는 것만큼, 반대 상황에서 평소 덜 자연스러운 행동을 의식적으로 선택하는 연습이 성장에 도움이 됩니다.`);

  return tips.slice(0,6);
}

function buildKeywords_(r) {
  const p=getPattern_(r);
  const map={
    Openness:['탐색','학습'],
    Conscientiousness:['구조화','책임'],
    Extraversion:['상호작용','표현'],
    Agreeableness:['협력','배려'],
    Neuroticism:['세밀한 감지','위험 점검']
  };
  const words=[];
  p.sorted.slice(0,2).forEach(f=>map[f.key].forEach(w=>uniquePush_(words,w)));
  if (p.spread<=10) uniquePush_(words,'균형 활용');
  return words.slice(0,5);
}


/**
 * 관리자 전용 HR Insight.
 * 중요: 이 함수명은 '_'로 끝나므로 google.script.run에서 직접 호출할 수 없고,
 * 인증된 getAdminDetail() 내부에서만 사용합니다.
 * 채용/평가/승진/배치의 자동 판정이 아니라 면담·육성·관리 참고를 위한 해석입니다.
 */
function buildHRReport_(r, profile, employeeReport) {
  const O=Number(r.Openness.pct), C=Number(r.Conscientiousness.pct), E=Number(r.Extraversion.pct), A=Number(r.Agreeableness.pct), N=Number(r.Neuroticism.pct);
  const p=getPattern_(r);
  const high=x=>x>=60, veryHigh=x=>x>=75, low=x=>x<40, veryLow=x=>x<25;
  const pair=pairKey_(p.top.key,p.second.key);

  let executiveSummary=`${profile.name} 프로파일이며 ${scorePhrase_(p.top)}과 ${scorePhrase_(p.second)}이 핵심 축입니다. ${scorePhrase_(p.third)}이 보조적으로 작동하고, 상대적으로 낮은 ${scorePhrase_(p.lowest)}은 평소 덜 자연스럽게 사용하는 행동방식을 보여줄 수 있습니다. `;
  if (p.spread<=10) executiveSummary+='다섯 점수의 차이가 작아 특정 성향 하나로 설명하기보다 상황·역할·관계에 따라 행동방식이 달라질 가능성이 높습니다. 관리자 관찰에서는 “어떤 상황에서 어떤 성향이 실제로 먼저 나타나는가”를 확인하는 것이 중요합니다. ';
  else if (p.spread>=35) executiveSummary+=`최고·최저 점수 차이가 ${p.spread}점으로 비교적 커, 선호 행동과 비선호 행동의 대비가 뚜렷할 수 있습니다. 강점이 반복적으로 성과에 연결되는 조건과 반대 성향이 요구될 때의 부담을 구분해 보는 것이 좋습니다. `;
  else executiveSummary+='점수 차이가 적당히 존재해 주된 성향은 분명하면서도 상황에 따라 다른 행동을 선택할 여지도 있는 형태입니다. ';
  if (N>=60) executiveSummary+='정서민감성이 높은 편이어서 불확실성·평가·실수 가능성을 빠르게 감지할 수 있으므로, 압박 시 강점이 세밀한 점검으로 이어지는지 과도한 확인으로 이어지는지 실제 행동으로 구분할 필요가 있습니다.';
  else if (N<40) executiveSummary+='정서민감성이 낮은 편이어서 압박 상황에서 비교적 침착할 수 있으나, 본인의 체감보다 팀원의 긴장이나 관계 신호를 낮게 평가하지 않는지 함께 확인하는 것이 좋습니다.';
  else executiveSummary+='정서민감성은 중간권으로, 업무량 자체보다 통제 가능성·역할 명확성·관계 상황에 따라 스트레스 반응이 달라질 가능성이 있습니다.';

  let workExecution=employeeReport.workStyle.text+' ';
  if (C>=70) workExecution+='HR 관점에서는 높은 계획성과 책임감이 일정관리·후속조치·완결성으로 연결되는지, 아니면 과도한 확인·위임 어려움·업무 과수용으로 바뀌는지를 실제 사례로 구분해서 볼 필요가 있습니다.';
  else if (C<40) workExecution+='장기 과제에서 자발적 구조화가 충분한지 확인하고, 필요하다면 중간 산출물·체크포인트·마감 분할처럼 외부 구조를 제공하는 것이 효과적일 수 있습니다.';
  else workExecution+='성실성이 중간권이므로 중요도 높은 과제와 낮은 과제에서 관리 강도가 달라질 수 있습니다. 우선순위가 바뀌는 상황에서 핵심 마감과 후속조치를 놓치지 않는지 확인하면 실제 업무스타일을 더 정확히 파악할 수 있습니다.';
  if (O>=60 && C>=55) workExecution+=' 개방성과 실행력이 함께 있어 개선 제안을 실제 프로세스로 전환하는 역할에 강점이 있을 수 있으나, 아이디어 수보다 완료된 개선의 질을 기준으로 보는 것이 좋습니다.';
  if (E<40) workExecution+=' 외향성이 낮다면 진행상황을 말로 자주 공유하지 않을 수 있으므로, 보고 빈도 자체보다 산출물·문서·합의된 체크포인트로 진행도를 확인하는 편이 정확합니다.';

  let collaboration=employeeReport.collaboration.text+' ';
  if (A>=70) collaboration+='관리자는 협조성과 관계유지 능력을 긍정적으로 보되, 갈등회피·거절 지연·추가업무 과수용이 함께 나타나지 않는지 확인해야 합니다.';
  else if (A<40) collaboration+='기준과 문제점을 명확히 말하는 장점이 있을 수 있으므로 내용의 타당성과 전달 방식의 효과를 분리해 관찰하는 것이 좋습니다.';
  else collaboration+='협력과 자기주장 사이를 상황에 따라 조절할 가능성이 있어, 실제 갈등상황에서 어떤 기준으로 양보하거나 밀어붙이는지 사례를 통해 확인하면 도움이 됩니다.';
  if (E>=65) collaboration+=' 외향성이 높다면 회의 참여도와 관계형성은 가시적일 수 있지만 발언량이 영향력의 질과 동일하지 않으므로 경청·질문·후속조치까지 함께 봐야 합니다.';
  else if (E<40) collaboration+=' 외향성이 낮다면 공개석상보다 1:1·문서에서 더 정교한 의견을 낼 수 있으므로 회의 발언량만으로 협업 의지를 판단하지 않는 것이 중요합니다.';
  if (N>=60) collaboration+=' 관계의 미묘한 변화에 민감할 수 있어 피드백이나 갈등 이후 행동 변화가 있는지 세심하게 확인하는 편이 좋습니다.';

  let managerApproach='';
  if (C>=60 && O>=60) managerApproach='목표·마감·완료기준은 명확히 합의하고, 세부 실행방법에는 자율성을 주는 방식이 잘 맞을 가능성이 큽니다. “왜 필요한가”와 “어디까지 하면 완료인가”를 함께 주면 탐색성과 실행력이 동시에 살아날 수 있습니다.';
  else if (C>=60) managerApproach='역할·우선순위·완료기준을 분명히 한 뒤 지나친 미세관리보다 합의된 체크포인트에서 확인하는 방식이 적합할 수 있습니다. 책임감이 높은 경우 추가 지시가 없어도 일을 더 넓게 떠안을 수 있으므로 업무 범위도 같이 명시하는 것이 좋습니다.';
  else if (O>=60) managerApproach='방향과 제한조건을 제시하되 방법 선택의 여지를 주는 방식이 효과적일 수 있습니다. 아이디어가 넓어질 가능성이 있으므로 우선순위와 의사결정 시점을 함께 정해 실행으로 연결하는 것이 중요합니다.';
  else managerApproach='핵심 목표와 필수 기준을 짧고 분명하게 제시하고, 방법은 상황에 맞게 선택할 수 있도록 하는 방식이 안정적입니다. 업무를 크게 한 번에 주기보다 중간 산출물을 합의하면 관리 부담도 줄일 수 있습니다.';
  if (E<40) managerApproach+=' 즉석 답변이나 공개적인 의견제시를 강요하기보다 사전 자료·생각할 시간·1:1 확인을 제공하면 더 충분한 정보를 얻을 수 있습니다.';
  if (E>=70) managerApproach+=' 활발한 상호작용이 동기와 속도를 높일 수 있으나 중요한 판단에서는 먼저 듣고 정리하는 시간을 의도적으로 확보하도록 지원하면 좋습니다.';
  if (N>=60) managerApproach+=' 변화가 클 때는 확정된 사항, 미정 사항, 본인이 통제할 수 있는 영역을 구분해 설명하면 불필요한 불확실성을 줄이는 데 도움이 됩니다.';
  if (A>=70) managerApproach+=' 협조적인 태도를 곧바로 여유가 있다는 신호로 해석하지 말고 실제 업무량과 수용 가능한 범위를 별도로 확인하는 것이 좋습니다.';

  let feedbackGuide='';
  if (N>=60) feedbackGuide='피드백은 사람에 대한 평가보다 관찰한 행동-업무 영향-다음 기대행동을 구분해 구체적으로 전달하는 것이 좋습니다. 수정이 꼭 필요한 항목과 선택적 개선사항을 분리하면 피드백이 전체 자기평가로 확대되는 것을 줄일 수 있습니다.';
  else if (A<40) feedbackGuide='근거·기준·기대수준을 명확히 제시하는 피드백이 잘 맞을 가능성이 있습니다. 논점이 분명한 만큼 피드백이 토론으로 이어질 수 있으므로 “결정된 기준”과 “의견을 열어둔 부분”을 구분하면 효율적입니다.';
  else feedbackGuide='구체적 사례와 다음 행동을 중심으로 피드백하고, 상대가 어떻게 이해했는지 확인하는 방식이 안정적입니다. 추상적인 평가보다 재현 가능한 행동 기준을 제시하는 것이 좋습니다.';
  if (C>=70) feedbackGuide+=' 높은 완성도 기준을 가진 경우 한 번의 피드백을 과도하게 확대 적용할 수 있으므로 수정 범위와 우선순위를 명확히 해주는 것이 좋습니다.';
  if (E<40) feedbackGuide+=' 공개 피드백보다 1:1이나 문서 피드백에서 생각을 충분히 정리해 답할 가능성이 있습니다.';
  if (O>=65) feedbackGuide+=' 개선 이유와 배경까지 설명하면 단순 지시보다 새로운 방식을 더 적극적으로 내재화할 가능성이 있습니다.';

  const motives=[];
  uniquePush_(motives,O>=60?'새로운 문제를 배우고 개선안을 시험할 기회':'역할과 기대가 명확하고 결과를 확인할 수 있는 과제');
  uniquePush_(motives,C>=60?'책임 범위와 성취 기준이 분명한 목표':'방법을 유연하게 선택할 수 있는 자율성');
  uniquePush_(motives,E>=60?'사람과 상호작용하고 즉각적인 피드백을 받을 기회':'방해받지 않고 깊게 집중할 수 있는 시간');
  uniquePush_(motives,A>=60?'팀에 기여하고 신뢰를 확인할 수 있는 경험':'자기 기준과 전문성을 존중받는 환경');
  if (N>=60) uniquePush_(motives,'불확실성이 줄고 우선순위가 명확해지는 정보');
  else uniquePush_(motives,'변수가 생겨도 자율적으로 판단할 수 있는 재량');
  const motivationGuide=`동기부여 단서는 ${motives.join(', ')}와 연결될 가능성이 있습니다. 특히 ${p.top.name}과 ${p.second.name}이 동시에 충족되는 과제에서 몰입이 높아질 가능성이 있습니다. 다만 실제 동기요인은 직무·경력단계·보상·개인상황의 영향을 크게 받으므로 1:1에서 직접 확인하는 것이 우선입니다.`;

  let changeResponse='';
  if (O>=60 && N<45) changeResponse='새로운 방식에 대한 거부감이 비교적 낮고 변화 초기의 불확실성에도 비교적 차분할 가능성이 있습니다. 변화의 목적과 핵심 제한조건만 명확하면 자율적으로 실험하고 학습할 수 있으나, 변화 자체가 목적이 되지 않도록 성과기준은 분명히 두는 것이 좋습니다.';
  else if (O>=60 && N>=60) changeResponse='변화에는 관심이 있지만 동시에 실패 가능성·관계 변화·예상 리스크를 많이 고려할 수 있습니다. 변화의 목적, 단계, 되돌릴 수 있는 범위, 지원체계를 구체화하면 탐색성을 살리면서 부담을 줄일 수 있습니다.';
  else if (O<45 && N>=60) changeResponse='갑작스럽고 기준이 불명확한 변화에서 부담이 커질 수 있습니다. 기존 방식 중 유지되는 것과 달라지는 것, 전환 일정, 성공기준을 단계적으로 설명하면 수용성이 높아질 가능성이 있습니다.';
  else if (O<45 && N<45) changeResponse='변화의 실용성이 확인되면 비교적 담담하게 대응할 수 있으나, 새 방식의 필요성을 충분히 납득하지 못하면 기존 방식을 유지하려 할 가능성이 있습니다. 실제 이점과 구체적인 전환 절차를 제시하는 것이 효과적입니다.';
  else changeResponse='변화의 필요성과 실용성이 납득되면 수용할 가능성이 높습니다. 추상적인 혁신 메시지보다 실제 업무에서 무엇이 달라지고 어떤 지원을 받을 수 있는지 구체적으로 설명하는 편이 효과적입니다.';
  if (C>=65) changeResponse+=' 성실성이 높다면 변화 이후 새로운 기준·프로세스가 명확해질수록 정착 속도가 빨라질 수 있습니다.';
  else if (C<40) changeResponse+=' 성실성이 낮은 편이라면 변화 적응은 빠르더라도 새 방식의 반복적 정착을 위해 체크포인트를 두는 것이 좋습니다.';

  let conflictPressure=employeeReport.stressResponse.text+' ';
  if (A>=65 && N>=55) conflictPressure+='갈등을 겉으로 크게 드러내지 않으면서 내부 부담이 누적될 가능성을 확인해야 합니다. “괜찮다”는 답만 보기보다 이후 행동 변화·업무 회피·과도한 맞춤 행동이 있는지 살펴보는 것이 좋습니다.';
  else if (A<40 && N<45) conflictPressure+='갈등 상황에서 비교적 직접적이고 냉정하게 문제를 다룰 수 있으나, 다른 구성원이 느끼는 심리적 압박과 관계 비용을 별도로 확인해야 합니다.';
  else if (E>=65 && N>=55) conflictPressure+='압박이 높을 때 즉각적인 말이나 행동이 강해질 수 있으므로 중요한 갈등은 사실관계를 정리한 뒤 재논의하는 절차가 도움이 될 수 있습니다.';
  else if (E<40 && N>=55) conflictPressure+='불편함을 즉시 드러내기보다 내부적으로 오래 생각할 수 있으므로 말수가 줄거나 회피 행동이 나타나는지 1:1에서 확인하는 편이 좋습니다.';
  else conflictPressure+='실제 갈등 상황에서는 점수보다 문제의 중요도, 상대와의 관계, 역할 권한에 따라 행동이 달라질 수 있으므로 최근 실제 사례를 중심으로 확인하는 것이 좋습니다.';

  const overuse=[];
  if (O>=70) uniquePush_(overuse,'개방성의 과사용: 아이디어 확장·변경이 잦아져 우선순위가 흔들리거나 검증된 방식을 과소평가할 수 있음');
  if (C>=70) uniquePush_(overuse,'성실성의 과사용: 완벽주의, 과도한 확인, 책임 과수용, 위임의 어려움으로 이어질 수 있음');
  if (E>=70) uniquePush_(overuse,'외향성의 과사용: 발언·행동 속도가 빨라 다른 구성원의 숙고시간을 줄이거나 주도권이 편중될 수 있음');
  if (A>=70) uniquePush_(overuse,'친화성의 과사용: 갈등 회피, 거절 지연, 타인의 요구를 과도하게 수용하는 방향으로 나타날 수 있음');
  if (N>=70) uniquePush_(overuse,'정서민감성의 과사용: 위험 감지가 반복적 걱정·확인·긴장으로 확대되어 에너지 소모가 커질 수 있음');
  if (!overuse.length) {
    uniquePush_(overuse,`${p.top.name}이 상대적으로 가장 높은 성향이지만 극단적인 수준은 아닙니다. 강점의 과사용보다 특정 상황에서 ${p.top.name} 중심 행동이 반복되는지 확인하는 것이 더 중요합니다.`);
    uniquePush_(overuse,`${p.lowest.name}은 상대적으로 낮은 축이므로 이 행동이 필요한 상황에서 피로감·회피·보완전략이 나타나는지 살펴보는 것이 좋습니다.`);
  }

  const growth=buildDevelopmentTips_(r).slice();
  if (pair==='Agreeableness+Conscientiousness') uniquePush_(growth,'책임감과 협조성이 함께 높다면 업무를 잘 받아내는 것이 장점이지만, 수용 가능한 업무량과 우선순위를 명확히 말하는 행동을 별도 역량으로 개발할 필요가 있습니다.');
  if (E<40) uniquePush_(growth,'조용한 기여가 조직에서 놓치지 않도록 성과와 의견을 정기 공유·문서·1:1 등으로 가시화하도록 지원하면 좋습니다.');
  if (O>=60 && C<45) uniquePush_(growth,'탐색과 아이디어를 완료로 연결할 수 있도록 짧은 실행주기와 중간 산출물을 두는 방식이 도움이 됩니다.');

  let leadership='';
  if (E>=60 && C>=60) leadership='목표를 명확히 하고 사람들을 움직이는 추진형 행동이 나타날 가능성이 있습니다. 목표 공유와 실행속도는 강점이 될 수 있지만, 리더가 답을 먼저 제시하기 전에 구성원의 정보·반대 의견을 수집하는 행동이 함께 있는지 확인해야 합니다.';
  else if (A>=60 && C>=60) leadership='신뢰·책임·지원에 기반한 안정적 리더십 행동이 나타날 수 있습니다. 구성원을 배려하고 약속을 지키는 강점이 있지만, 성과기준을 낮추거나 어려운 피드백을 미루지 않는지가 중요한 보완점입니다.';
  else if (O>=60 && E>=60) leadership='비전·변화·아이디어를 제시하고 구성원의 참여를 끌어내는 변화지향 행동이 나타날 수 있습니다. 새로운 방향을 제시하는 능력과 함께 우선순위·역할·운영리듬으로 정착시키는 행동을 확인할 필요가 있습니다.';
  else if (E<45 && C>=60) leadership='말로 존재감을 크게 드러내기보다 기준·준비·일관된 실행으로 신뢰를 만드는 조용한 리더십이 가능할 수 있습니다. 구성원이 리더의 의도와 판단기준을 충분히 알 수 있도록 설명과 피드백을 의식적으로 가시화하는 것이 중요합니다.';
  else leadership=`현재 점수 조합만으로 특정 리더십 스타일을 강하게 단정하기보다, ${p.top.name}의 장점이 목표설정·의사결정·갈등조정·피드백 상황에서 어떻게 나타나는지 실제 행동을 확인하는 것이 좋습니다. 성격점수는 리더 적합성 판정도구가 아닙니다.`;
  if (N>=65) leadership+=' 압박 시 리더의 긴장이나 우려가 팀에 전달되는 방식도 별도로 관찰할 필요가 있습니다.';
  if (A<40) leadership+=' 어려운 결정을 내리는 명확성은 강점이 될 수 있지만 구성원의 수용과 설명 과정이 충분한지도 함께 봐야 합니다.';

  const workEnvironment=employeeReport.environment.text+' HR 운영에서는 이 조건을 “배치 적합성”으로 자동 판정하기보다, 같은 직무 안에서도 업무방식·회의구조·피드백 주기·자율성 수준을 조정하는 참고자료로 사용하는 것이 적절합니다.';

  const observe=[];
  const topObs={
    Openness:'새로운 아이디어를 제안한 뒤 실제 우선순위와 실행과제로 좁혀 완료까지 연결하는가',
    Conscientiousness:'높은 기준이 일정준수와 품질로 연결되는가, 아니면 과도한 재확인·위임 어려움으로 이어지는가',
    Extraversion:'활발한 발언과 관계형성이 다른 구성원의 의견수집·경청·후속조치까지 연결되는가',
    Agreeableness:'협조성과 배려가 팀 신뢰로 연결되는가, 아니면 거절 지연·업무 과수용·갈등 회피로 이어지는가',
    Neuroticism:'위험 신호를 빠르게 발견하는 강점이 사전 대비로 연결되는가, 아니면 불확실성에서 확인행동과 긴장이 과도해지는가'
  };
  uniquePush_(observe,topObs[p.top.key]);
  const secondObs={
    Openness:'변화가 필요한 상황에서 기존 방식과 새로운 방식의 장단점을 실제 근거로 비교하는가',
    Conscientiousness:'장기과제에서 중간마감·후속조치·문서화를 안정적으로 유지하는가',
    Extraversion:'회의와 1:1 등 상황에 따라 표현방식을 조절하고 필요한 정보를 적절히 공유하는가',
    Agreeableness:'의견이 다를 때 관계를 유지하면서도 자신의 기준과 반대 의견을 분명히 표현하는가',
    Neuroticism:'피드백·갈등·업무량 증가 후 회복 방식과 행동 변화가 어떻게 나타나는가'
  };
  uniquePush_(observe,secondObs[p.second.key]);
  const lowObs={
    Openness:'새로운 방식이 필요한 상황에서 익숙한 방법을 너무 빠르게 고수하지 않는가',
    Conscientiousness:'반복관리·장기마감·세부 후속조치에서 누락을 막기 위한 자기관리 방식이 있는가',
    Extraversion:'중요한 의견과 성과가 실제 기여도보다 적게 가시화되지 않는가',
    Agreeableness:'명확한 기준과 직접적인 표현이 협업 상대에게 불필요한 방어를 만들지 않는가',
    Neuroticism:'본인의 침착함 때문에 다른 구성원의 긴장·감정·리스크 신호를 과소평가하지 않는가'
  };
  uniquePush_(observe,lowObs[p.lowest.key]);
  const pairObs={
    'Conscientiousness+Openness':'개선 아이디어가 실제 프로세스·일정·산출물로 전환되는 비율이 높은가',
    'Extraversion+Openness':'새로운 시도와 대외적 에너지가 초기 추진 이후에도 지속적인 실행으로 연결되는가',
    'Agreeableness+Openness':'다양한 의견을 연결하는 과정에서 결론과 본인의 기준이 지나치게 흐려지지 않는가',
    'Neuroticism+Openness':'많은 가능성과 위험을 검토한 뒤 적절한 시점에 선택지를 좁히고 결정할 수 있는가',
    'Conscientiousness+Extraversion':'목표 추진속도가 팀의 이해·준비 수준보다 지나치게 앞서지 않는가',
    'Agreeableness+Conscientiousness':'신뢰와 책임감 때문에 자신의 우선순위보다 다른 사람의 요청을 반복적으로 먼저 처리하지 않는가',
    'Conscientiousness+Neuroticism':'실수예방을 위한 점검이 업무품질을 높이는 수준에서 멈추는가, 아니면 불필요한 확인으로 늘어나는가',
    'Agreeableness+Extraversion':'관계형성과 참여촉진이 어려운 피드백·거절·경계설정 상황에서도 유지되는가',
    'Extraversion+Neuroticism':'압박 시 즉각적인 반응이 사실확인보다 앞서지 않는가',
    'Agreeableness+Neuroticism':'관계의 불편함을 자신의 책임으로 과도하게 받아들이거나 내부에 누적하지 않는가'
  };
  uniquePush_(observe,pairObs[pair]);
  if (C>=55) uniquePush_(observe,'우선순위가 갑자기 바뀌었을 때 기존 계획을 재구성하고 핵심 마감을 지키는 방식이 어떻게 나타나는가');
  else uniquePush_(observe,'업무가 여러 개 겹쳤을 때 스스로 우선순위와 중간마감을 만드는 행동이 나타나는가');
  if (N>=55) uniquePush_(observe,'정보가 불완전하거나 평가가 예상되는 상황에서 평소보다 확인·보고·회피 행동이 증가하는가');
  else uniquePush_(observe,'긴급한 상황에서 침착함을 유지하면서도 주변 구성원의 부담과 리스크를 충분히 확인하는가');
  uniquePush_(observe,'검사에서 나타난 성향과 실제 업무행동이 일치하는지 최근 3개월의 구체적인 사례 1~2개로 교차확인할 것');

  const questions=[
    C>=60?'업무의 완성도를 판단할 때 본인이 사용하는 기준은 무엇인가요? 어느 시점에 “충분히 완료됐다”고 판단하나요?':'업무 일정이 길어질 때 중간 진행상황과 마감을 관리하는 본인만의 방법이 있나요?',
    O>=60?'새로운 방식이나 개선 아이디어가 생겼을 때 실제 업무에 적용할지 판단하는 기준은 무엇인가요?':'기존 방식과 새로운 방식 중 하나를 선택해야 할 때 어떤 정보가 있어야 변화가 납득되나요?',
    E>=60?'회의나 협업에서 의견이 빠르게 갈릴 때 본인은 어떤 방식으로 다른 사람의 의견을 확인하나요?':'회의에서 바로 말하기 어려운 의견이 있을 때 어떤 방식으로 전달하는 것이 가장 편한가요?',
    A>=60?'팀의 요청과 본인의 우선순위가 충돌할 때 보통 어떻게 조정하나요?':'동료와 의견이 크게 다를 때 관계와 업무 기준 사이에서 무엇을 우선해 판단하나요?',
    N>=60?'업무 압박이 높아질 때 본인이 가장 먼저 알아차리는 스트레스 신호는 무엇이며, 어떤 지원이 실제로 도움이 되나요?':'긴급하거나 불확실한 상황에서 본인은 어떤 기준으로 상황을 정리하고 주변 사람의 부담을 확인하나요?',
    `현재 결과에서 ${p.top.name}이 가장 높고 ${p.lowest.name}이 상대적으로 낮게 나타났습니다. 실제 업무에서 이 차이가 가장 분명하게 드러났던 사례가 있나요?`,
    '최근 3개월 동안 가장 몰입이 잘 되었던 업무와 가장 에너지가 많이 소모된 업무는 각각 무엇이었나요? 두 상황의 차이는 무엇이었나요?',
    '관리자에게 업무 지시나 피드백을 받을 때 가장 이해하기 쉽고 동기부여가 되는 방식은 무엇인가요?'
  ];

  return {
    confidentiality:'관리자 전용 HR Insight · 응답자 화면에는 이 데이터가 전송되지 않습니다.',
    executiveSummary,
    workExecution,
    collaboration,
    managerApproach,
    feedbackGuide,
    motivationGuide,
    changeResponse,
    conflictPressure,
    strengthOveruse:overuse.slice(0,6),
    growthDevelopment:growth.slice(0,7),
    leadershipBehavior:leadership,
    workEnvironment,
    observationPoints:observe.slice(0,7),
    oneOnOneQuestions:questions,
    validationGuide:'이 분석은 자기보고식 BIG5 점수의 경향을 HR 관점에서 번역한 참고자료입니다. 실제 업무사례, 면담 내용, 관리자·동료의 관찰과 함께 확인해야 하며 채용·평가·승진·배치·징계 등 인사 의사결정을 자동화하거나 단독으로 판단하는 기준으로 사용하지 않습니다. 정서민감성 점수는 정신건강 진단이나 업무능력 판정이 아닙니다.'
  };
}

function buildHeaders_() {
  const base = [
    'submissionId', 'submittedAt', 'name', 'department', 'position', 'email', 'consent',
    'O_avg', 'O_pct', 'C_avg', 'C_pct', 'E_avg', 'E_pct', 'A_avg', 'A_pct', 'N_avg', 'N_pct',
    'profileName', 'profileSummary', 'profileStrengths', 'profileCautions', 'top1', 'top2', 'mailStatus'
  ];
  for (let i = 1; i <= 60; i++) base.push('Q' + i);
  // V5: 기존 데이터와의 호환성을 위해 관리자 전용 컬럼은 맨 뒤에 둡니다.
  base.push('deleteStatus', 'deletedAt', 'deletedBy', 'hrMemo', 'hrStrengthNote', 'hrDevelopmentNote', 'nextFollowUp', 'hrNotesUpdatedAt');
  return base;
}

function buildRow_(ctx) {
  const r = ctx.result;
  const p = ctx.profile;
  const row = [
    ctx.submissionId,
    ctx.now,
    ctx.payload.name.trim(),
    ctx.payload.department.trim(),
    ctx.payload.position.trim(),
    ctx.normalizedEmail,
    '동의',
    r.Openness.avg, r.Openness.pct,
    r.Conscientiousness.avg, r.Conscientiousness.pct,
    r.Extraversion.avg, r.Extraversion.pct,
    r.Agreeableness.avg, r.Agreeableness.pct,
    r.Neuroticism.avg, r.Neuroticism.pct,
    p.name, p.summary, p.strengths, p.cautions, p.top1, p.top2, 'PENDING'
  ];
  for (let i = 1; i <= 60; i++) row.push(Number(ctx.payload.answers[i]));
  row.push('ACTIVE', '', '', '', '', '', '', '');
  return row;
}

function emailAlreadySubmitted_(sheet, normalizedEmail) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;
  ensureDeleteColumns_(sheet);
  const values = sheet.getDataRange().getValues();
  const idx = indexMap_(values[0]);
  return values.slice(1).some(r => {
    const email = String(r[idx.email] || '').trim().toLowerCase();
    const status = String(r[idx.deleteStatus] || 'ACTIVE').toUpperCase();
    // 휴지통으로 보낸 테스트/오류 응답은 다시 제출할 수 있게 합니다.
    return email === normalizedEmail && status !== 'DELETED';
  });
}

function sendAdminEmail_(ctx) {
  const r = ctx.result;
  const p = ctx.profile;
  const report = ctx.report || buildDetailedReport_(r, p);
  const submittedAt = formatDate_(ctx.now);

  const factorHtml = report.factors.map(f => `
    <div style="border:1px solid #e7eaf0;border-radius:14px;padding:16px;margin:10px 0;background:#fff">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:center">
        <div><b style="font-size:16px">${escapeHtml_(f.name)}</b> <span style="color:#667085;font-size:12px">${escapeHtml_(f.level)}</span></div>
        <div style="font-size:22px;font-weight:800;color:#2563eb">${f.score}</div>
      </div>
      <p style="font-weight:700;margin-bottom:6px">${escapeHtml_(f.headline)}</p>
      <p style="color:#475467;line-height:1.65;margin:6px 0">${escapeHtml_(f.description)}</p>
      <p style="margin:8px 0"><b>업무에서 보일 수 있는 경향</b><br>${escapeHtml_(f.work)}</p>
      <p style="margin:8px 0"><b>주의해서 볼 부분</b><br>${escapeHtml_(f.watch)}</p>
    </div>`).join('');

  const tipsHtml = report.developmentTips.map(t => `<li style="margin:8px 0;line-height:1.55">${escapeHtml_(t)}</li>`).join('');

  const answersHtml = QUESTIONS.map(q => {
    const answer = Number(ctx.payload.answers[q.id]);
    const scored = q.reverse ? 8 - answer : answer;
    return '<tr>' +
      '<td style="padding:7px;border-bottom:1px solid #eee;vertical-align:top">' + q.id + '</td>' +
      '<td style="padding:7px;border-bottom:1px solid #eee">' + escapeHtml_(q.text) + (q.reverse ? ' <span style="color:#999">(역채점)</span>' : '') + '</td>' +
      '<td style="padding:7px;border-bottom:1px solid #eee;text-align:center">' + answer + '</td>' +
      '<td style="padding:7px;border-bottom:1px solid #eee;text-align:center">' + scored + '</td>' +
      '</tr>';
  }).join('');

  const html = `
    <div style="font-family:Arial,'Noto Sans KR',sans-serif;max-width:820px;margin:auto;color:#1f2937;background:#f7f8fb;padding:24px">
      <div style="background:white;border-radius:20px;padding:24px;border:1px solid #e7eaf0">
        <div style="font-size:12px;color:#667085">BIG5 EMPLOYEE REPORT</div>
        <h2 style="margin:4px 0 4px">BIG5 진단 완료 - ${escapeHtml_(ctx.payload.name)}</h2>
        <p style="color:#6b7280;margin-top:0">${submittedAt}</p>

        <h3>응답자 정보</h3>
        <table style="border-collapse:collapse;width:100%">
          <tr><td style="padding:6px;font-weight:bold">이름</td><td>${escapeHtml_(ctx.payload.name)}</td></tr>
          <tr><td style="padding:6px;font-weight:bold">부서</td><td>${escapeHtml_(ctx.payload.department)}</td></tr>
          <tr><td style="padding:6px;font-weight:bold">직급</td><td>${escapeHtml_(ctx.payload.position)}</td></tr>
          <tr><td style="padding:6px;font-weight:bold">이메일</td><td>${escapeHtml_(ctx.normalizedEmail)}</td></tr>
        </table>

        <h3 style="margin-top:24px">BIG5 환산점수</h3>
        <table style="border-collapse:collapse;width:100%;text-align:center">
          <tr style="background:#f3f4f6"><th style="padding:8px">개방성</th><th>성실성</th><th>외향성</th><th>친화성</th><th>정서민감성</th></tr>
          <tr><td style="padding:10px">${r.Openness.pct}</td><td>${r.Conscientiousness.pct}</td><td>${r.Extraversion.pct}</td><td>${r.Agreeableness.pct}</td><td>${r.Neuroticism.pct}</td></tr>
        </table>
        <p style="font-size:12px;color:#667085;line-height:1.55">${escapeHtml_(report.scoreNote)}</p>

        <div style="background:#eef4ff;border:1px solid #dbe7ff;border-radius:16px;padding:18px;margin-top:18px">
          <div style="font-size:12px;color:#667085">조직 성향 프로파일</div>
          <h2 style="margin:4px 0 10px">${escapeHtml_(p.name)}</h2>
          <p style="line-height:1.65">${escapeHtml_(report.overall)}</p>
          <p><b>두드러진 요인:</b> ${escapeHtml_(p.top1)} + ${escapeHtml_(p.top2)}</p>
        </div>

        <h3 style="margin-top:28px">요인별 상세 해석</h3>
        ${factorHtml}

        <h3 style="margin-top:28px">통합 해석</h3>
        <div style="border:1px solid #e7eaf0;border-radius:14px;padding:16px;margin:10px 0"><b>${escapeHtml_(report.workStyle.title)}</b><p style="line-height:1.65">${escapeHtml_(report.workStyle.text)}</p></div>
        <div style="border:1px solid #e7eaf0;border-radius:14px;padding:16px;margin:10px 0"><b>${escapeHtml_(report.collaboration.title)}</b><p style="line-height:1.65">${escapeHtml_(report.collaboration.text)}</p></div>
        <div style="border:1px solid #e7eaf0;border-radius:14px;padding:16px;margin:10px 0"><b>${escapeHtml_(report.decisionStyle.title)}</b><p style="line-height:1.65">${escapeHtml_(report.decisionStyle.text)}</p></div>
        <div style="border:1px solid #e7eaf0;border-radius:14px;padding:16px;margin:10px 0"><b>${escapeHtml_(report.stressResponse.title)}</b><p style="line-height:1.65">${escapeHtml_(report.stressResponse.text)}</p></div>
        <div style="border:1px solid #e7eaf0;border-radius:14px;padding:16px;margin:10px 0"><b>${escapeHtml_(report.environment.title)}</b><p style="line-height:1.65">${escapeHtml_(report.environment.text)}</p></div>

        <h3 style="margin-top:28px">활용·개발 포인트</h3>
        <ul>${tipsHtml}</ul>

        <p style="font-size:12px;color:#667085;line-height:1.55">${escapeHtml_(report.interpretationNote)}</p>

        <h3 style="margin-top:32px">60문항 원응답 / 채점값</h3>
        <table style="border-collapse:collapse;width:100%;font-size:13px">
          <tr style="background:#f3f4f6"><th style="padding:7px">No.</th><th>문항</th><th>응답</th><th>채점값</th></tr>
          ${answersHtml}
        </table>
      </div>
    </div>`;

  const plain = [
    '[BIG5 진단 완료] ' + ctx.payload.name,
    '제출일: ' + submittedAt,
    '부서/직급: ' + ctx.payload.department + ' / ' + ctx.payload.position,
    '이메일: ' + ctx.normalizedEmail,
    '',
    'O 개방성: ' + r.Openness.pct,
    'C 성실성: ' + r.Conscientiousness.pct,
    'E 외향성: ' + r.Extraversion.pct,
    'A 친화성: ' + r.Agreeableness.pct,
    'N 정서민감성: ' + r.Neuroticism.pct,
    '프로파일: ' + p.name,
    '',
    report.overall,
    '',
    report.workStyle.title + ': ' + report.workStyle.text,
    report.collaboration.title + ': ' + report.collaboration.text,
    report.decisionStyle.title + ': ' + report.decisionStyle.text,
    report.stressResponse.title + ': ' + report.stressResponse.text
  ].join('\n');

  MailApp.sendEmail({
    to: CONFIG.ADMIN_EMAIL,
    subject: '[BIG5 진단 완료] ' + ctx.payload.name + ' / ' + ctx.payload.department,
    body: plain,
    htmlBody: html,
    name: 'BIG5 성격진단 시스템'
  });
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_PROPERTY_KEY);
  if (!id) throw new Error('초기 설정이 되지 않았습니다. Apps Script에서 setupProject()를 먼저 1회 실행해 주세요.');
  return SpreadsheetApp.openById(id);
}

function getDataSheet_() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) throw new Error('응답 데이터 시트를 찾을 수 없습니다. setupProject()를 다시 실행해 주세요.');
  return sheet;
}

function assertAdmin_(password) {
  const configured = String(CONFIG.ADMIN_PASSWORD || '').trim();
  if (!configured) throw new Error('독립 관리자 접속키가 설정되지 않았습니다. ORBIT HR Admin에서 접속해 주세요.');
  if (String(password || '') !== configured) throw new Error('관리자 비밀번호가 올바르지 않습니다.');
}

function indexMap_(headers) {
  const map = {};
  headers.forEach((h, i) => { map[String(h)] = i; });
  return map;
}

function formatDate_(value) {
  const date = value instanceof Date ? value : new Date(value);
  return Utilities.formatDate(date, Session.getScriptTimeZone() || 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}

function formatDateOnly_(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (isNaN(date.getTime())) return '';
  return Utilities.formatDate(date, Session.getScriptTimeZone() || 'Asia/Seoul', 'yyyy-MM-dd');
}

function escapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


  return {
    doGet: doGet,
    setupProject: setupProject,
    getSurveyDefinition: getSurveyDefinition,
    adminLogin: adminLogin,
    adminLogout: adminLogout,
    assertAdminSession_: assertAdminSession_,
    submitSurvey: submitSurvey,
    getAdminRows: getAdminRows,
    getAdminDetail: getAdminDetail,
    saveAdminHRNotes: saveAdminHRNotes,
    softDeleteAdminResponses: softDeleteAdminResponses,
    restoreAdminResponses: restoreAdminResponses,
    permanentlyDeleteAdminResponses: permanentlyDeleteAdminResponses,
    normalizeSubmissionIds_: normalizeSubmissionIds_,
    withDataLock_: withDataLock_,
    ensureDeleteColumns_: ensureDeleteColumns_,
    validatePayload_: validatePayload_,
    calculateResults_: calculateResults_,
    buildProfile_: buildProfile_,
    getPattern_: getPattern_,
    scorePhrase_: scorePhrase_,
    uniquePush_: uniquePush_,
    relativeSignal_: relativeSignal_,
    pairKey_: pairKey_,
    buildDetailedReport_: buildDetailedReport_,
    scoreBand_: scoreBand_,
    buildWorkStyle_: buildWorkStyle_,
    buildCollaboration_: buildCollaboration_,
    buildDecisionStyle_: buildDecisionStyle_,
    buildStressResponse_: buildStressResponse_,
    buildEnvironment_: buildEnvironment_,
    buildDevelopmentTips_: buildDevelopmentTips_,
    buildKeywords_: buildKeywords_,
    buildHRReport_: buildHRReport_,
    buildHeaders_: buildHeaders_,
    buildRow_: buildRow_,
    emailAlreadySubmitted_: emailAlreadySubmitted_,
    sendAdminEmail_: sendAdminEmail_,
    getSpreadsheet_: getSpreadsheet_,
    getDataSheet_: getDataSheet_,
    assertAdmin_: assertAdmin_,
    indexMap_: indexMap_,
    formatDate_: formatDate_,
    formatDateOnly_: formatDateOnly_,
    escapeHtml_: escapeHtml_,
    CONFIG: CONFIG
  };
})();

function big5_getSurveyDefinition(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.getSurveyDefinition.apply(null, arguments); }
function big5_submitSurvey(){ throw new Error('ORBIT 직원 포털 로그인 후 진단해 주세요.'); }
function big5_adminLogin(){ throw new Error('ORBIT HR Admin SSO로 접속해 주세요.'); }
function big5_adminLogout(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.adminLogout.apply(null, arguments); }
function big5_getAdminRows(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.getAdminRows.apply(null, arguments); }
function big5_getAdminDetail(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.getAdminDetail.apply(null, arguments); }
function big5_saveAdminHRNotes(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.saveAdminHRNotes.apply(null, arguments); }
function big5_softDeleteAdminResponses(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.softDeleteAdminResponses.apply(null, arguments); }
function big5_restoreAdminResponses(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.restoreAdminResponses.apply(null, arguments); }
function big5_permanentlyDeleteAdminResponses(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.permanentlyDeleteAdminResponses.apply(null, arguments); }
function big5_setupProject(){ orbitApplyBig5RuntimeConfig_(); return ORBIT_BIG5.setupProject(); }
