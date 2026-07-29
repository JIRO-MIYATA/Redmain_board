import { useState, useEffect, useMemo } from 'react';
import { LayoutDashboard, RefreshCw, BarChart2, CalendarRange, Phone, Clock, ShieldCheck, AlertTriangle, ListTodo, CheckSquare } from 'lucide-react';

import { ApiResponse, Issue } from './types';
import KpiCards from './components/KpiCards';
import FilterBar from './components/FilterBar';
import TicketTable from './components/TicketTable';
import TimeSummaryTable from './components/TimeSummaryTable';
import Loader from './components/Loader';
import ErrorDisplay from './components/ErrorDisplay';
import styles from './App.module.css';

const COMPLETED_STATUSES = ['完了', '解決', 'クローズ', '非表示', '終了', 'Closed', 'Resolved'];

export default function App() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  const [isTableOpen, setIsTableOpen] = useState(false); // チケット一覧の開閉状態 (デフォルトは閉じる)
  const [isTimeTableOpen, setIsTimeTableOpen] = useState(false); // 工数実績表の開閉状態 (デフォルトは閉じる)
  const [isPhoneRatioOpen, setIsPhoneRatioOpen] = useState(false); // 電話問い合わせ比率の開閉状態 (デフォルトは閉じる)
  const [isLeadTimeOpen, setIsLeadTimeOpen] = useState(false); // 完了リードタイムの開閉状態 (デフォルトは閉じる)
  const [isSlaOpen, setIsSlaOpen] = useState(false); // SLA達成率の開閉状態 (デフォルトは閉じる)
  const [selectedTicketPopup, setSelectedTicketPopup] = useState<{
    title: string;
    issues: Issue[];
  } | null>(null); // チケット内訳詳細ポップアップ用
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'yesterday' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'lastYear'>('all'); // 期間フィルター

  // フィルター状態
  const [selectedProject, setSelectedProject] = useState('All');
  const [showOnlyParent, setShowOnlyParent] = useState(false); // 親チケットのみ表示
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedPriority, setSelectedPriority] = useState('All');
  const [selectedAssignee, setSelectedAssignee] = useState('All');
  const [showOnlyOverdue, setShowOnlyOverdue] = useState(false);

  // ソート状態
  const [sortKey, setSortKey] = useState('updated_on');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // ページネーション状態
  const [currentPage, setCurrentPage] = useState(1);

  // データ取得関数
  const fetchData = async (forceSync = false) => {
    try {
      if (forceSync) {
        setSyncing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      setRetryCountdown(null);

      const url = forceSync ? '/api/dashboard/sync' : '/api/dashboard';
      const method = forceSync ? 'POST' : 'GET';
      
      const response = await fetch(url, { method });
      
      if (!response.ok) {
        throw new Error(`サーバーエラー: ${response.status} ${response.statusText}`);
      }

      const resData: ApiResponse = await response.json();
      
      if (!resData.success) {
        throw new Error(resData.error || 'データの同期に失敗しました。');
      }

      setData(resData);
    } catch (err: any) {
      console.error(err);
      setError(err.message || '予期せぬエラーが発生しました。');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  // 初回データロード
  useEffect(() => {
    fetchData();
  }, []);

  // エラー時の自動リトライタイマー
  useEffect(() => {
    if (error && retryCountdown === null) {
      setRetryCountdown(10); // 10秒後にリトライ
    }

    if (retryCountdown !== null) {
      if (retryCountdown <= 0) {
        setRetryCountdown(null);
        fetchData();
      } else {
        const timer = setTimeout(() => {
          setRetryCountdown(prev => (prev !== null ? prev - 1 : null));
        }, 1000);
        return () => clearTimeout(timer);
      }
    }
  }, [error, retryCountdown]);

  // フィルターまたはソート変更時にページを1に戻す
  const resetPage = () => setCurrentPage(1);

  const handleProjectChange = (val: string) => { setSelectedProject(val); resetPage(); };
  const handleStatusChange = (val: string) => { setSelectedStatus(val); resetPage(); };
  const handlePriorityChange = (val: string) => { setSelectedPriority(val); resetPage(); };
  const handleAssigneeChange = (val: string) => { setSelectedAssignee(val); resetPage(); };
  const handleOnlyOverdueChange = (val: boolean) => { setShowOnlyOverdue(val); resetPage(); };
  const handleOnlyParentChange = (val: boolean) => { setShowOnlyParent(val); resetPage(); };

  // フィルタークリア
  const handleResetFilters = () => {
    setSelectedProject('All');
    setSelectedStatus('All');
    setSelectedPriority('All');
    setSelectedAssignee('All');
    setShowOnlyOverdue(false);
    setShowOnlyParent(false);
    resetPage();
  };

  // 電話問い合わせ比率の「総数」クリック時のポップアップ表示
  const handleTotalParentClick = (assignee: string) => {
    if (!data || !data.data || !data.data.issues) return;

    const targetIssues = data.data.issues.filter(issue => {
      return (
        checkDateFilter(issue.updated_on) &&
        issue.project === '01.システムＱ＆Ａ' &&
        issue.assigned_to === assignee &&
        issue.parent_id === null
      );
    });

    setSelectedTicketPopup({
      title: `${assignee} の問い合わせ総数 親チケット一覧`,
      issues: targetIssues
    });
  };

  // 電話問い合わせ比率の「電話件数」クリック時のポップアップ表示
  const handlePhoneCountClick = (assignee: string) => {
    if (!data || !data.data || !data.data.issues) return;

    const targetIssues = data.data.issues.filter(issue => {
      return (
        checkDateFilter(issue.updated_on) &&
        issue.project === '01.システムＱ＆Ａ' &&
        issue.assigned_to === assignee &&
        issue.parent_id === null &&
        issue.inquiry_channel === '電話'
      );
    });

    setSelectedTicketPopup({
      title: `${assignee} の電話問い合わせ 親チケット一覧`,
      issues: targetIssues
    });
  };

  // 完了リードタイムの「実績工数合計」または「完了チケット数」クリック時のポップアップ表示
  const handleLeadTimeTicketsClick = (assignee: string) => {
    if (!data || !data.data || !data.data.issues) return;

    const targetIssues = data.data.issues.filter(issue => {
      const isProjectMatch = selectedProject === 'All' || issue.project === selectedProject;
      return (
        checkDateFilter(issue.updated_on) &&
        isProjectMatch &&
        issue.assigned_to === assignee &&
        issue.status === '完了'
      );
    });

    const projectText = selectedProject !== 'All' ? `プロジェクト: ${selectedProject}` : '全プロジェクト';
    setSelectedTicketPopup({
      title: `${assignee} の完了チケット一覧 (${projectText})`,
      issues: targetIssues
    });
  };

  // SLA達成率の「期日内完了数」クリック時のポップアップ表示
  const handleSlaOnTimeClick = (assignee: string) => {
    if (!data || !data.data || !data.data.issues) return;

    const targetIssues = data.data.issues.filter(issue => {
      const isProjectMatch = selectedProject === 'All' || issue.project === selectedProject;
      if (!(
        checkDateFilter(issue.updated_on) &&
        isProjectMatch &&
        issue.assigned_to === assignee &&
        issue.status === '完了'
      )) {
        return false;
      }

      if (!issue.due_date) return true;
      const updatedDate = new Date(issue.updated_on);
      updatedDate.setHours(0, 0, 0, 0);
      const dueDate = new Date(issue.due_date);
      dueDate.setHours(0, 0, 0, 0);
      return updatedDate <= dueDate;
    });

    const projectText = selectedProject !== 'All' ? `プロジェクト: ${selectedProject}` : '全プロジェクト';
    setSelectedTicketPopup({
      title: `${assignee} の期日内完了チケット一覧 (${projectText})`,
      issues: targetIssues
    });
  };

  // SLA達成率の「納期超過数」クリック時のポップアップ表示
  const handleSlaOverdueClick = (assignee: string) => {
    if (!data || !data.data || !data.data.issues) return;

    const targetIssues = data.data.issues.filter(issue => {
      const isProjectMatch = selectedProject === 'All' || issue.project === selectedProject;
      if (!(
        checkDateFilter(issue.updated_on) &&
        isProjectMatch &&
        issue.assigned_to === assignee &&
        issue.status === '完了'
      )) {
        return false;
      }

      if (!issue.due_date) return false;
      const updatedDate = new Date(issue.updated_on);
      updatedDate.setHours(0, 0, 0, 0);
      const dueDate = new Date(issue.due_date);
      dueDate.setHours(0, 0, 0, 0);
      return updatedDate > dueDate;
    });

    const projectText = selectedProject !== 'All' ? `プロジェクト: ${selectedProject}` : '全プロジェクト';
    setSelectedTicketPopup({
      title: `${assignee} の納期超過チケット一覧 (${projectText})`,
      issues: targetIssues
    });
  };

  // KPIカード「未完了チケット数」クリック時のポップアップ表示
  const handleKpiOpenClick = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetIssues = filteredIssues.filter(issue => !COMPLETED_STATUSES.includes(issue.status));
    setSelectedTicketPopup({
      title: '未完了チケット一覧',
      issues: targetIssues
    });
  };

  // KPIカード「期限超過チケット数」クリック時のポップアップ表示
  const handleKpiOverdueClick = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targetIssues = filteredIssues.filter(issue => {
      if (COMPLETED_STATUSES.includes(issue.status)) return false;
      if (!issue.due_date) return false;
      const dueDate = new Date(issue.due_date);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate < today;
    });
    setSelectedTicketPopup({
      title: '期限超過チケット一覧',
      issues: targetIssues
    });
  };

  // KPIカード「3日以内期限チケット」クリック時のポップアップ表示
  const handleKpiDueSoonClick = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const threeDaysLater = new Date();
    threeDaysLater.setDate(today.getDate() + 3);
    threeDaysLater.setHours(0, 0, 0, 0);
    const targetIssues = filteredIssues.filter(issue => {
      if (COMPLETED_STATUSES.includes(issue.status)) return false;
      if (!issue.due_date) return false;
      const dueDate = new Date(issue.due_date);
      dueDate.setHours(0, 0, 0, 0);
      // 今日以降かつ3日以内のもの（期限超過は除く）
      return dueDate >= today && dueDate <= threeDaysLater;
    });
    setSelectedTicketPopup({
      title: '3日以内期限チケット一覧',
      issues: targetIssues
    });
  };

  // KPIカード「チケット総件数」クリック時のポップアップ表示
  const handleKpiTotalClick = () => {
    setSelectedTicketPopup({
      title: 'チケット総件数一覧',
      issues: filteredIssues
    });
  };

  // ソートハンドラ
  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortOrder('asc');
    }
    resetPage();
  };

  // 期間フィルター判定関数
  const checkDateFilter = (updatedOnStr: string): boolean => {
    if (dateFilter === 'all') return true;
    
    const updatedDate = new Date(updatedOnStr);
    const now = new Date();
    
    const updatedYear = updatedDate.getFullYear();
    const updatedMonth = updatedDate.getMonth();
    const updatedDay = updatedDate.getDate();
    
    const nowYear = now.getFullYear();
    const nowMonth = now.getMonth();
    const nowDay = now.getDate();
    
    switch (dateFilter) {
      case 'today':
        return updatedYear === nowYear && updatedMonth === nowMonth && updatedDay === nowDay;
      case 'yesterday': {
        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);
        return updatedYear === yesterday.getFullYear() && updatedMonth === yesterday.getMonth() && updatedDay === yesterday.getDate();
      }
      case 'thisMonth':
        return updatedYear === nowYear && updatedMonth === nowMonth;
      case 'lastMonth': {
        let targetYear = nowYear;
        let targetMonth = nowMonth - 1;
        if (targetMonth < 0) {
          targetMonth = 11;
          targetYear -= 1;
        }
        return updatedYear === targetYear && updatedMonth === targetMonth;
      }
      case 'thisYear':
        return updatedYear === nowYear;
      case 'lastYear':
        return updatedYear === nowYear - 1;
      default:
        return true;
    }
  };

  // 1. フィルター適用ロジック
  const filteredIssues = useMemo(() => {
    if (!data?.data?.issues) return [];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return data.data.issues.filter(issue => {
      // 期間フィルター絞り込み
      if (!checkDateFilter(issue.updated_on)) return false;
      // プロジェクト絞り込み
      if (selectedProject !== 'All' && issue.project !== selectedProject) return false;
      // ステータス絞り込み
      if (selectedStatus !== 'All') {
        if (selectedStatus === 'Uncompleted') {
          if (COMPLETED_STATUSES.includes(issue.status)) return false;
        } else if (issue.status !== selectedStatus) {
          return false;
        }
      }
      // 優先度絞り込み
      if (selectedPriority !== 'All' && issue.priority !== selectedPriority) return false;
      // 担当者絞り込み
      if (selectedAssignee !== 'All' && issue.assigned_to !== selectedAssignee) return false;
      
      // 親チケットのみ絞り込み
      if (showOnlyParent && issue.parent_id !== null) return false;

      // 期限超過のみ絞り込み
      if (showOnlyOverdue) {
        if (!issue.due_date) return false;
        
        // 完了ステータスの場合は期限超過とみなさない
        const isCompleted = COMPLETED_STATUSES.includes(issue.status);
        if (isCompleted) return false;

        const dueDate = new Date(issue.due_date);
        dueDate.setHours(0, 0, 0, 0);
        if (dueDate >= today) return false;
      }

      return true;
    });
  }, [data, selectedProject, selectedStatus, selectedPriority, selectedAssignee, showOnlyOverdue, dateFilter, showOnlyParent]);

  // 2. ソート適用ロジック
  const sortedIssues = useMemo(() => {
    const list = [...filteredIssues];
    
    return list.sort((a, b) => {
      let valA: any = a[sortKey as keyof Issue];
      let valB: any = b[sortKey as keyof Issue];

      // null値の扱い（常に末尾にする）
      if (valA === null || valA === undefined) return sortOrder === 'asc' ? 1 : -1;
      if (valB === null || valB === undefined) return sortOrder === 'asc' ? -1 : 1;

      // ID（数値）ソート
      if (sortKey === 'id') {
        return sortOrder === 'asc' ? valA - valB : valB - valA;
      }

      // 日付ソート
      if (sortKey === 'due_date' || sortKey === 'updated_on') {
        const timeA = new Date(valA).getTime();
        const timeB = new Date(valB).getTime();
        return sortOrder === 'asc' ? timeA - timeB : timeB - timeA;
      }

      // 文字列ソート
      const strA = String(valA);
      const strB = String(valB);
      return sortOrder === 'asc' 
        ? strA.localeCompare(strB, 'ja') 
        : strB.localeCompare(strA, 'ja');
    });
  }, [filteredIssues, sortKey, sortOrder]);

  // 3. 作業履歴（Time Entries）のフィルター適用ロジック
  const filteredTimeEntries = useMemo(() => {
    if (!data?.data?.timeEntries || !data?.data?.issues) return [];

    // チケットIDからプロジェクト名、担当者名を取得するマップを作成
    const issueProjectMap: { [key: number]: string } = {};
    const issueAssigneeMap: { [key: number]: string } = {};
    
    data.data.issues.forEach(i => {
      issueProjectMap[i.id] = i.project;
      issueAssigneeMap[i.id] = i.assigned_to;
    });

    return data.data.timeEntries.filter(entry => {
      // 担当者での絞り込み
      if (selectedAssignee !== 'All' && entry.user !== selectedAssignee) return false;

      // プロジェクトでの絞り込み（TimeEntryはチケットに紐づくプロジェクトを参照）
      if (selectedProject !== 'All') {
        if (!entry.issue_id) return false;
        const proj = issueProjectMap[entry.issue_id];
        if (proj !== selectedProject) return false;
      }

      return true;
    });
  }, [data, selectedProject, selectedAssignee]);

  // 4. KPIカード用データの算出 (フィルター適用後のデータに基づく)
  const kpiData = useMemo(() => {
    let openCount = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;
    const totalCount = filteredIssues.length;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const threeDaysLater = new Date();
    threeDaysLater.setDate(today.getDate() + 3);
    threeDaysLater.setHours(0, 0, 0, 0);

    filteredIssues.forEach(issue => {
      const isCompleted = COMPLETED_STATUSES.includes(issue.status);
      
      if (!isCompleted) {
        openCount++;

        if (issue.due_date) {
          const dueDate = new Date(issue.due_date);
          dueDate.setHours(0, 0, 0, 0);

          if (dueDate < today) {
            overdueCount++;
          } else if (dueDate <= threeDaysLater) {
            dueSoonCount++;
          }
        }
      }
    });

    return { openCount, overdueCount, dueSoonCount, totalCount };
  }, [filteredIssues]);

  // 5. 電話問い合わせ比率の算出
  const phoneRatioData = useMemo(() => {
    if (!data || !data.data || !data.data.issues || !data.data.meta) return [];
    
    const issues = data.data.issues;
    const assignees = data.data.meta.assignees || [];
    
    return assignees.map(assignee => {
      // 分母: プロジェクト「01.システムＱ＆Ａ」における、その担当者の親チケット総数 (ステータス・チャネル問わず、期間内)
      const parentIssues = issues.filter(issue => {
        return (
          checkDateFilter(issue.updated_on) &&
          issue.project === '01.システムＱ＆Ａ' &&
          issue.assigned_to === assignee &&
          issue.parent_id === null
        );
      });
      const totalCount = parentIssues.length;

      // 分子: その中で問合わせチャネルが「電話」の親チケット数 (ステータス問わず)
      const phoneCount = parentIssues.filter(issue => {
        return issue.inquiry_channel === '電話';
      }).length;

      const ratio = totalCount > 0 ? (phoneCount / totalCount) * 100 : null;

      return {
        assignee,
        phoneCount,
        totalCount,
        ratio
      };
    });
  }, [data, dateFilter]);

  // 6. 完了リードタイムの算出 (平均実績工数)
  const leadTimeData = useMemo(() => {
    if (!data || !data.data || !data.data.issues || !data.data.meta) return [];

    const issues = data.data.issues;
    const assignees = data.data.meta.assignees || [];

    return assignees.map(assignee => {
      const completedIssues = issues.filter(issue => {
        const isProjectMatch = selectedProject === 'All' || issue.project === selectedProject;
        return (
          checkDateFilter(issue.updated_on) &&
          isProjectMatch &&
          issue.assigned_to === assignee &&
          issue.status === '完了'
        );
      });

      const completedCount = completedIssues.length;
      const totalSpentHours = completedIssues.reduce((sum, issue) => sum + (issue.spent_hours || 0), 0);
      const avgLeadTime = completedCount > 0 ? totalSpentHours / completedCount : null;

      return {
        assignee,
        totalSpentHours,
        completedCount,
        avgLeadTime
      };
    });
  }, [data, dateFilter, selectedProject]);

  // 7. SLA達成率の算出 (期日内完了割合)
  const slaData = useMemo(() => {
    if (!data || !data.data || !data.data.issues || !data.data.meta) return [];

    const issues = data.data.issues;
    const assignees = data.data.meta.assignees || [];

    return assignees.map(assignee => {
      const completedIssues = issues.filter(issue => {
        const isProjectMatch = selectedProject === 'All' || issue.project === selectedProject;
        return (
          checkDateFilter(issue.updated_on) &&
          isProjectMatch &&
          issue.assigned_to === assignee &&
          issue.status === '完了'
        );
      });

      const completedCount = completedIssues.length;
      const overdueCount = completedIssues.filter(issue => {
        if (!issue.due_date) return false;
        const updatedDate = new Date(issue.updated_on);
        updatedDate.setHours(0, 0, 0, 0);
        const dueDate = new Date(issue.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return updatedDate > dueDate;
      }).length;

      const onTimeCount = completedCount - overdueCount;
      const slaRate = completedCount > 0 ? (onTimeCount / completedCount) * 100 : null;

      return {
        assignee,
        completedCount,
        overdueCount,
        onTimeCount,
        slaRate
      };
    });
  }, [data, dateFilter, selectedProject]);

  // ページネーション総ページ数
  const totalPages = Math.ceil(sortedIssues.length / 15) || 1;

  // 最終更新時刻の和暦/通常表示
  const formatLastSync = (dateStr: string | null) => {
    if (!dateStr) return '未同期';
    const date = new Date(dateStr);
    return date.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  };

  if (loading) {
    return (
      <div className={styles.app}>
        <div className={styles.header}>
          <div className={styles.titleArea}>
            <div className={styles.logo}>
              <LayoutDashboard size={24} />
            </div>
            <div>
              <h1 className={styles.title}>
                <a 
                  href="http://ssys009:3000/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  style={{ 
                    color: 'inherit', 
                    textDecoration: 'none',
                    borderBottom: '1px dashed var(--color-primary)',
                    paddingBottom: '2px',
                    transition: 'color var(--transition-fast)'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-primary)'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'inherit'}
                >
                  Redmine
                </a> チケットダッシュボード
              </h1>
              <p className={styles.subtitle}>データを読み込み中...</p>
            </div>
          </div>
        </div>
        <Loader />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.app}>
        <div className={styles.header}>
          <div className={styles.titleArea}>
            <div className={styles.logo}>
              <LayoutDashboard size={24} />
            </div>
            <div>
              <h1 className={styles.title}>
                <a 
                  href="http://ssys009:3000/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  style={{ 
                    color: 'inherit', 
                    textDecoration: 'none',
                    borderBottom: '1px dashed var(--color-primary)',
                    paddingBottom: '2px',
                    transition: 'color var(--transition-fast)'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-primary)'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'inherit'}
                >
                  Redmine
                </a> チケットダッシュボード
              </h1>
              <p className={styles.subtitle}>接続エラー</p>
            </div>
          </div>
        </div>
        <ErrorDisplay
          message={error}
          onRetry={() => fetchData()}
          retryCountdown={retryCountdown}
        />
      </div>
    );
  }

  const redmineUrl = data?.redmineUrl || 'http://localhost:3000';

  return (
    <div className={styles.app}>
      {/* ヘッダーエリア */}
      <header className={styles.header}>
        <div className={styles.titleArea}>
          <div className={styles.logo}>
            <LayoutDashboard size={24} />
          </div>
          <div>
            <h1 className={styles.title}>
              <a 
                href="http://ssys009:3000/" 
                target="_blank" 
                rel="noopener noreferrer"
                style={{ 
                  color: 'inherit', 
                  textDecoration: 'none',
                  borderBottom: '1px dashed var(--color-primary)',
                  paddingBottom: '2px',
                  transition: 'color var(--transition-fast)'
                }}
                onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-primary)'}
                onMouseLeave={(e) => e.currentTarget.style.color = 'inherit'}
              >
                Redmine
              </a> チケットダッシュボード
            </h1>
            <p className={styles.subtitle}>ローカル環境で稼働中のチケット概況をリアルタイム集計</p>
          </div>
        </div>
        
        <div className={styles.metaArea}>
          <span className={styles.syncTime}>
            <RefreshCw size={14} className={syncing || data?.isSyncing ? styles.syncingSpin : ''} />
            最終同期: {formatLastSync(data?.lastSync || null)}
          </span>
          <button
            className={styles.syncBtn}
            onClick={() => fetchData(true)}
            disabled={syncing || data?.isSyncing}
          >
            <RefreshCw size={14} className={syncing || data?.isSyncing ? styles.syncingSpin : ''} />
            {syncing || data?.isSyncing ? '同期中...' : '手動更新'}
          </button>
        </div>
      </header>

      {/* 期間フィルターボタンセクション (ダッシュボード最上部) */}
      {data?.data && (
        <div style={{
          display: 'flex',
          gap: '8px',
          marginBottom: '24px',
          backgroundColor: 'var(--bg-secondary)',
          padding: '12px 16px',
          borderRadius: 'var(--border-radius-md)',
          border: '1px solid var(--border-color)',
          alignItems: 'center',
          flexWrap: 'wrap'
        }}>
          <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 600, marginRight: '8px' }}>
            集計対象期間 (更新日基準):
          </span>
          {(['all', 'today', 'yesterday', 'thisMonth', 'lastMonth', 'thisYear', 'lastYear'] as const).map(filterType => {
            const labels = {
              all: '全期間',
              today: '当日',
              yesterday: '前日',
              thisMonth: '当月',
              lastMonth: '前月',
              thisYear: '当年',
              lastYear: '前年'
            };
            const isActive = dateFilter === filterType;
            return (
              <button
                key={filterType}
                onClick={() => { setDateFilter(filterType); resetPage(); }}
                style={{
                  backgroundColor: isActive ? 'var(--color-primary)' : 'var(--bg-tertiary)',
                  color: isActive ? 'white' : 'var(--text-secondary)',
                  border: '1px solid',
                  borderColor: isActive ? 'var(--color-primary)' : 'var(--border-color)',
                  padding: '6px 14px',
                  borderRadius: 'var(--border-radius-sm)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '12px',
                  transition: 'all var(--transition-fast)',
                  boxShadow: isActive ? '0 0 10px rgba(59, 130, 246, 0.3)' : 'none'
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.borderColor = 'var(--text-muted)';
                    e.currentTarget.style.color = 'var(--text-primary)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.borderColor = 'var(--border-color)';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }
                }}
              >
                {labels[filterType]}
              </button>
            );
          })}
        </div>
      )}

      {/* 4. フィルターバーセクション */}
      {data?.data?.meta && (
        <FilterBar
          meta={data.data.meta}
          selectedProject={selectedProject}
          selectedStatus={selectedStatus}
          selectedPriority={selectedPriority}
          selectedAssignee={selectedAssignee}
          showOnlyOverdue={showOnlyOverdue}
          showOnlyParent={showOnlyParent}
          onProjectChange={handleProjectChange}
          onStatusChange={handleStatusChange}
          onPriorityChange={handlePriorityChange}
          onAssigneeChange={handleAssigneeChange}
          onOnlyOverdueChange={handleOnlyOverdueChange}
          onOnlyParentChange={handleOnlyParentChange}
          onReset={handleResetFilters}
        />
      )}

      {/* 1. KPIカードセクション */}
      {data?.data && (
      <KpiCards
          openCount={kpiData.openCount}
          overdueCount={kpiData.overdueCount}
          dueSoonCount={kpiData.dueSoonCount}
          totalCount={kpiData.totalCount}
          onOpenClick={handleKpiOpenClick}
          onOverdueClick={handleKpiOverdueClick}
          onDueSoonClick={handleKpiDueSoonClick}
          onTotalClick={handleKpiTotalClick}
        />
      )}

      {/* 3. 個別の日別工数集計表 (マトリクス & ポップアップ - 開閉式トグル) */}
      {data?.data?.pastFiftySixDays && data?.data?.timeEntries && (
        <>
          <div 
            onClick={() => setIsTimeTableOpen(!isTimeTableOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 20px',
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              cursor: 'pointer',
              marginBottom: isTimeTableOpen ? '16px' : '24px',
              userSelect: 'none',
              transition: 'all var(--transition-fast)'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-color)'; }}
          >
            <h3 style={{ fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <CalendarRange size={16} style={{ color: 'var(--color-success)' }} />
              個人別実績工数マトリクス
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {isTimeTableOpen ? '閉じる ▲' : '開く ▼'}
            </span>
          </div>

          {isTimeTableOpen && (
            <TimeSummaryTable 
              timeEntries={filteredTimeEntries}
              pastFiftySixDays={data.data.pastFiftySixDays}
              redmineUrl={redmineUrl}
              allAssignees={data.data.meta.assignees}
            />
          )}
        </>
      )}

      {/* 3-B. 電話問い合わせ比率 (テーブル - 開閉式トグル) */}
      {data?.data && (
        <>
          <div 
            onClick={() => setIsPhoneRatioOpen(!isPhoneRatioOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 20px',
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              cursor: 'pointer',
              marginBottom: isPhoneRatioOpen ? '16px' : '24px',
              userSelect: 'none',
              transition: 'all var(--transition-fast)'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-color)'; }}
          >
            <h3 style={{ fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Phone size={16} style={{ color: 'var(--color-info)' }} />
              電話問い合わせ比率
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {isPhoneRatioOpen ? '閉じる ▲' : '開く ▼'}
            </span>
          </div>

          {isPhoneRatioOpen && (
            <div style={{
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              padding: '20px',
              marginBottom: '24px',
              overflowX: 'auto'
            }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '13px',
                color: 'var(--text-primary)'
              }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)' }}>担当者</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>総数</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>電話件数</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>電話問い合わせ比率</th>
                  </tr>
                </thead>
                <tbody>
                  {phoneRatioData.map((row, index) => {
                    let ratioColor = 'inherit';
                    let ratioText = '-';

                    if (row.ratio !== null) {
                      ratioText = `${row.ratio.toFixed(1)} %`;
                      if (row.ratio <= 30) {
                        ratioColor = 'var(--color-success)';
                      } else if (row.ratio <= 70) {
                        ratioColor = 'var(--color-warning)';
                      } else {
                        ratioColor = 'var(--color-danger)';
                      }
                    }

                    return (
                      <tr 
                        key={row.assignee} 
                        style={{ 
                          borderBottom: '1px solid var(--border-color)',
                          backgroundColor: index % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.01)'
                        }}
                      >
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{row.assignee}</td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {row.totalCount > 0 ? (
                            <span
                              onClick={() => handleTotalParentClick(row.assignee)}
                              style={{
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: 'var(--color-info)',
                                transition: 'all var(--transition-fast)',
                                padding: '4px 10px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(6, 182, 212, 0.08)',
                                display: 'inline-block',
                                minWidth: '50px',
                                border: '1px solid rgba(6, 182, 212, 0.15)',
                                textAlign: 'center'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--color-info)';
                                e.currentTarget.style.color = 'white';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(6, 182, 212, 0.25)';
                                e.currentTarget.style.borderColor = 'var(--color-info)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.08)';
                                e.currentTarget.style.color = 'var(--color-info)';
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                                e.currentTarget.style.borderColor = 'rgba(6, 182, 212, 0.15)';
                              }}
                            >
                              {row.totalCount} 件
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>0 件</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {row.phoneCount > 0 ? (
                            <span
                              onClick={() => handlePhoneCountClick(row.assignee)}
                              style={{
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: 'var(--color-info)',
                                transition: 'all var(--transition-fast)',
                                padding: '4px 10px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(6, 182, 212, 0.08)',
                                display: 'inline-block',
                                minWidth: '50px',
                                border: '1px solid rgba(6, 182, 212, 0.15)',
                                textAlign: 'center'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--color-info)';
                                e.currentTarget.style.color = 'white';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(6, 182, 212, 0.25)';
                                e.currentTarget.style.borderColor = 'var(--color-info)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(6, 182, 212, 0.08)';
                                e.currentTarget.style.color = 'var(--color-info)';
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                                e.currentTarget.style.borderColor = 'rgba(6, 182, 212, 0.15)';
                              }}
                            >
                              {row.phoneCount} 件
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>0 件</span>
                          )}
                        </td>
                        <td style={{ 
                          padding: '12px 8px', 
                          textAlign: 'right', 
                          fontWeight: 700,
                          color: ratioColor 
                        }}>
                          {ratioText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* 3-C. 完了リードタイム (テーブル - 開閉式トグル) */}
      {data?.data && (
        <>
          <div 
            onClick={() => setIsLeadTimeOpen(!isLeadTimeOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 20px',
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              cursor: 'pointer',
              marginBottom: isLeadTimeOpen ? '16px' : '24px',
              userSelect: 'none',
              transition: 'all var(--transition-fast)'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-color)'; }}
          >
            <h3 style={{ fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Clock size={16} style={{ color: 'var(--color-warning)' }} />
              完了リードタイム {selectedProject !== 'All' ? `(プロジェクト: ${selectedProject})` : '(全プロジェクト)'}
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {isLeadTimeOpen ? '閉じる ▲' : '開く ▼'}
            </span>
          </div>

          {isLeadTimeOpen && (
            <div style={{
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              padding: '20px',
              marginBottom: '24px',
              overflowX: 'auto'
            }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '13px',
                color: 'var(--text-primary)'
              }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)' }}>担当者</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>実績工数合計</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>完了チケット数</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>完了リードタイム</th>
                  </tr>
                </thead>
                <tbody>
                  {leadTimeData.map((row, index) => {
                    const avgLeadTimeText = row.avgLeadTime !== null 
                      ? `${row.avgLeadTime.toFixed(2)} 時間 / 件` 
                      : '-';

                    return (
                      <tr 
                        key={row.assignee} 
                        style={{ 
                          borderBottom: '1px solid var(--border-color)',
                          backgroundColor: index % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.01)'
                        }}
                      >
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{row.assignee}</td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {row.completedCount > 0 ? (
                            <span 
                              onClick={() => handleLeadTimeTicketsClick(row.assignee)}
                              style={{
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: 'var(--color-warning)',
                                transition: 'all var(--transition-fast)',
                                padding: '4px 10px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                                display: 'inline-block',
                                minWidth: '50px',
                                border: '1px solid rgba(245, 158, 11, 0.15)',
                                textAlign: 'center'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--color-warning)';
                                e.currentTarget.style.color = 'white';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(245, 158, 11, 0.25)';
                                e.currentTarget.style.borderColor = 'var(--color-warning)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.08)';
                                e.currentTarget.style.color = 'var(--color-warning)';
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                                e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.15)';
                              }}
                            >
                              {row.totalSpentHours.toFixed(1)} 時間
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>0.0 時間</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {row.completedCount > 0 ? (
                            <span 
                              onClick={() => handleLeadTimeTicketsClick(row.assignee)}
                              style={{
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: 'var(--color-warning)',
                                transition: 'all var(--transition-fast)',
                                padding: '4px 10px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                                display: 'inline-block',
                                minWidth: '50px',
                                border: '1px solid rgba(245, 158, 11, 0.15)',
                                textAlign: 'center'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--color-warning)';
                                e.currentTarget.style.color = 'white';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(245, 158, 11, 0.25)';
                                e.currentTarget.style.borderColor = 'var(--color-warning)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.08)';
                                e.currentTarget.style.color = 'var(--color-warning)';
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                                e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.15)';
                              }}
                            >
                              {row.completedCount} 件
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>0 件</span>
                          )}
                        </td>
                        <td style={{ 
                          padding: '12px 8px', 
                          textAlign: 'right', 
                          fontWeight: 700,
                          color: row.avgLeadTime !== null ? 'var(--color-primary)' : 'inherit'
                        }}>
                          {avgLeadTimeText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* 3-D. SLA達成率 (テーブル - 開閉式トグル) */}
      {data?.data && (
        <>
          <div 
            onClick={() => setIsSlaOpen(!isSlaOpen)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 20px',
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              cursor: 'pointer',
              marginBottom: isSlaOpen ? '16px' : '24px',
              userSelect: 'none',
              transition: 'all var(--transition-fast)'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-primary)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-color)'; }}
          >
            <h3 style={{ fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <ShieldCheck size={16} style={{ color: 'var(--color-success)' }} />
              SLA達成率 {selectedProject !== 'All' ? `(プロジェクト: ${selectedProject})` : '(全プロジェクト)'}
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
              {isSlaOpen ? '閉じる ▲' : '開く ▼'}
            </span>
          </div>

          {isSlaOpen && (
            <div style={{
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: 'var(--border-radius-md)',
              padding: '20px',
              marginBottom: '24px',
              overflowX: 'auto'
            }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '13px',
                color: 'var(--text-primary)'
              }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)' }}>担当者</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>期日内完了数</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>納期超過数</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>完了チケット数</th>
                    <th style={{ padding: '12px 8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>SLA達成率</th>
                  </tr>
                </thead>
                <tbody>
                  {slaData.map((row, index) => {
                    let rateText = '-';
                    let rateColor = 'inherit';

                    if (row.slaRate !== null) {
                      rateText = `${row.slaRate.toFixed(1)} %`;
                      if (row.slaRate >= 90) {
                        rateColor = 'var(--color-success)';
                      } else if (row.slaRate >= 70) {
                        rateColor = 'var(--color-warning)';
                      } else {
                        rateColor = 'var(--color-danger)';
                      }
                    }

                    return (
                      <tr 
                        key={row.assignee} 
                        style={{ 
                          borderBottom: '1px solid var(--border-color)',
                          backgroundColor: index % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.01)'
                        }}
                      >
                        <td style={{ padding: '12px 8px', fontWeight: 500 }}>{row.assignee}</td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {row.onTimeCount > 0 ? (
                            <span 
                              onClick={() => handleSlaOnTimeClick(row.assignee)}
                              style={{
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: 'var(--color-success)',
                                transition: 'all var(--transition-fast)',
                                padding: '4px 10px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(16, 185, 129, 0.08)',
                                display: 'inline-block',
                                minWidth: '50px',
                                border: '1px solid rgba(16, 185, 129, 0.15)',
                                textAlign: 'center'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--color-success)';
                                e.currentTarget.style.color = 'white';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(16, 185, 129, 0.25)';
                                e.currentTarget.style.borderColor = 'var(--color-success)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(16, 185, 129, 0.08)';
                                e.currentTarget.style.color = 'var(--color-success)';
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                                e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.15)';
                              }}
                            >
                              {row.onTimeCount} 件
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>0 件</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {row.overdueCount > 0 ? (
                            <span 
                              onClick={() => handleSlaOverdueClick(row.assignee)}
                              style={{
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: 'var(--color-danger)',
                                transition: 'all var(--transition-fast)',
                                padding: '4px 10px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                                display: 'inline-block',
                                minWidth: '50px',
                                border: '1px solid rgba(239, 68, 68, 0.15)',
                                textAlign: 'center'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--color-danger)';
                                e.currentTarget.style.color = 'white';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(239, 68, 68, 0.25)';
                                e.currentTarget.style.borderColor = 'var(--color-danger)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.08)';
                                e.currentTarget.style.color = 'var(--color-danger)';
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                                e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.15)';
                              }}
                            >
                              {row.overdueCount} 件
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>0 件</span>
                          )}
                        </td>
                        <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                          {row.completedCount > 0 ? (
                            <span 
                              onClick={() => handleLeadTimeTicketsClick(row.assignee)}
                              style={{
                                cursor: 'pointer',
                                fontWeight: 700,
                                color: 'var(--color-warning)',
                                transition: 'all var(--transition-fast)',
                                padding: '4px 10px',
                                borderRadius: '12px',
                                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                                display: 'inline-block',
                                minWidth: '50px',
                                border: '1px solid rgba(245, 158, 11, 0.15)',
                                textAlign: 'center'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'var(--color-warning)';
                                e.currentTarget.style.color = 'white';
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(245, 158, 11, 0.25)';
                                e.currentTarget.style.borderColor = 'var(--color-warning)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(245, 158, 11, 0.08)';
                                e.currentTarget.style.color = 'var(--color-warning)';
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = 'none';
                                e.currentTarget.style.borderColor = 'rgba(245, 158, 11, 0.15)';
                              }}
                            >
                              {row.completedCount} 件
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>0 件</span>
                          )}
                        </td>
                        <td style={{ 
                          padding: '12px 8px', 
                          textAlign: 'right', 
                          fontWeight: 700,
                          color: rateColor 
                        }}>
                          {rateText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}



      {/* 5. 詳細チケット一覧テーブル (開閉式トグル) */}
      <div 
        onClick={() => setIsTableOpen(!isTableOpen)}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 20px',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--border-radius-md)',
          cursor: 'pointer',
          marginBottom: isTableOpen ? '16px' : '24px',
          userSelect: 'none',
          transition: 'all var(--transition-fast)'
        }}
        onMouseEnter={(e) => { e.currentTarget.style.borderColor = 'var(--color-primary)'; }}
        onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border-color)'; }}
      >
        <h3 style={{ fontSize: '14px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
          <LayoutDashboard size={16} style={{ color: 'var(--color-primary)' }} />
          詳細チケット一覧 ({sortedIssues.length} 件)
        </h3>
        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600 }}>
          {isTableOpen ? '閉じる ▲' : '開く ▼'}
        </span>
      </div>

      {isTableOpen && (
        <TicketTable
          issues={sortedIssues}
          redmineUrl={redmineUrl}
          sortKey={sortKey}
          sortOrder={sortOrder}
          onSort={handleSort}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      )}

      {/* 親チケット詳細ポップアップモーダル */}
      {selectedTicketPopup && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(5, 8, 16, 0.85)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(4px)'
        }}>
          <div style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--border-radius-lg)',
            width: '90%',
            maxWidth: '750px',
            maxHeight: '80%',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: 'var(--shadow-lg), 0 0 25px rgba(59, 130, 246, 0.15)',
            animation: 'fadeIn var(--transition-fast) forwards'
          }}>
            {/* モーダルヘッダー */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-color)'
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                {selectedTicketPopup.title.includes('電話') ? (
                  <Phone size={16} style={{ color: 'var(--color-info)' }} />
                ) : selectedTicketPopup.title.includes('期日内完了') ? (
                  <ShieldCheck size={16} style={{ color: 'var(--color-success)' }} />
                ) : selectedTicketPopup.title.includes('納期超過') || selectedTicketPopup.title.includes('期限超過') ? (
                  <AlertTriangle size={16} style={{ color: 'var(--color-danger)' }} />
                ) : selectedTicketPopup.title.includes('3日以内') ? (
                  <Clock size={16} style={{ color: 'var(--color-warning)' }} />
                ) : selectedTicketPopup.title.includes('未完了') ? (
                  <ListTodo size={16} style={{ color: 'var(--color-primary)' }} />
                ) : selectedTicketPopup.title.includes('総件数') ? (
                  <CheckSquare size={16} style={{ color: 'var(--color-info)' }} />
                ) : (
                  <Clock size={16} style={{ color: 'var(--color-warning)' }} />
                )}
                {selectedTicketPopup.title}
              </h3>
              <button
                onClick={() => setSelectedTicketPopup(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  fontSize: '20px',
                  padding: '4px 8px',
                  borderRadius: 'var(--border-radius-sm)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all var(--transition-fast)'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-secondary)'; e.currentTarget.style.backgroundColor = 'transparent'; }}
              >
                ✕
              </button>
            </div>

            {/* モーダルコンテンツ (スクロール可能) */}
            <div style={{
              padding: '20px',
              overflowY: 'auto',
              flex: 1
            }}>
              <table style={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: '12px',
                color: 'var(--text-primary)'
              }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid var(--border-color)', textAlign: 'left' }}>
                    <th style={{ padding: '8px', fontWeight: 600, color: 'var(--text-secondary)' }}>ID</th>
                    <th style={{ padding: '8px', fontWeight: 600, color: 'var(--text-secondary)' }}>トラッカー</th>
                    <th style={{ padding: '8px', fontWeight: 600, color: 'var(--text-secondary)' }}>題名</th>
                    <th style={{ padding: '8px', fontWeight: 600, color: 'var(--text-secondary)' }}>ステータス</th>
                    {(selectedTicketPopup.title.includes('電話') || selectedTicketPopup.title.includes('問い合わせ総数')) && (
                      <th style={{ padding: '8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'center' }}>電話</th>
                    )}
                    <th style={{ padding: '8px', fontWeight: 600, color: 'var(--text-secondary)', textAlign: 'right' }}>実績工数</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedTicketPopup.issues.length > 0 ? (
                    selectedTicketPopup.issues.map((issue, index) => {
                      const issueUrl = `${redmineUrl}/issues/${issue.id}`;
                      return (
                        <tr 
                          key={issue.id} 
                          style={{ 
                            borderBottom: '1px solid var(--border-color)',
                            backgroundColor: index % 2 === 0 ? 'transparent' : 'rgba(255, 255, 255, 0.01)'
                          }}
                        >
                          <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                            <a 
                              href={issueUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: 'var(--color-primary)',
                                textDecoration: 'none',
                                fontWeight: 600
                              }}
                              onMouseEnter={(e) => e.currentTarget.style.textDecoration = 'underline'}
                              onMouseLeave={(e) => e.currentTarget.style.textDecoration = 'none'}
                            >
                              #{issue.id}
                            </a>
                          </td>
                          <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                            <span style={{
                              padding: '2px 6px',
                              borderRadius: '4px',
                              fontSize: '10px',
                              fontWeight: 600,
                              backgroundColor: 'var(--bg-tertiary)',
                              color: 'var(--text-secondary)'
                            }}>
                              {issue.tracker}
                            </span>
                          </td>
                          <td style={{ padding: '10px 8px', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <a 
                              href={issueUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: 'inherit', textDecoration: 'none' }}
                              onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-primary)'}
                              onMouseLeave={(e) => e.currentTarget.style.color = 'inherit'}
                            >
                              {issue.subject}
                            </a>
                          </td>
                          <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                            <span style={{
                              color: issue.status === '完了' ? 'var(--color-success)' : 'var(--text-secondary)',
                              fontWeight: issue.status === '完了' ? 600 : 500
                            }}>
                              {issue.status}
                            </span>
                          </td>
                          {(selectedTicketPopup.title.includes('電話') || selectedTicketPopup.title.includes('問い合わせ総数')) && (
                            <td style={{ padding: '10px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                              {issue.inquiry_channel === '電話' ? (
                                <span style={{ color: 'var(--color-success)', fontWeight: 700, fontSize: '14px' }}>○</span>
                              ) : (
                                <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>-</span>
                              )}
                            </td>
                          )}
                          <td style={{ padding: '10px 8px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                            {issue.spent_hours ? `${issue.spent_hours.toFixed(1)} h` : '-'}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={(selectedTicketPopup.title.includes('電話') || selectedTicketPopup.title.includes('問い合わせ総数')) ? 6 : 5} style={{ padding: '20px 8px', textAlign: 'center', color: 'var(--text-muted)' }}>
                        親チケットはありません。
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* モーダルフッター */}
            <div style={{
              display: 'flex',
              justifyContent: 'flex-end',
              padding: '12px 20px',
              borderTop: '1px solid var(--border-color)'
            }}>
              <button
                onClick={() => setSelectedTicketPopup(null)}
                style={{
                  backgroundColor: 'var(--bg-tertiary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  padding: '6px 16px',
                  borderRadius: 'var(--border-radius-sm)',
                  cursor: 'pointer',
                  fontSize: '12px',
                  fontWeight: 600,
                  transition: 'all var(--transition-fast)'
                }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--border-color)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'; }}
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
