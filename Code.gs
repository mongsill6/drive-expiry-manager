/**
 * Drive Expiry Manager
 * Google Drive 공유 링크 만료일을 관리하고, 만료 예정 알림 및 자동 해제를 수행합니다.
 *
 * @author mongsill6
 * @license MIT
 */

// ─── 진입점 ───────────────────────────────────────────

/**
 * 메인 실행 함수 — 트리거 또는 수동 실행
 */
function checkExpiringShares() {
  try {
    const tracker = getOrCreateTracker_();
    const sheet = tracker.getSheetByName(CONFIG.TRACKER_SHEET_NAME);
    const entries = getTrackedEntries_(sheet);
    const now = new Date();

    const expiringSoon = [];
    const expired = [];

    entries.forEach(function(entry) {
      if (!entry.expirationDate) return;
      const daysLeft = diffDays_(entry.expirationDate, now);

      if (daysLeft < 0) {
        expired.push(entry);
      } else if (daysLeft <= CONFIG.ALERT_DAYS_BEFORE) {
        entry.daysLeft = daysLeft;
        expiringSoon.push(entry);
      }
    });

    // 만료된 링크 자동 해제
    if (CONFIG.AUTO_REVOKE_EXPIRED && expired.length > 0) {
      revokeExpiredShares_(expired, sheet);
    }

    // 만료 예정 알림
    if (expiringSoon.length > 0) {
      sendExpiryAlert_(expiringSoon);
    }

    Logger.log('체크 완료: 만료예정 %s건, 만료됨 %s건', expiringSoon.length, expired.length);
  } catch (e) {
    Logger.log('오류 발생: ' + e.message);
    sendErrorAlert_(e);
  }
}

/**
 * 공유 링크에 만료일을 설정하고 트래커에 등록
 * @param {string} fileId - 파일 ID
 * @param {string} email - 공유 대상 이메일
 * @param {string} role - 역할 (reader, writer, commenter)
 * @param {number} expiryDays - 만료까지 남은 일수
 */
function shareWithExpiry(fileId, email, role, expiryDays) {
  try {
    const file = DriveApp.getFileById(fileId);
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + expiryDays);

    // Drive API Advanced Service로 만료일 포함 공유
    const permission = {
      type: 'user',
      role: role || 'reader',
      emailAddress: email
    };

    Drive.Permissions.create(permission, fileId, {
      sendNotificationEmail: true,
      supportsAllDrives: true
    });

    // 트래커에 기록
    addToTracker_(fileId, file.getName(), email, role, expirationDate);

    Logger.log('공유 완료: %s → %s (만료: %s)', file.getName(), email, expirationDate.toLocaleDateString());
    return { success: true, expirationDate: expirationDate };
  } catch (e) {
    Logger.log('공유 실패: ' + e.message);
    return { success: false, error: e.message };
  }
}

/**
 * 폴더 내 모든 공유 파일을 스캔하여 트래커에 등록
 */
function scanAndRegisterShares() {
  try {
    const folderIds = CONFIG.TARGET_FOLDER_IDS.length > 0
      ? CONFIG.TARGET_FOLDER_IDS
      : [DriveApp.getRootFolder().getId()];

    let totalRegistered = 0;

    folderIds.forEach(function(folderId) {
      totalRegistered += scanFolder_(folderId);
    });

    Logger.log('스캔 완료: %s개 공유 파일 등록', totalRegistered);
  } catch (e) {
    Logger.log('스캔 오류: ' + e.message);
    sendErrorAlert_(e);
  }
}

// ─── 트래커 관리 ──────────────────────────────────────

function getOrCreateTracker_() {
  if (CONFIG.TRACKER_SHEET_ID) {
    try {
      return SpreadsheetApp.openById(CONFIG.TRACKER_SHEET_ID);
    } catch (e) {
      Logger.log('지정된 시트를 열 수 없습니다. 새로 생성합니다.');
    }
  }

  const ss = SpreadsheetApp.create('Drive 공유링크 만료 관리');
  const sheet = ss.getActiveSheet();
  sheet.setName(CONFIG.TRACKER_SHEET_NAME);
  sheet.appendRow(['파일ID', '파일명', '공유대상', '역할', '만료일', '상태', '등록일']);
  sheet.getRange('1:1').setFontWeight('bold');
  sheet.setFrozenRows(1);

  // Config에 ID 기록 (로그로 안내)
  Logger.log('새 트래커 시트 생성됨. ID: ' + ss.getId());
  Logger.log('Config.gs의 TRACKER_SHEET_ID에 위 ID를 설정하세요.');

  return ss;
}

function getTrackedEntries_(sheet) {
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];

  return data.slice(1).map(function(row, index) {
    return {
      rowIndex: index + 2,
      fileId: row[0],
      fileName: row[1],
      sharedWith: row[2],
      role: row[3],
      expirationDate: row[4] ? new Date(row[4]) : null,
      status: row[5],
      registeredDate: row[6]
    };
  }).filter(function(entry) {
    return entry.status !== '해제됨' && entry.status !== '만료해제';
  });
}

