import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// 環境変数のロード
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 自己署名証明書エラーの回避設定
if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === '0') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  console.warn('Warning: NODE_TLS_REJECT_UNAUTHORIZED is set to 0. SSL certificate verification is disabled.');
}

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// 静的ファイルの提供 (本番環境用)
app.use(express.static(path.join(__dirname, '../dist')));

// キャッシュ状態の定義
let cachedData = null;
let lastSyncTime = null;
let isSyncing = false;
let syncError = null;

// Redmine API からデータを取得して正規化する関数
async function fetchRedmineData() {
  const redmineUrl = process.env.REDMINE_URL;
  const apiKey = process.env.REDMINE_API_KEY;

  if (!redmineUrl || !apiKey) {
    throw new Error('REDMINE_URL or REDMINE_API_KEY is not defined in environment variables.');
  }

  // 末尾のスラッシュを処理
  const baseUrl = redmineUrl.endsWith('/') ? redmineUrl.slice(0, -1) : redmineUrl;
  
  let allIssues = [];
  let offset = 0;
  const limit = 100;
  let totalCount = 1;
  const maxIssuesLimit = 2000; // 無限ループ防止用の最大取得件数

  console.log(`Starting data sync from Redmine: ${baseUrl}`);

  // 100件ずつループして全件取得
  while (allIssues.length < totalCount && allIssues.length < maxIssuesLimit) {
    const url = `${baseUrl}/issues.json?status_id=*&limit=${limit}&offset=${offset}&sort=updated_on:desc&include=custom_fields`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Redmine-API-Key': apiKey,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`Redmine API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.issues || !Array.isArray(data.issues)) {
      throw new Error('Unexpected API response structure from Redmine.');
    }

    allIssues = allIssues.concat(data.issues);
    totalCount = data.total_count || 0;
    offset += limit;

    // 初回のみトータル件数をログ出力
    if (offset === limit) {
      console.log(`Total issues to fetch: ${totalCount}`);
    }
  }

  console.log(`Successfully fetched ${allIssues.length} issues.`);

  // 直近56日間の日付配列を算出 (今日から過去55日前までの8週間分)
  const today = new Date();
  const pastFiftySixDays = [];
  for (let i = 55; i >= 0; i--) {
    const d = new Date();
    d.setDate(today.getDate() - i);
    pastFiftySixDays.push(d.toISOString().split('T')[0]); // YYYY-MM-DD
  }
  const startDateStr = pastFiftySixDays[0];

  console.log(`Fetching time entries from Redmine since ${startDateStr}...`);

  // 作業時間データの取得ループ
  let allTimeEntries = [];
  let teOffset = 0;
  const teLimit = 100;
  let teTotalCount = 1;

  while (allTimeEntries.length < teTotalCount && allTimeEntries.length < 2000) {
    const teUrl = `${baseUrl}/time_entries.json?spent_on=>=${startDateStr}&limit=${teLimit}&offset=${teOffset}`;
    const teResponse = await fetch(teUrl, {
      method: 'GET',
      headers: {
        'X-Redmine-API-Key': apiKey,
        'Content-Type': 'application/json'
      }
    });

    if (!teResponse.ok) {
      console.error(`Time entries API error: ${teResponse.status} ${teResponse.statusText}`);
      break;
    }

    const teData = await teResponse.json();
    if (!teData.time_entries || !Array.isArray(teData.time_entries)) {
      break;
    }

    allTimeEntries = allTimeEntries.concat(teData.time_entries);
    teTotalCount = teData.total_count || 0;
    teOffset += teLimit;
  }

  console.log(`Successfully fetched ${allTimeEntries.length} time entries.`);

  // データの正規化
  const normalizedIssues = allIssues.map(issue => {
    const customFields = issue.custom_fields || [];
    const inquiryChannelField = customFields.find(cf => cf.name === '問合わせチャネル');
    return {
      id: issue.id,
      subject: issue.subject,
      project: issue.project ? issue.project.name : '未設定',
      tracker: issue.tracker ? issue.tracker.name : '未設定',
      status: issue.status ? issue.status.name : '未設定',
      priority: issue.priority ? issue.priority.name : '未設定',
      assigned_to: issue.assigned_to ? issue.assigned_to.name : '未設定',
      due_date: issue.due_date || null,
      updated_on: issue.updated_on,
      estimated_hours: issue.estimated_hours || 0,
      spent_hours: issue.spent_hours || 0,
      parent_id: issue.parent ? issue.parent.id : null,
      inquiry_channel: inquiryChannelField ? (inquiryChannelField.value || '') : ''
    };
  });

  // チケットIDから件名へのマッピング用オブジェクト作成
  const issueSubjectMap = {};
  normalizedIssues.forEach(issue => {
    issueSubjectMap[issue.id] = issue.subject;
  });

  // 作業時間データの正規化
  const normalizedTimeEntries = allTimeEntries.map(entry => ({
    id: entry.id,
    user: entry.user ? entry.user.name : '未設定',
    date: entry.spent_on,
    hours: entry.hours || 0,
    issue_id: entry.issue ? entry.issue.id : null,
    issue_subject: (entry.issue && issueSubjectMap[entry.issue.id]) || (entry.issue ? `チケット #${entry.issue.id}` : 'チケットなし'),
    comments: entry.comments || '',
    activity: entry.activity ? entry.activity.name : '未設定'
  }));

  // フィルター用マスタの作成 (重複排除)
  const projects = [...new Set(normalizedIssues.map(i => i.project))].sort();
  const statuses = [...new Set(normalizedIssues.map(i => i.status))].sort();
  const priorities = [...new Set(normalizedIssues.map(i => i.priority))].sort();
  const assignees = [...new Set(normalizedIssues.map(i => i.assigned_to))].sort();

  return {
    issues: normalizedIssues,
    timeEntries: normalizedTimeEntries,
    pastFiftySixDays,
    meta: {
      projects,
      statuses,
      priorities,
      assignees
    }
  };
}

