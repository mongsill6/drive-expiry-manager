# Drive Expiry Manager

Google Drive 공유 링크의 만료일을 관리하고, 만료 예정 알림 및 자동 해제를 수행하는 Google Apps Script 프로젝트입니다.

## 주요 기능

- 📋 공유 링크 만료일 트래커 (스프레드시트 자동 생성)
- ⏰ 만료 D-day 알림 (이메일 / 슬랙)
- 🔒 만료된 공유 링크 자동 해제
- 📂 폴더 전체 스캔 및 일괄 등록
- 🔄 주기적 자동 체크 (트리거)

## 설치법

1. [Google Apps Script](https://script.google.com)에서 새 프로젝트 생성
2. `Code.gs`, `Config.gs` 파일을 각각 복사하여 붙여넣기
3. `appsscript.json` 내용으로 매니페스트 파일 교체 (보기 → 매니페스트 파일 표시)
4. Drive API 고급 서비스 활성화:
   - 리소스 → 고급 Google 서비스 → Drive API v3 켜기
5. `Config.gs`에서 설정 변경:
   - `NOTIFICATION_EMAIL`: 알림 받을 이메일
   - `ALERT_DAYS_BEFORE`: 만료 며칠 전 알림
   - `AUTO_REVOKE_EXPIRED`: 자동 해제 여부
   - `TARGET_FOLDER_IDS`: 관리할 폴더 ID 목록
6. `setupTrigger()` 함수 실행하여 자동 체크 트리거 설정

## 사용법

### 기본 사용
- **수동 체크**: `checkExpiringShares()` 실행
- **만료일 포함 공유**: `shareWithExpiry(fileId, email, role, expiryDays)`
- **폴더 스캔**: `scanAndRegisterShares()` 실행

### 스프레드시트 메뉴
트래커 시트를 열면 상단에 "🔗 만료 관리" 메뉴가 나타납니다:
- 지금 체크 — 만료 예정/만료됨 즉시 확인
- 전체 스캔 — 대상 폴더의 공유 파일 일괄 등록
- 트리거 설정 — 자동 체크 주기 설정

## 이커머스 활용 예시

### 1. 시즌 프로모션 자료 공유 관리
블랙프라이데이, 더블일레븐 등 시즌 프로모션 시 디자인 에셋, 상세페이지 소스를
외부 디자이너/마케터와 공유할 때 만료일을 설정하여 프로모션 종료 후 자동 해제.

```javascript
// 블프 프로모션 에셋 30일 공유
shareWithExpiry('파일ID', 'designer@agency.com', 'reader', 30);
```

### 2. 입점 업체 계약서/가이드 공유
마켓플레이스 입점 업체에 판매 가이드, 촬영 가이드라인 등을 계약 기간 동안만 공유.
계약 만료 시 자동으로 접근 권한 해제.

### 3. 시즌 카탈로그 관리
시즌별 상품 카탈로그를 바이어/유통사에 한시적으로 공유하고,
시즌 종료 후 자동 해제하여 구 시즌 자료 유출 방지.

### 4. 외부 물류사 재고 데이터 공유
3PL 물류 파트너에게 재고 현황 시트를 계약 기간 동안만 공유.
계약 갱신 시 새 만료일로 재등록.

## 라이선스

MIT License
