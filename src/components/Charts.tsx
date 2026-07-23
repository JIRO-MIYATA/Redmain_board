import React, { useMemo, useCallback } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend
} from 'recharts';
import { Issue } from '../types';
import styles from './Charts.module.css';

interface ChartsProps {
  issues: Issue[];
  type: 'assignee' | 'project';
}

// ツールチップのカスタムスタイル (ダークモードに調和するクールグロー)
const tooltipStyle = {
  contentStyle: {
    backgroundColor: '#1e293b',
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: '6px',
    color: '#f8fafc',
    fontSize: '12px'
  },
  itemStyle: {
    color: '#f8fafc'
  }
};

// ユーザー指定の固定表示メンバーの苗字 (工数マトリクスと統一)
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

// チケットのステータス名を「受付」「見積」「作業中」「完了」「その他」に仕分けるヘルパー
const getStatusCategory = (statusName: string): '受付' | '見積' | '作業中' | '完了' | 'その他' => {
  const name = statusName.toLowerCase();
  if (name.includes('受付') || name.includes('新規') || name.includes('未着手')) return '受付';
  if (name.includes('見積')) return '見積';
  if (name.includes('作業中') || name.includes('進行') || name.includes('着手') || name.includes('開発') || name.includes('検証') || name.includes('担当')) return '作業中';
  if (name.includes('完了') || name.includes('解決') || name.includes('終了') || name.includes('閉じる') || name.includes('クローズ')) return '完了';
  return 'その他';
};

