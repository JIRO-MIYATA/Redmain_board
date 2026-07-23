import React from 'react';
import { X } from 'lucide-react';
import { DashboardMeta } from '../types';
import styles from './FilterBar.module.css';

interface FilterBarProps {
  meta: DashboardMeta;
  selectedProject: string;
  selectedStatus: string;
  selectedPriority: string;
  selectedAssignee: string;
  showOnlyOverdue: boolean;
  showOnlyParent: boolean;
  onProjectChange: (val: string) => void;
  onStatusChange: (val: string) => void;
  onPriorityChange: (val: string) => void;
  onAssigneeChange: (val: string) => void;
  onOnlyOverdueChange: (val: boolean) => void;
  onOnlyParentChange: (val: boolean) => void;
  onReset: () => void;
}

export default function FilterBar({
  meta,
  selectedProject,
  selectedStatus,
  selectedPriority,
  selectedAssignee,
  showOnlyOverdue,
  showOnlyParent,
  onProjectChange,
  onStatusChange,
  onPriorityChange,
  onAssigneeChange,
  onOnlyOverdueChange,
  onOnlyParentChange,
  onReset
}: FilterBarProps) {
  return (
    <div className={`${styles.container} fade-in`} style={{ animationDelay: '0.2s' }}>
      {/* プロジェクトフィルター */}
      <div className={styles.filterGroup}>
        <label className={styles.label}>プロジェクト</label>
        <select
          className={styles.select}
          value={selectedProject}
          onChange={(e) => onProjectChange(e.target.value)}
        >
          <option value="All">すべて</option>
          {meta.projects.map(p => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      {/* ステータスフィルター */}
      <div className={styles.filterGroup}>
        <label className={styles.label}>ステータス</label>
        <select
          className={styles.select}
          value={selectedStatus}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          <option value="All">すべて</option>
          <option value="Uncompleted">完了以外（未完了）</option>
          {meta.statuses.map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* 優先度フィルター */}
      <div className={styles.filterGroup}>
        <label className={styles.label}>優先度</label>
        <select
          className={styles.select}
          value={selectedPriority}
          onChange={(e) => onPriorityChange(e.target.value)}
        >
          <option value="All">すべて</option>
          {meta.priorities.map(p => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      {/* 担当者フィルター */}
      <div className={styles.filterGroup}>
        <label className={styles.label}>担当者</label>
        <select
          className={styles.select}
          value={selectedAssignee}
          onChange={(e) => onAssigneeChange(e.target.value)}
        >
          <option value="All">すべて</option>
          {meta.assignees.map(a => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      </div>

      {/* 期限超過チェックボックス */}
      <div className={styles.checkboxGroup} onClick={() => onOnlyOverdueChange(!showOnlyOverdue)}>
        <input
          type="checkbox"
          className={styles.checkbox}
          checked={showOnlyOverdue}
          onChange={(e) => onOnlyOverdueChange(e.target.checked)}
          onClick={(e) => e.stopPropagation()} // チェックボックス自体のクリック時の重複発火防止
        />
        <span className={styles.checkboxLabel}>期限超過のみ</span>
      </div>

      {/* 親チケットのみチェックボックス */}
      <div className={styles.checkboxGroup} onClick={() => onOnlyParentChange(!showOnlyParent)}>
        <input
          type="checkbox"
          className={styles.checkbox}
          checked={showOnlyParent}
          onChange={(e) => onOnlyParentChange(e.target.checked)}
          onClick={(e) => e.stopPropagation()} // チェックボックス自体のクリック時の重複発火防止
        />
        <span className={styles.checkboxLabel}>親チケットのみ</span>
      </div>

      {/* フィルターリセット */}
      <button className={styles.resetButton} onClick={onReset}>
        <X size={14} />
        フィルタークリア
      </button>
    </div>
  );
}
