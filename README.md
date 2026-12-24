# ORBIT People OS v1.4.2 Optimized

Google Apps Script + Google Sheets 기반 통합 HR 시스템입니다.

- 직원용: `?app=people`
- 관리자용: `?app=admin`
- 모듈: ATS 채용, 온보딩, 성과관리, Big5, 리더십 진단

## 신규 설치

1. 새 Google Apps Script 프로젝트를 만듭니다.
2. 이 압축파일의 `.gs`, `.html`, `appsscript.json`을 프로젝트에 올립니다.
   - clasp를 쓰면 압축을 푼 폴더에서 `clasp push`를 실행합니다.
   - 수동으로 올릴 때는 파일명과 확장자를 그대로 유지하세요.
3. `Setup.gs` 상단에서 회사명, HR 이름, HR 이메일을 수정합니다.
   - `INITIAL_PASSWORD`를 비워두면 임시비밀번호가 자동 생성됩니다.
   - 자동 생성된 비밀번호는 `ORBIT_setup()` 실행 결과의 `initialHrTempPassword`에 한 번만 표시됩니다.
4. Apps Script 편집기에서 `ORBIT_setup()`을 1회 실행하고 권한을 승인합니다.
5. `ORBIT_selfTest_v142()`를 실행해 `ok: true`인지 확인합니다.
6. 웹 앱으로 배포합니다.
   - 실행 계정: 배포한 사용자
   - 액세스: `appsscript.json` 기본값은 Google 계정 로그인 필요(`ANYONE`)입니다.
   - 회사 Google Workspace만 허용하려면 배포 설정에서 도메인 제한을 검토하세요.
7. HR Admin으로 로그인해 초기 비밀번호를 즉시 변경합니다.

## Gemini 이력서 분석

API Key를 HTML이나 브라우저에 넣지 않습니다.

Apps Script 편집기에서 **프로젝트 설정 → 스크립트 속성**에 다음을 추가하세요.

- `GEMINI_API_KEY`: 필수
- `GEMINI_MODEL`: 선택, 기본값 `gemini-3.6-flash`

설정하지 않으면 ATS의 Gemini 분석만 비활성화되고 나머지 기능은 동작합니다.
이력서 텍스트/PDF는 ORBIT 서버를 거쳐 Gemini로 전송되므로, 실제 지원자 정보를 쓰기 전에 개인정보 처리·동의·보관 정책을 먼저 정하세요.

## v1.4.2 주요 변경

- 모듈 진입 시 로그인 화면이 번쩍이는 현상 완화
- 모듈 SSO 티켓 2분·1회용으로 변경
- 공유 초기 임시비밀번호 제거, 계정별 임시비밀번호 발급 및 1회 표시
- 비밀번호 최소 10자, 반복 해시 적용
- Big5/리더십 레거시 직접 제출·직접 관리자 로그인 차단
- Gemini 호출을 브라우저에서 Apps Script 서버로 이전
- ATS 전체 JSON 덮어쓰기를 공고/지원자 레코드 단위 저장으로 변경
- ATS 저장 디바운스, 변경 레코드만 쓰기, 동시수정 revision 검사
- 성과관리 직원 화면은 필요한 테이블만 조회
- 로그인 시 Users 테이블만 조회
- 레코드 일괄 추가 시 묶음 쓰기
- 감사 로그에서 비밀번호 해시/salt 제거
- 리더십 모듈 내부 중복 Base64 HTML 제거
- ATS 최초 실행 시 데모 데이터 자동 생성 중단
- 신규 설치 시 온보딩/히스토리/ATS 저장소까지 한 번에 준비
- `appsscript.json`, 설치 문서, v1.4.2 self-test 추가

## 주의

- 데모 계정/데이터 생성은 기본 비활성화되어 있습니다. 테스트 환경에서만 Script Properties에 `ORBIT_ALLOW_DEMO_SEED=true`를 설정하세요.
- DB 스프레드시트는 연봉·평가·진단·지원자 정보가 들어가므로 공유 범위를 최소 인원으로 제한하세요.
- 운영 전 백업/복구 절차를 정하고, 실제 데이터로 테스트하지 마세요.
- 이 버전은 정적 코드 검증까지 완료한 패키지입니다. 실제 Apps Script 배포 환경에서의 로그인, 메일, Gemini, 동시수정 테스트는 설치 후 확인이 필요합니다.
