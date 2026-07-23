import React from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, ExternalLink, ShieldAlert } from 'lucide-react';
import { Issue } from '../types';
import styles from './TicketTable.module.css';

interface TicketTableProps {
  issues: Issue[];
  redmineUrl: string;
  sortKey: string;
  sortOrder: 'asc' | 'desc';
  onSort: (key: string) => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export default function TicketTable({
  issues,
  redmineUrl,
  sortKey,
  sortOrder,
  onSort,
  currentPage,
  totalPages,
  onPageChange
}: TicketTableProps) {
  // 1ページあたりの表示件数
  const itemsPerPage = 15;
  const totalItems = issues.length;
  
  // 現在ページのデータ切り出し
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = Math.min(startIndex + itemsPerPage, totalItems);
  const paginatedIssues = issues.slice(startIndex, endIndex);

  // 日付のみフォーマット
  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    return date.toLocaleDateString('ja-JP', { year: 'numeric', month: '2-digit', day: '2-digit' });
  };

  // 日時フォーマット
  const formatDateTime = (dateTimeStr: string) => {
    const date = new Date(dateTimeStr);
    return date.toLocaleDateString('ja-JP', { 
      year: 'numeric', 
      month: '2-digit', 
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // 期限状態のアラート表示判定
  const getDueDateClass = (dueDateStr: string | null, status: string) => {
    if (!dueDateStr) return '';
    
    // すでに完了しているチケットは警告しない
    const isCompleted = ['完了', '解決', 'クローズ', '非表示', '終了', 'Closed', 'Resolved'].includes(status);
    if (isCompleted) return '';

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(dueDateStr);
    dueDate.setHours(0, 0, 0, 0);

    if (dueDate < today) {
      return styles.textOverdue;
    }

    const threeDaysLater = new Date();
    threeDaysLater.setDate(today.getDate() + 3);
    threeDaysLater.setHours(0, 0, 0, 0);

    if (dueDate <= threeDaysLater) {
      return styles.textDueSoon;
    }

    return '';
  };

  // 優先度バッジのスタイル選択
  const getPriorityClass = (priority: string) => {
    const p = priority.toLowerCase();
    if (p.includes('低')) return styles.badgePriorityLow;
    if (p.includes('高')) return styles.badgePriorityHigh;
    if (p.includes('急') || p.includes('最高') || p.includes('緊急') || p.includes('即') || p.includes('すぐ')) {
      return styles.badgePriorityUrgent;
    }
    return styles.badgePriorityNormal;
  };

  // ソート方向に応じたアイコンの表示
  const renderSortIcon = (key: string) => {
    if (sortKey !== key) return <ArrowUpDown size={13} style={{ opacity: 0.4 }} />;
    return sortOrder === 'asc' 
      ? <ArrowUp size={13} style={{ color: 'var(--color-primary)' }} /> 
      : <ArrowDown size={13} style={{ color: 'var(--color-primary)' }} />;
  };

  const cleanRedmineUrl = redmineUrl.endsWith('/') ? redmineUrl : `${redmineUrl}/`;

  return (
    <div className={`${styles.container} fade-in`} style={{ animationDelay: '0.25s' }}>
      <div className={styles.header}>
        <h3 className={styles.title}>
          <ShieldAlert size={18} style={{ color: 'var(--color-primary)' }} />
          チケット一覧 ({totalItems} 件)
        </h3>
      </div>

      <div className={styles.tableWrapper}>
        {paginatedIssues.length === 0 ? (
          <div className={styles.emptyState}>
            条件に一致するチケットが見つかりませんでした。
          </div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th onClick={() => onSort('id')} style={{ width: '80px' }}>
                  <div className={styles.thContent}>ID {renderSortIcon('id')}</div>
                </th>
                <th>
                  <div className={styles.thContent}>件名</div>
                </th>
                <th onClick={() => onSort('project')}>
                  <div className={styles.thContent}>プロジェクト {renderSortIcon('project')}</div>
                </th>
                <th onClick={() => onSort('tracker')}>
                  <div className={styles.thContent}>トラッカー {renderSortIcon('tracker')}</div>
                </th>
                <th onClick={() => onSort('status')}>
                  <div className={styles.thContent}>状態 {renderSortIcon('status')}</div>
                </th>
                <th onClick={() => onSort('priority')}>
                  <div className={styles.thContent}>優先度 {renderSortIcon('priority')}</div>
                </th>
                <th onClick={() => onSort('assigned_to')}>
                  <div className={styles.thContent}>担当者 {renderSortIcon('assigned_to')}</div>
                </th>
                <th onClick={() => onSort('due_date')}>
                  <div className={styles.thContent}>期限日 {renderSortIcon('due_date')}</div>
                </th>
                <th onClick={() => onSort('updated_on')}>
                  <div className={styles.thContent}>更新日 {renderSortIcon('updated_on')}</div>
                </th>
                <th style={{ width: '60px', textAlign: 'center' }}>リンク</th>
              </tr>
            </thead>
            <tbody>
              {paginatedIssues.map(issue => (
                <tr key={issue.id}>
                  <td>#{issue.id}</td>
                  <td className={styles.subjectCell}>{issue.subject}</td>
                  <td>{issue.project}</td>
                  <td>{issue.tracker}</td>
                  <td>
                    <span className={`${styles.badge} ${styles.badgeStatus}`}>{issue.status}</span>
                  </td>
                  <td>
                    <span className={`${styles.badge} ${getPriorityClass(issue.priority)}`}>
                      {issue.priority}
                    </span>
                  </td>
                  <td>{issue.assigned_to}</td>
                  <td className={getDueDateClass(issue.due_date, issue.status)}>
                    {formatDate(issue.due_date)}
                  </td>
                  <td>{formatDateTime(issue.updated_on)}</td>
                  <td style={{ textAlign: 'center' }}>
                    <a
                      href={`${cleanRedmineUrl}issues/${issue.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Redmineで開く"
                      style={{ color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center' }}
                      onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--color-primary)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; }}
                    >
                      <ExternalLink size={14} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* ページネーションコントロール */}
      {totalPages > 1 && (
        <div className={styles.pagination}>
          <div className={styles.info}>
            {totalItems} 件中 {startIndex + 1} 〜 {endIndex} 件を表示
          </div>
          <div className={styles.btnGroup}>
            <button
              className={styles.btn}
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
            >
              前へ
            </button>
            <button
              className={styles.btn}
              disabled
              style={{ backgroundColor: 'rgba(255,255,255,0.02)', border: 'none', cursor: 'default' }}
            >
              {currentPage} / {totalPages}
            </button>
            <button
              className={styles.btn}
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              次へ
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
