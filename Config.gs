/**
 * drive-expiry-manager 설정
 * 이 파일만 수정하면 됩니다.
 */
const CONFIG = {
  // 알림 받을 이메일 주소
  NOTIFICATION_EMAIL: Session.getActiveUser().getEmail(),

  // 만료 D-day 기준 (일 단위) — 이 일수 이하 남으면 알림
  ALERT_DAYS_BEFORE: 3,

  // 만료된 공유 링크 자동 해제 여부
  AUTO_REVOKE_EXPIRED: true,

  // 관리 대상 폴더 ID (빈 배열이면 내 드라이브 전체)
  TARGET_FOLDER_IDS: [],

  // 만료일 관리 스프레드시트 ID (빈 문자열이면 자동 생성)
  TRACKER_SHEET_ID: '',

  // 트래커 시트 이름
  TRACKER_SHEET_NAME: '공유링크 만료 관리',

  // 슬랙 웹훅 URL (빈 문자열이면 비활성)
  SLACK_WEBHOOK_URL: '',

  // 트리거 실행 주기 (시간 단위)
  CHECK_INTERVAL_HOURS: 6,
};