// キャッシュ同期処理のラッパー
async function syncData() {
  if (isSyncing) return;
  isSyncing = true;
  syncError = null;

  try {
    const data = await fetchRedmineData();
    cachedData = data;
    lastSyncTime = new Date().toISOString();
    console.log(`Cache synced successfully at ${lastSyncTime}`);
  } catch (error) {
    console.error('Data sync failed:', error);
    syncError = error.message;
  } finally {
    isSyncing = false;
  }
}

// 初期同期の実行
syncData();

// 定期ポーリングの設定 (環境変数から取得、デフォルト5分)
const intervalMinutes = parseInt(process.env.POLLING_INTERVAL_MINUTES || '5', 10);
setInterval(syncData, intervalMinutes * 60 * 1000);
console.log(`Scheduled background polling every ${intervalMinutes} minutes.`);

// --- API エンドポイント ---

// ダッシュボード用データ取得 (キャッシュを返す)
app.get('/api/dashboard', async (req, res) => {
  // 初回ロード時などでキャッシュがない場合は同期を待つ
  if (!cachedData && isSyncing) {
    let waitCount = 0;
    while (!cachedData && waitCount < 10) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      waitCount++;
    }
  }

  res.json({
    success: !syncError,
    lastSync: lastSyncTime,
    isSyncing: isSyncing,
    error: syncError,
    redmineUrl: process.env.REDMINE_URL,
    data: cachedData
  });
});

// 手動強制同期
app.post('/api/dashboard/sync', async (req, res) => {
  if (isSyncing) {
    return res.status(409).json({
      success: false,
      message: 'Synchronization is already in progress.'
    });
  }

  await syncData();

  res.json({
    success: !syncError,
    lastSync: lastSyncTime,
    isSyncing: isSyncing,
    error: syncError,
    redmineUrl: process.env.REDMINE_URL,
    data: cachedData
  });
});

// フロントエンドのHTMLフォールバック (ルーティング対応、本番用)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

// サーバー起動
app.listen(PORT, () => {
  console.log(`Backend server is running on port ${PORT}`);
});
