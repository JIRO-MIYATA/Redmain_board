import React from 'react';
import { CheckSquare, AlertTriangle, Clock, ListTodo } from 'lucide-react';
import styles from './KpiCards.module.css';

interface KpiCardsProps {
  openCount: number;
  overdueCount: number;
  dueSoonCount: number;
  totalCount: number;
  onOpenClick?: () => void;
  onOverdueClick?: () => void;
  onDueSoonClick?: () => void;
  onTotalClick?: () => void;
}

export default function KpiCards({
  openCount,
  overdueCount,
  dueSoonCount,
  totalCount,
  onOpenClick,
  onOverdueClick,
  onDueSoonClick,
  onTotalClick,
}: KpiCardsProps) {
  return (
    <div className={styles.container}>
      {/* 未完了チケット数 */}
      <div className={`${styles.card} ${styles.cardOpen} fade-in`}>
        <div className={`${styles.iconWrapper} ${styles.iconOpen}`}>
          <ListTodo size={22} />
        </div>
        <div className={styles.content}>
          <span className={styles.label}>未完了チケット数</span>
          <button
            className={`${styles.value} ${styles.valueClickable}`}
            onClick={onOpenClick}
            title="クリックして一覧を表示"
            aria-label="未完了チケット一覧を表示"
          >
            {openCount}
          </button>
        </div>
      </div>

      {/* 期限超過チケット数 */}
      <div className={`${styles.card} ${styles.cardOverdue} fade-in`} style={{ animationDelay: '0.05s' }}>
        <div className={`${styles.iconWrapper} ${styles.iconOverdue}`}>
          <AlertTriangle size={22} />
        </div>
        <div className={styles.content}>
          <span className={styles.label}>期限超過チケット数</span>
          <button
            className={`${styles.value} ${styles.valueOverdue} ${styles.valueClickable}`}
            onClick={onOverdueClick}
            title="クリックして一覧を表示"
            aria-label="期限超過チケット一覧を表示"
          >
            {overdueCount}
          </button>
        </div>
      </div>

      {/* 3日以内の期限チケット数 */}
      <div className={`${styles.card} ${styles.cardDueSoon} fade-in`} style={{ animationDelay: '0.1s' }}>
        <div className={`${styles.iconWrapper} ${styles.iconDueSoon}`}>
          <Clock size={22} />
        </div>
        <div className={styles.content}>
          <span className={styles.label}>3日以内期限チケット</span>
          <button
            className={`${styles.value} ${styles.valueDueSoon} ${styles.valueClickable}`}
            onClick={onDueSoonClick}
            title="クリックして一覧を表示"
            aria-label="3日以内期限チケット一覧を表示"
          >
            {dueSoonCount}
          </button>
        </div>
      </div>

      {/* 全チケット数 */}
      <div className={`${styles.card} ${styles.cardTotal} fade-in`} style={{ animationDelay: '0.15s' }}>
        <div className={`${styles.iconWrapper} ${styles.iconTotal}`}>
          <CheckSquare size={22} />
        </div>
        <div className={styles.content}>
          <span className={styles.label}>チケット総件数</span>
          <button
            className={`${styles.value} ${styles.valueClickable}`}
            onClick={onTotalClick}
            title="クリックして一覧を表示"
            aria-label="チケット総件数一覧を表示"
          >
            {totalCount}
          </button>
        </div>
      </div>
    </div>
  );
}
