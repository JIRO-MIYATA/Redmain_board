import React, { useState, useMemo } from 'react';
import { CalendarRange, X, ExternalLink, Clock, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { TimeEntry } from '../types';
import styles from './TimeSummaryTable.module.css';

interface TimeSummaryTableProps {
  timeEntries: TimeEntry[];
  pastFiftySixDays: string[];
  redmineUrl: string;
  allAssignees: string[];
}

// ユーザー指定の固定表示メンバーの苗字
const PREDEFINED_USER_ORDER = [
  '宮田',
  '水川',
  '織田',
  '竹元',
  '高木',
  '大谷',
  '森下',
  '小柴',
  '孫',
  '濱地',
  '筧',
  '爾見',
  '稲垣'
];

export default function TimeSummaryTable({ timeEntries, pastFiftySixDays, redmineUrl, allAssignees }: TimeSummaryTableProps) {
  // 週のオフセット状態 (0: 今週, 1: 1週前, 2: 2週前, ... 最大7: 7週前まで)
  const [weekOffset, setWeekOffset] = useState(0);

  // 詳細ポップアップ用の選択セル状態
  const [selectedCell, setSelectedCell] = useState<{
    user: string;
    date: string;
    entries: TimeEntry[];
  } | null>(null);

  // 1. 選択された週（日曜日～土曜日）の7日間の日付を自律生成 (日曜始まりを再確定)
  const currentWeekDays = useMemo(() => {
    const days = [];
    const baseDate = new Date();
    const dayOfWeek = baseDate.getDay(); // 0: 日, 1: 月, ..., 6: 土
    
    // 今週の日曜日を特定
    const thisSunday = new Date(baseDate);
    thisSunday.setDate(baseDate.getDate() - dayOfWeek);
    
    // オフセット（週戻る）分だけ日曜日を過去へシフト
    const targetSunday = new Date(thisSunday);
    targetSunday.setDate(thisSunday.getDate() - 7 * weekOffset);
    
    // 日曜日(0)から土曜日(6)までの7日間を生成 (確実に昇順)
    for (let i = 0; i < 7; i++) {
      const d = new Date(targetSunday);
      d.setDate(targetSunday.getDate() + i);
      days.push(d.toISOString().split('T')[0]); // YYYY-MM-DD
    }
    return days;
  }, [weekOffset]);

  // 2. 指定されたメンバーの苗字を、すべての担当者名(フルネーム)にマッピングして取得
  const displayUsers = useMemo(() => {
    // timeEntriesに含まれるユニークなフルネームと、全チケットの担当者（allAssignees）を合算
    const allFullNames = [...new Set([
      ...timeEntries.map(te => te.user),
      ...allAssignees
    ])];

    return PREDEFINED_USER_ORDER.map(targetSurname => {
      // 指定された苗字が含まれるフルネームを探す
      const matchedFullName = allFullNames.find(fullName => {
        const cleanFull = fullName.replace(/\s+/g, '');
        const cleanTarget = targetSurname.replace(/\s+/g, '');
        return cleanFull.includes(cleanTarget);
      });
      // 見つかったらフルネーム、見つからなければ苗字をそのまま表示
      return matchedFullName || targetSurname;
    });
  }, [timeEntries, allAssignees]);

  // 特定の担当者・日付の合計工数と該当ログエントリーを取得する関数
  // Redmine側の姓名スペースやフルネーム表記（例：宮田 太郎）にも部分一致でマッチするようにします
  const getCellData = (userName: string, date: string) => {
    const entries = timeEntries.filter(te => {
      if (te.date !== date) return false;
      const entryUser = te.user.replace(/\s+/g, ''); // 登録名のスペース削除
      const targetUser = userName.replace(/\s+/g, ''); // 指定名のスペース削除
      return entryUser.includes(targetUser) || targetUser.includes(entryUser);
    });

    const totalHours = entries.reduce((sum, te) => sum + te.hours, 0);
    return {
      hours: parseFloat(totalHours.toFixed(2)),
      entries
    };
  };

  // 日付表示ラベル（例: 7/14(火)）の整形
  const formatDateLabel = (dateStr: string) => {
    const d = new Date(dateStr);
    const weekday = ['日', '月', '火', '水', '木', '金', '土'][d.getDay()];
    return `${d.getMonth() + 1}/${d.getDate()}(${weekday})`;
  };

  // 期間表示ラベル用（例: 2026/07/08）
  const formatDateFull = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' });
  };

  // セルクリック時の詳細モーダル起動ハンドラ
  const handleCellClick = (user: string, date: string, entries: TimeEntry[]) => {
    if (entries.length === 0) return;
    setSelectedCell({ user, date, entries });
  };

  // 表示期間の算出
  const periodLabel = useMemo(() => {
    if (currentWeekDays.length === 0) return '';
    return `${formatDateFull(currentWeekDays[0])} ～ ${formatDateFull(currentWeekDays[6])}`;
  }, [currentWeekDays]);

  const cleanRedmineUrl = redmineUrl.endsWith('/') ? redmineUrl : `${redmineUrl}/`;

  return (
    <div className={`${styles.container} fade-in`} style={{ animationDelay: '0.35s' }}>
      {/* ヘッダーおよび週切り替えボタン */}
      <div className={styles.header}>
        <div className={styles.title} style={{ border: 'none', paddingLeft: 0, margin: 0 }}>
          {/* 親のアコーディオンヘッダーと重複するため非表示 */}
        </div>
        
        {currentWeekDays.length > 0 && (
          <div className={styles.btnGroup}>
            <span className={styles.currentPeriod}>{periodLabel}</span>
            
            <button
              className={styles.btn}
              onClick={() => { setWeekOffset(prev => prev + 1); setSelectedCell(null); }}
              disabled={weekOffset >= 7}
              title="1週間前に戻る"
            >
              <ChevronLeft size={16} />
              前の週
            </button>

            {weekOffset > 0 && (
              <button
                className={styles.btn}
                onClick={() => { setWeekOffset(0); setSelectedCell(null); }}
                title="今週に戻る"
              >
                <RotateCcw size={14} />
                今週
              </button>
            )}

            <button
              className={styles.btn}
              onClick={() => { setWeekOffset(prev => prev - 1); setSelectedCell(null); }}
              disabled={weekOffset <= 0}
              title="1週間後に進む"
            >
              次の週
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>

      {/* 工数実績テーブル */}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>担当者</th>
              {currentWeekDays.map(date => (
                <th key={date}>{formatDateLabel(date)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayUsers.map(user => (
              <tr key={user}>
                <td>{user}</td>
                {currentWeekDays.map(date => {
                  const { hours, entries } = getCellData(user, date);
                  return (
                    <td key={date}>
                      {hours > 0 ? (
                        <div 
                          className={styles.timeCell} 
                          onClick={() => handleCellClick(user, date, entries)}
                          title={`${user} の ${formatDateLabel(date)} 作業詳細を表示`}
                        >
                          {hours} h
                        </div>
                      ) : (
                        <span className={styles.emptyCell}>-</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 詳細モーダルポップアップ */}
      {selectedCell && (
        <div className={styles.modalOverlay} onClick={() => setSelectedCell(null)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h5 className={styles.modalTitle}>
                <Clock size={16} style={{ color: 'var(--color-success)' }} />
                {selectedCell.user} の {formatDateLabel(selectedCell.date)} 作業詳細
              </h5>
              <button className={styles.modalCloseBtn} onClick={() => setSelectedCell(null)}>
                <X size={18} />
              </button>
            </div>
            
            <div className={styles.modalBody}>
              <table className={styles.detailTable}>
                <thead>
                  <tr>
                    <th style={{ width: '90px' }}>チケットID</th>
                    <th>対象チケット (件名)</th>
                    <th style={{ width: '100px' }}>活動内容</th>
                    <th style={{ width: '80px', textAlign: 'right' }}>工数時間</th>
                    <th>作業コメント</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedCell.entries.map(entry => (
                    <tr key={entry.id}>
                      <td>
                        {entry.issue_id ? (
                          <a 
                            href={`${cleanRedmineUrl}issues/${entry.issue_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.subjectLink}
                          >
                            #{entry.issue_id}
                          </a>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>なし</span>
                        )}
                      </td>
                      <td>
                        {entry.issue_id ? (
                          <a 
                            href={`${cleanRedmineUrl}issues/${entry.issue_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.subjectLink}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            {entry.issue_subject}
                            <ExternalLink size={11} />
                          </a>
                        ) : (
                          entry.issue_subject
                        )}
                      </td>
                      <td>
                        <span className={styles.badgeActivity}>{entry.activity}</span>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-success)' }}>
                        {entry.hours} h
                      </td>
                      <td className={styles.commentText}>
                        {entry.comments || <span style={{ color: 'var(--text-muted)' }}>コメントなし</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