function addToTracker_(fileId, fileName, email, role, expirationDate) {
  const tracker = getOrCreateTracker_();
  const sheet = tracker.getSheetByName(CONFIG.TRACKER_SHEET_NAME);
  sheet.appendRow([
    fileId, fileName, email, role,
    expirationDate, '활성', new Date()
  ]);
}

// ─── 만료 처리 ────────────────────────────────────────

function revokeExpiredShares_(expiredEntries, sheet) {
  expiredEntries.forEach(function(entry) {
    try {
      const file = DriveApp.getFileById(entry.fileId);
      const editors = file.getEditors();
      const viewers = file.getViewers();

      // 해당 사용자의 접근 권한 제거
      editors.forEach(function(user) {
        if (user.getEmail() === entry.sharedWith) {
          file.removeEditor(user);
        }
      });
      viewers.forEach(function(user) {
        if (user.getEmail() === entry.sharedWith) {
          file.removeViewer(user);
        }
      });

      // 트래커 상태 업데이트
      sheet.getRange(entry.rowIndex, 6).setValue('만료해제');
      Logger.log('만료 해제: %s → %s', entry.fileName, entry.sharedWith);
    } catch (e) {
      Logger.log('해제 실패 (%s): %s', entry.fileName, e.message);
    }
  });
}

// ─── 알림 ─────────────────────────────────────────────

function sendExpiryAlert_(entries) {
  const lines = entries.map(function(e) {
    return '• ' + e.fileName + ' → ' + e.sharedWith + ' (D-' + e.daysLeft + ')';
  });

  const subject = '[Drive] 공유 링크 만료 예정 ' + entries.length + '건';
  const body = '다음 공유 링크가 곧 만료됩니다:\n\n' + lines.join('\n') +
    '\n\n자동 해제 설정: ' + (CONFIG.AUTO_REVOKE_EXPIRED ? 'ON' : 'OFF');

  MailApp.sendEmail(CONFIG.NOTIFICATION_EMAIL, subject, body);

  if (CONFIG.SLACK_WEBHOOK_URL) {
    sendSlack_(subject + '\n' + lines.join('\n'));
  }
}

function sendErrorAlert_(error) {
  try {
    MailApp.sendEmail(
      CONFIG.NOTIFICATION_EMAIL,
      '[Drive Expiry Manager] 오류 발생',
      '오류: ' + error.message + '\n스택: ' + error.stack
    );
  } catch (e) {
    Logger.log('알림 발송도 실패: ' + e.message);
  }
}

function sendSlack_(text) {
  if (!CONFIG.SLACK_WEBHOOK_URL) return;
  try {
    UrlFetchApp.fetch(CONFIG.SLACK_WEBHOOK_URL, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ text: text })
    });
  } catch (e) {
    Logger.log('슬랙 전송 실패: ' + e.message);
  }
}

// ─── 폴더 스캔 ────────────────────────────────────────

function scanFolder_(folderId) {
  let count = 0;
  try {
    const folder = DriveApp.getFolderById(folderId);
    const files = folder.getFiles();

    while (files.hasNext()) {
      const file = files.next();
      const editors = file.getEditors();
      const viewers = file.getViewers();
      const allUsers = editors.concat(viewers);

      allUsers.forEach(function(user) {
        const email = user.getEmail();
        if (email && email !== Session.getActiveUser().getEmail()) {
          addToTracker_(file.getId(), file.getName(), email,
            editors.indexOf(user) >= 0 ? 'writer' : 'reader', null);
          count++;
        }
      });
    }

    // 하위 폴더 재귀 스캔
    const subFolders = folder.getFolders();
    while (subFolders.hasNext()) {
      count += scanFolder_(subFolders.next().getId());
    }
  } catch (e) {
    Logger.log('폴더 스캔 오류 (%s): %s', folderId, e.message);
  }
  return count;
}

// ─── 유틸리티 ─────────────────────────────────────────

function diffDays_(date1, date2) {
  const ms = date1.getTime() - date2.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

// ─── 트리거 설정 ──────────────────────────────────────

function setupTrigger() {
  // 기존 트리거 제거
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === 'checkExpiringShares') {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger('checkExpiringShares')
    .timeBased()
    .everyHours(CONFIG.CHECK_INTERVAL_HOURS)
    .create();

  Logger.log('트리거 설정 완료: %s시간마다 실행', CONFIG.CHECK_INTERVAL_HOURS);
}

// ─── 메뉴 ─────────────────────────────────────────────

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🔗 만료 관리')
    .addItem('지금 체크', 'checkExpiringShares')
    .addItem('전체 스캔', 'scanAndRegisterShares')
    .addItem('트리거 설정', 'setupTrigger')
    .addToUi();
}