export default function Charts({ issues, type }: ChartsProps) {
  const hasIssues = issues.length > 0;

  // 指定されたメンバーの苗字を、issues内のアサイン名（フルネーム）にマッピング
  const displayUsers = useMemo(() => {
    const allIssuesUsers = [...new Set(issues.map(i => i.assigned_to))];

    return PREDEFINED_USER_ORDER.map(targetSurname => {
      const matchedFullName = allIssuesUsers.find(fullName => {
        const cleanFull = fullName.replace(/\s+/g, '');
        const cleanTarget = targetSurname.replace(/\s+/g, '');
        return cleanFull.includes(cleanTarget);
      });
      return matchedFullName || targetSurname;
    });
  }, [issues]);

  // 担当者ごとのHSLカラーを固定順のインデックスで割り当て (グラフ間で色が完全に一貫します)
  const getAssigneeColor = useCallback((assigneeName: string) => {
    const idx = displayUsers.indexOf(assigneeName);
    if (idx === -1) return '#64748b';
    const hue = (idx * 360) / Math.max(1, displayUsers.length);
    return `hsl(${hue}, 65%, 55%)`;
  }, [displayUsers]);

  // 1. 担当者別集計: ステータス別の横積み上げデータ (工数表と同じ固定順)
  const assigneeStackData = useMemo(() => {
    const dataMap: { [key: string]: { name: string; 受付: number; 見積: number; 作業中: number; 完了: number; その他: number } } = {};

    // あらかじめ固定メンバー全員を0件で初期化 (稼働無しでも並び順を維持するため)
    displayUsers.forEach(user => {
      dataMap[user] = { name: user, 受付: 0, 見積: 0, 作業中: 0, 完了: 0, その他: 0 };
    });

    issues.forEach(i => {
      const assignee = i.assigned_to;
      
      // displayUsersのフルネームと部分一致するキーを探す
      const matchedUser = displayUsers.find(du => {
        const cleanDu = du.replace(/\s+/g, '');
        const cleanAssignee = assignee.replace(/\s+/g, '');
        return cleanDu.includes(cleanAssignee) || cleanAssignee.includes(cleanDu);
      });

      const key = matchedUser || assignee;
      if (!dataMap[key]) {
        dataMap[key] = { name: key, 受付: 0, 見積: 0, 作業中: 0, 完了: 0, その他: 0 };
      }
      const category = getStatusCategory(i.status);
      dataMap[key][category]++;
    });

    // 定義された13名の固定順通りに配列を返却
    return displayUsers.map(user => dataMap[user]);
  }, [issues, displayUsers]);

  // 2. プロジェクト別集計: 担当者別の積み上げデータ (プロジェクト名昇順ソート: 01. 02. 等の順)
  const projectAssigneeData = useMemo(() => {
    const dataMap: { [project: string]: { [key: string]: any } } = {};

    issues.forEach(i => {
      const proj = i.project;
      const assignee = i.assigned_to;
      if (!dataMap[proj]) {
        dataMap[proj] = { name: proj, total: 0 };
        // 担当者ごとの初期値を0に設定 (固定順のdisplayUsersを使用)
        displayUsers.forEach(a => {
          dataMap[proj][a] = 0;
        });
      }

      // フルネームマッピングと名寄せ
      const matchedUser = displayUsers.find(du => {
        const cleanDu = du.replace(/\s+/g, '');
        const cleanAssignee = assignee.replace(/\s+/g, '');
        return cleanDu.includes(cleanAssignee) || cleanAssignee.includes(cleanDu);
      });

      const key = matchedUser || assignee;
      dataMap[proj][key] = (dataMap[proj][key] || 0) + 1;
      dataMap[proj].total++;
    });

    // プロジェクト名の昇順ソート (01.システム... の並び順にするため)
    const sorted = Object.values(dataMap).sort((a, b) => a.name.localeCompare(b.name, 'ja'));

    // プロジェクト数が8つを超える場合は、上位8つを表示し残りは「その他」に集約
    if (sorted.length <= 8) return sorted;
    
    const top = sorted.slice(0, 8);
    const otherProjects = sorted.slice(8);

    const otherItem: { [key: string]: any } = { name: 'その他', total: 0 };
    displayUsers.forEach(a => {
      otherItem[a] = 0;
    });

    otherProjects.forEach(p => {
      displayUsers.forEach(a => {
        otherItem[a] += p[a] || 0;
      });
      otherItem.total += p.total || 0;
    });

    return [...top, otherItem];
  }, [issues, displayUsers]);

  // 担当者別グラフを描画
  if (type === 'assignee') {
    return (
      <div className={styles.chartCard} style={{ width: '100%', border: 'none', padding: 0, background: 'transparent', boxShadow: 'none' }}>
        <div className={styles.chartWrapper} style={{ height: 'auto', minHeight: '300px' }}>
          {!hasIssues ? (
            <span className={styles.noData}>データがありません</span>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(280, assigneeStackData.length * 36)}>
              <BarChart
                data={assigneeStackData}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
              >
                <XAxis type="number" stroke="var(--text-muted)" fontSize={11} />
                <YAxis
                  dataKey="name"
                  type="category"
                  stroke="var(--text-muted)"
                  fontSize={11}
                  width={110}
                />
                <Tooltip {...tooltipStyle} />
                <Legend verticalAlign="top" height={36} fontSize={12} />
                <Bar dataKey="受付" stackId="a" fill="#3b82f6" name="受付" />
                <Bar dataKey="見積" stackId="a" fill="#eab308" name="見積" />
                <Bar dataKey="作業中" stackId="a" fill="#10b981" name="作業中" />
                <Bar dataKey="完了" stackId="a" fill="#64748b" name="完了" />
                <Bar dataKey="その他" stackId="a" fill="#475569" name="その他" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    );
  }

  // プロジェクト別グラフを描画
  return (
    <div className={styles.chartCard} style={{ width: '100%', border: 'none', padding: 0, background: 'transparent', boxShadow: 'none' }}>
      <div className={styles.chartWrapper} style={{ height: 'auto', minHeight: '300px' }}>
        {!hasIssues ? (
          <span className={styles.noData}>データがありません</span>
        ) : (
          <ResponsiveContainer width="100%" height={Math.max(280, projectAssigneeData.length * 36)}>
            <BarChart
              data={projectAssigneeData}
              layout="vertical"
              margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
            >
              <XAxis type="number" stroke="var(--text-muted)" fontSize={11} />
              <YAxis
                dataKey="name"
                type="category"
                stroke="var(--text-muted)"
                fontSize={11}
                width={110}
              />
              <Tooltip {...tooltipStyle} />
              <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: '10px' }} fontSize={12} />
              {displayUsers.map(assignee => (
                <Bar
                  key={assignee}
                  dataKey={assignee}
                  stackId="a"
                  fill={getAssigneeColor(assignee)}
                  name={assignee}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
