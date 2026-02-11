import React, { useState, useEffect } from 'react';
import {
  XAxis, YAxis, ResponsiveContainer,
  AreaChart, Area, CartesianGrid, Tooltip
} from 'recharts';
import {
  Search, Sparkles, Play,
  Calendar, Zap, Calculator, History,
  LayoutDashboard, Settings, Loader2, AlertCircle, Key
} from 'lucide-react';

// --- API 呼叫 ---
async function callChatGPT(apiKey, prompt) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `ChatGPT API error ${res.status}`);
  }
  const data = await res.json();
  return data.choices[0].message.content;
}

async function callGemini(apiKey, prompt) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Gemini API error ${res.status}`);
  }
  const data = await res.json();
  return data.candidates[0].content.parts[0].text;
}

// --- Backend API helpers ---
async function fetchQuestions(indicator, brand, category) {
  const params = new URLSearchParams();
  if (indicator) params.set('indicator', indicator);
  if (brand) params.set('brand', brand);
  if (category) params.set('category', category);
  const res = await fetch(`/api/questions?${params}`);
  if (!res.ok) throw new Error('Failed to fetch questions');
  return res.json();
}

async function saveTestResult(result) {
  const res = await fetch('/api/test-results', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result),
  });
  if (!res.ok) throw new Error('Failed to save test result');
  return res.json();
}

async function fetchTestResults(indicator, brand, limit = 200) {
  const params = new URLSearchParams();
  if (indicator) params.set('indicator', indicator);
  if (brand) params.set('brand', brand);
  params.set('limit', limit);
  const res = await fetch(`/api/test-results?${params}`);
  if (!res.ok) throw new Error('Failed to fetch results');
  return res.json();
}

async function fetchMetrics(brand) {
  const res = await fetch(`/api/metrics?brand=${encodeURIComponent(brand)}`);
  if (!res.ok) throw new Error('Failed to fetch metrics');
  return res.json();
}

async function startBatchTest({ openaiKey, geminiKey, brandName, category, indicator }) {
  const res = await fetch('/api/batch-test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      openai_key: openaiKey,
      gemini_key: geminiKey,
      brand_name: brandName,
      category,
      indicator: indicator || undefined,
    }),
  });
  if (!res.ok) throw new Error('Failed to start batch test');
  return res.json();
}

// --- 預設歷史數據（無 API 資料時的 fallback）---
const defaultGrowthData = {
  acs: [
    { date: '02-04', chatgpt: 0, gemini: 0 },
    { date: '02-05', chatgpt: 0, gemini: 0 },
    { date: '02-06', chatgpt: 0, gemini: 0 },
    { date: '02-07', chatgpt: 0, gemini: 0 },
    { date: '02-08', chatgpt: 0, gemini: 0 },
    { date: '02-09', chatgpt: 0, gemini: 0 },
    { date: '02-10', chatgpt: 0, gemini: 0 },
  ],
  ras: [
    { date: '02-04', chatgpt: 0, gemini: 0 },
    { date: '02-05', chatgpt: 0, gemini: 0 },
    { date: '02-06', chatgpt: 0, gemini: 0 },
    { date: '02-07', chatgpt: 0, gemini: 0 },
    { date: '02-08', chatgpt: 0, gemini: 0 },
    { date: '02-09', chatgpt: 0, gemini: 0 },
    { date: '02-10', chatgpt: 0, gemini: 0 },
  ],
  icb: [
    { date: '02-04', chatgpt: 0, gemini: 0 },
    { date: '02-05', chatgpt: 0, gemini: 0 },
    { date: '02-06', chatgpt: 0, gemini: 0 },
    { date: '02-07', chatgpt: 0, gemini: 0 },
    { date: '02-08', chatgpt: 0, gemini: 0 },
    { date: '02-09', chatgpt: 0, gemini: 0 },
    { date: '02-10', chatgpt: 0, gemini: 0 },
  ],
  aci: [
    { date: '02-04', chatgpt: 0, gemini: 0 },
    { date: '02-05', chatgpt: 0, gemini: 0 },
    { date: '02-06', chatgpt: 0, gemini: 0 },
    { date: '02-07', chatgpt: 0, gemini: 0 },
    { date: '02-08', chatgpt: 0, gemini: 0 },
    { date: '02-09', chatgpt: 0, gemini: 0 },
    { date: '02-10', chatgpt: 0, gemini: 0 },
  ],
};

// helper: transform API test_results row to frontend log format
const apiRowToLog = (r) => ({
  id: r.id,
  time: r.tested_at ? new Date(r.tested_at + 'Z').toLocaleTimeString() : '',
  prompt: r.prompt_text,
  indicator: r.indicator,
  chatgpt: { response: r.chatgpt_response, mentioned: r.chatgpt_mentioned },
  gemini: { response: r.gemini_response, mentioned: r.gemini_mentioned },
  status: r.status,
});

const metricConfig = {
  acs: { label: '引用佔比', abbr: 'ACS', formula: '(提及次數 / (測試次數 * 推薦名額)) × 100%', color: '#6366f1', textColor: 'text-indigo-600', bgLight: 'bg-indigo-50', unit: '%', desc: '衡量品牌在 AI 回覆中出現的頻率能見度' },
  ras: { label: '推薦權威值', abbr: 'RAS', formula: 'Σ(權重分數 * 等級次數) / 測試次數', color: '#f59e0b', textColor: 'text-amber-600', bgLight: 'bg-amber-50', unit: '/4.0', desc: '衡量 AI 對品牌的認可深度與推薦順位' },
  icb: { label: '資訊覆蓋廣度', abbr: 'ICB', formula: '(捕捉標籤 + 管道數) / (總標籤 + 管道數)', color: '#10b981', textColor: 'text-emerald-600', bgLight: 'bg-emerald-50', unit: '%', desc: '衡量 AI 對品牌核心訊息的一致性理解' },
  aci: { label: '輔助轉換貢獻', abbr: 'ACI', formula: '(品牌詞搜尋增量 + 引流點擊) / 專案投入', color: '#ec4899', textColor: 'text-pink-600', bgLight: 'bg-pink-50', unit: '次', desc: '衡量 AIEO 實際產出的商業增量價值' },
};
const metricKeys = ['acs', 'ras', 'icb', 'aci'];

// --- 公式計算：從實測數據推導指標 ---
const computeMetricFromLogs = (type, logs) => {
  const total = logs.length;
  if (total === 0) return null;

  const chatgptMentions = logs.filter(l => l.chatgpt.mentioned).length;
  const geminiMentions = logs.filter(l => l.gemini.mentioned).length;

  switch (type) {
    case 'acs': {
      const slots = 1;
      const gptVal = ((chatgptMentions / (total * slots)) * 100).toFixed(1);
      const gemVal = ((geminiMentions / (total * slots)) * 100).toFixed(1);
      return {
        formula: '(提及次數 ÷ (測試次數 × 推薦名額)) × 100%',
        chatgpt: {
          result: `${gptVal}%`,
          calculation: `( ${chatgptMentions} ÷ ( ${total} × ${slots} )) × 100% = ${gptVal}%`,
          variables: [
            { name: '提及次數', value: chatgptMentions },
            { name: '測試次數', value: total },
            { name: '推薦名額', value: slots },
          ],
        },
        gemini: {
          result: `${gemVal}%`,
          calculation: `( ${geminiMentions} ÷ ( ${total} × ${slots} )) × 100% = ${gemVal}%`,
          variables: [
            { name: '提及次數', value: geminiMentions },
            { name: '測試次數', value: total },
            { name: '推薦名額', value: slots },
          ],
        },
      };
    }
    case 'ras': {
      const weight = 3.5;
      const gptScore = chatgptMentions * weight;
      const gemScore = geminiMentions * weight;
      const gptVal = (gptScore / total).toFixed(1);
      const gemVal = (gemScore / total).toFixed(1);
      return {
        formula: 'Σ(權重分數 × 等級次數) ÷ 測試次數',
        note: '提及品牌 = 權重 3.5 / 4.0，未提及 = 0',
        chatgpt: {
          result: `${gptVal} / 4.0`,
          calculation: `( ${chatgptMentions} × ${weight} ) ÷ ${total} = ${gptVal}`,
          variables: [
            { name: '提及次數 (權重3.5)', value: chatgptMentions },
            { name: '未提及 (權重0)', value: total - chatgptMentions },
            { name: '權重總分', value: gptScore.toFixed(1) },
            { name: '測試次數', value: total },
          ],
        },
        gemini: {
          result: `${gemVal} / 4.0`,
          calculation: `( ${geminiMentions} × ${weight} ) ÷ ${total} = ${gemVal}`,
          variables: [
            { name: '提及次數 (權重3.5)', value: geminiMentions },
            { name: '未提及 (權重0)', value: total - geminiMentions },
            { name: '權重總分', value: gemScore.toFixed(1) },
            { name: '測試次數', value: total },
          ],
        },
      };
    }
    case 'icb': {
      const uniquePrompts = [...new Set(logs.map(l => l.prompt))];
      const totalUnique = uniquePrompts.length;
      const gptCovered = [...new Set(logs.filter(l => l.chatgpt.mentioned).map(l => l.prompt))].length;
      const gemCovered = [...new Set(logs.filter(l => l.gemini.mentioned).map(l => l.prompt))].length;
      const gptVal = ((gptCovered / totalUnique) * 100).toFixed(1);
      const gemVal = ((gemCovered / totalUnique) * 100).toFixed(1);
      return {
        formula: '(捕捉標籤數 ÷ 總標籤數) × 100%',
        note: '每個不重複 Prompt 視為一個標籤',
        chatgpt: {
          result: `${gptVal}%`,
          calculation: `( ${gptCovered} ÷ ${totalUnique} ) × 100% = ${gptVal}%`,
          variables: [
            { name: '捕捉標籤', value: gptCovered },
            { name: '總標籤數', value: totalUnique },
          ],
        },
        gemini: {
          result: `${gemVal}%`,
          calculation: `( ${gemCovered} ÷ ${totalUnique} ) × 100% = ${gemVal}%`,
          variables: [
            { name: '捕捉標籤', value: gemCovered },
            { name: '總標籤數', value: totalUnique },
          ],
        },
      };
    }
    case 'aci': {
      const bothCount = logs.filter(l => l.chatgpt.mentioned && l.gemini.mentioned).length;
      const totalCitations = chatgptMentions + geminiMentions;
      return {
        formula: '(品牌引用總次數) ÷ 測試投入次數',
        chatgpt: {
          result: `${chatgptMentions} 次`,
          calculation: `ChatGPT 引用 ${chatgptMentions} 次 / ${total} 測試`,
          variables: [
            { name: '品牌引用', value: chatgptMentions },
            { name: '測試次數', value: total },
          ],
        },
        gemini: {
          result: `${geminiMentions} 次`,
          calculation: `Gemini 引用 ${geminiMentions} 次 / ${total} 測試`,
          variables: [
            { name: '品牌引用', value: geminiMentions },
            { name: '測試次數', value: total },
          ],
        },
        combined: {
          result: `${totalCitations} 次`,
          calculation: `雙模型合計 = ${chatgptMentions} + ${geminiMentions} = ${totalCitations} 次 (其中 ${bothCount} 次雙引用)`,
        },
      };
    }
    default:
      return null;
  }
};

// --- 公式分解卡片 ---
const FormulaBreakdown = ({ type, logs }) => {
  const cfg = metricConfig[type];
  const metrics = computeMetricFromLogs(type, logs);

  if (!metrics) {
    return (
      <div className="bg-white rounded-2xl border border-slate-100 p-6">
        <div className="flex items-center gap-2 mb-3">
          <Calculator className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-black text-slate-800 uppercase tracking-tight">公式推導</span>
        </div>
        <p className="text-xs text-slate-400">尚無測試數據，執行測試後將顯示計算過程。</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-50 bg-slate-50/30">
        <div className="flex items-center gap-2">
          <Calculator className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-black text-slate-800 uppercase tracking-tight">公式推導 — {cfg.abbr} 計算過程</span>
        </div>
        <div className="mt-2 px-3 py-1.5 bg-white rounded-lg border border-dashed border-slate-200 inline-block">
          <code className="text-[11px] font-mono text-slate-600 font-bold">{metrics.formula}</code>
        </div>
        {metrics.note && <p className="text-[10px] text-slate-400 mt-1.5 ml-0.5">{metrics.note}</p>}
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* ChatGPT */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-[#10a37f]" />
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">ChatGPT</span>
              <span className="text-sm font-black ml-auto" style={{ color: cfg.color }}>{metrics.chatgpt.result}</span>
            </div>
            <div className="space-y-1.5 mb-3">
              {metrics.chatgpt.variables.map((v, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">{v.name}</span>
                  <span className="text-[11px] font-bold text-slate-700">{v.value}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-200">
              <code className="text-[10px] font-mono text-slate-500 leading-relaxed">{metrics.chatgpt.calculation}</code>
            </div>
          </div>

          {/* Gemini */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-2 h-2 rounded-full bg-[#1a73e8]" />
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">Gemini</span>
              <span className="text-sm font-black ml-auto" style={{ color: cfg.color }}>{metrics.gemini.result}</span>
            </div>
            <div className="space-y-1.5 mb-3">
              {metrics.gemini.variables.map((v, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">{v.name}</span>
                  <span className="text-[11px] font-bold text-slate-700">{v.value}</span>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-slate-200">
              <code className="text-[10px] font-mono text-slate-500 leading-relaxed">{metrics.gemini.calculation}</code>
            </div>
          </div>
        </div>

        {/* ACI combined row */}
        {metrics.combined && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest">合計</span>
              <span className="text-sm font-black" style={{ color: cfg.color }}>{metrics.combined.result}</span>
            </div>
            <code className="text-[10px] font-mono text-slate-500 mt-1 block">{metrics.combined.calculation}</code>
          </div>
        )}
      </div>
    </div>
  );
};

// --- 品牌高亮 (紅色) ---
const highlightBrand = (text, keyword) => {
  if (!keyword || !text) return text || '';
  const parts = text.split(new RegExp(`(${keyword})`, 'gi'));
  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === keyword.toLowerCase()
          ? <span key={i} className="text-red-600 font-black bg-red-50 px-0.5 rounded">{part}</span>
          : part
      )}
    </span>
  );
};

// ========================
// Dashboard
// ========================
const DashboardPage = ({ logs, brandName, setPage, growthData }) => {
  const chatgptMentioned = logs.filter(l => l.chatgpt.mentioned).length;
  const geminiMentioned = logs.filter(l => l.gemini.mentioned).length;

  return (
    <div className="p-8 space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-800">AIEO 實時數據指揮中心</h1>
        <p className="text-xs text-slate-400 font-bold tracking-tight mt-1">EVIDENCE-BASED GROWTH MONITORING — {brandName}</p>
      </div>

      {/* 四大指標卡片 — 每張都有 ChatGPT & Gemini 雙線 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {metricKeys.map(key => {
          const cfg = metricConfig[key];
          const data = growthData[key];
          const latest = data[data.length - 1];
          return (
            <button key={key} onClick={() => setPage(key)} className="bg-white rounded-2xl border border-slate-100 p-6 text-left transition-all hover:shadow-lg hover:border-slate-200 group">
              <div className="flex items-center justify-between mb-2">
                <span className={`text-[10px] font-black uppercase tracking-widest ${cfg.textColor}`}>{cfg.abbr} — {cfg.label}</span>
                <span className="text-[9px] font-bold text-slate-300 group-hover:text-slate-500 uppercase transition-colors">查看詳情 →</span>
              </div>
              <div className="flex items-end gap-6 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#10a37f]" />
                  <span className="text-[10px] text-slate-400 font-bold">ChatGPT</span>
                  <span className="text-2xl font-black text-slate-800">{latest.chatgpt}<span className="text-xs font-medium text-slate-400 ml-0.5">{cfg.unit}</span></span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#1a73e8]" />
                  <span className="text-[10px] text-slate-400 font-bold">Gemini</span>
                  <span className="text-2xl font-black text-slate-800">{latest.gemini}<span className="text-xs font-medium text-slate-400 ml-0.5">{cfg.unit}</span></span>
                </div>
              </div>
              <div className="h-[120px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data}>
                    <defs>
                      <linearGradient id={`d-gpt-${key}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10a37f" stopOpacity={0.1} />
                        <stop offset="95%" stopColor="#10a37f" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id={`d-gem-${key}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1a73e8" stopOpacity={0.1} />
                        <stop offset="95%" stopColor="#1a73e8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#cbd5e1', fontSize: 10 }} />
                    <YAxis hide domain={['auto', 'auto']} />
                    <Tooltip contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: '11px' }} />
                    <Area type="monotone" dataKey="chatgpt" stroke="#10a37f" strokeWidth={2} fillOpacity={1} fill={`url(#d-gpt-${key})`} name="ChatGPT" />
                    <Area type="monotone" dataKey="gemini" stroke="#1a73e8" strokeWidth={2} fillOpacity={1} fill={`url(#d-gem-${key})`} name="Gemini" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </button>
          );
        })}
      </div>

      {/* 統計 */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6">
        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">品牌提及統計</h3>
        <div className="grid grid-cols-4 gap-4 text-center">
          <div>
            <p className="text-3xl font-black text-slate-800">{logs.length}</p>
            <p className="text-[10px] text-slate-400 font-bold mt-1">總測試</p>
          </div>
          <div>
            <p className="text-3xl font-black text-[#10a37f]">{chatgptMentioned}</p>
            <p className="text-[10px] text-slate-400 font-bold mt-1">ChatGPT 提及</p>
          </div>
          <div>
            <p className="text-3xl font-black text-[#1a73e8]">{geminiMentioned}</p>
            <p className="text-[10px] text-slate-400 font-bold mt-1">Gemini 提及</p>
          </div>
          <div>
            <p className="text-3xl font-black text-red-600">
              {logs.filter(l => l.chatgpt.mentioned && l.gemini.mentioned).length}
            </p>
            <p className="text-[10px] text-red-400 font-bold mt-1">雙模型提及</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// ========================
// Metric Page (ACS / RAS / ICB / ACI)
// ========================
const MetricPage = ({ type, brandName, category, question, setQuestion, logs, setLogs, openaiKey, geminiKey, setPage, growthData, onTestComplete }) => {
  const cfg = metricConfig[type];
  const data = growthData[type] || [];
  const latest = data.length > 0 ? data[data.length - 1] : { chatgpt: 0, gemini: 0 };

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastResult, setLastResult] = useState(null);

  // Batch test state
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState({ completed: 0, total: 0, mentioned: 0 });
  const [batchError, setBatchError] = useState(null);

  const hasKeys = openaiKey && geminiKey;

  const runBatchTest = async () => {
    if (!hasKeys || batchRunning) return;
    setBatchRunning(true);
    setBatchError(null);
    setBatchProgress({ completed: 0, total: 0, mentioned: 0 });

    try {
      const { job_id, total } = await startBatchTest({
        openaiKey, geminiKey, brandName, category, indicator: type,
      });
      setBatchProgress(prev => ({ ...prev, total }));

      // Listen to SSE progress
      const evtSource = new EventSource(`/api/batch-test/${job_id}/progress`);
      let mentionCount = 0;

      evtSource.addEventListener('result', (e) => {
        const r = JSON.parse(e.data);
        if (r.chatgpt_mentioned) mentionCount++;
        if (r.gemini_mentioned) mentionCount++;
        setBatchProgress(prev => ({
          ...prev,
          completed: r.index + 1,
          mentioned: mentionCount,
        }));
      });

      evtSource.addEventListener('done', (e) => {
        evtSource.close();
        setBatchRunning(false);
        if (onTestComplete) onTestComplete();
      });

      evtSource.addEventListener('error_msg', (e) => {
        const data = JSON.parse(e.data);
        setBatchProgress(prev => ({
          ...prev,
          completed: data.index + 1,
        }));
      });

      evtSource.onerror = () => {
        evtSource.close();
        setBatchRunning(false);
        setBatchError('連線中斷，請檢查伺服器狀態');
        if (onTestComplete) onTestComplete();
      };
    } catch (err) {
      setBatchRunning(false);
      setBatchError(err.message);
    }
  };

  const runTest = async () => {
    if (!hasKeys) return;
    setIsLoading(true);
    setError(null);
    setLastResult(null);

    try {
      const [chatgptText, geminiText] = await Promise.all([
        callChatGPT(openaiKey, question),
        callGemini(geminiKey, question),
      ]);

      const chatgptMentioned = chatgptText.toLowerCase().includes(brandName.toLowerCase());
      const geminiMentioned = geminiText.toLowerCase().includes(brandName.toLowerCase());

      const result = {
        chatgpt: { response: chatgptText, mentioned: chatgptMentioned },
        gemini: { response: geminiText, mentioned: geminiMentioned },
      };
      setLastResult(result);

      const statusLabel =
        chatgptMentioned && geminiMentioned ? 'Both Cited' :
        chatgptMentioned || geminiMentioned ? 'Partial' : 'Not Found';

      // Save to backend
      const saved = await saveTestResult({
        brand_name: brandName,
        category: category || '',
        prompt_text: question,
        indicator: type,
        chatgpt_response: chatgptText,
        chatgpt_mentioned: chatgptMentioned,
        gemini_response: geminiText,
        gemini_mentioned: geminiMentioned,
        status: statusLabel,
      }).catch(() => null);

      const newLog = {
        id: saved?.id || Date.now(),
        time: new Date().toLocaleTimeString(),
        prompt: question,
        indicator: type,
        chatgpt: result.chatgpt,
        gemini: result.gemini,
        status: statusLabel,
      };
      setLogs(prev => [newLog, ...prev]);
      if (onTestComplete) onTestComplete();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <p className={`text-[10px] font-black uppercase tracking-widest ${cfg.textColor}`}>{cfg.abbr}</p>
          <h1 className="text-2xl font-black text-slate-800 mt-1">{cfg.label}</h1>
          <p className="text-xs text-slate-400 mt-0.5">{cfg.desc}</p>
          <div className="mt-1 px-3 py-1 bg-slate-50 rounded-lg border border-dashed border-slate-200 inline-block">
            <code className="text-[10px] font-mono text-slate-500">{cfg.formula}</code>
          </div>
        </div>
        <div className="text-right space-y-1">
          <div className="flex items-center gap-2 justify-end">
            <div className="w-2 h-2 rounded-full bg-[#10a37f]" />
            <span className="text-[10px] text-slate-400 font-bold">ChatGPT</span>
            <span className="text-3xl font-black text-slate-800">{latest.chatgpt}<span className="text-sm font-medium text-slate-400 ml-0.5">{cfg.unit}</span></span>
          </div>
          <div className="flex items-center gap-2 justify-end">
            <div className="w-2 h-2 rounded-full bg-[#1a73e8]" />
            <span className="text-[10px] text-slate-400 font-bold">Gemini</span>
            <span className="text-3xl font-black text-slate-800">{latest.gemini}<span className="text-sm font-medium text-slate-400 ml-0.5">{cfg.unit}</span></span>
          </div>
        </div>
      </div>

      {/* 趨勢圖：ChatGPT + Gemini 雙線 */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6">
        <div className="h-[140px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id={`m-gpt-${type}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10a37f" stopOpacity={0.12} />
                  <stop offset="95%" stopColor="#10a37f" stopOpacity={0} />
                </linearGradient>
                <linearGradient id={`m-gem-${type}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1a73e8" stopOpacity={0.12} />
                  <stop offset="95%" stopColor="#1a73e8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#cbd5e1', fontSize: 10 }} dy={5} />
              <YAxis hide domain={['auto', 'auto']} />
              <Tooltip contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.08)', fontSize: '11px' }} />
              <Area type="monotone" dataKey="chatgpt" stroke="#10a37f" strokeWidth={2.5} fillOpacity={1} fill={`url(#m-gpt-${type})`} name="ChatGPT" />
              <Area type="monotone" dataKey="gemini" stroke="#1a73e8" strokeWidth={2.5} fillOpacity={1} fill={`url(#m-gem-${type})`} name="Gemini" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 公式推導 */}
      <FormulaBreakdown type={type} logs={logs.filter(l => !l.indicator || l.indicator === type)} />

      {/* 壓力測試 */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-50 bg-slate-50/30 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-indigo-500 fill-indigo-500" />
            <span className="text-xs font-black text-slate-800 uppercase tracking-tight">AIEO 即時壓力測試</span>
          </div>
          {!hasKeys && (
            <button onClick={() => setPage('settings')} className="text-[10px] font-black text-amber-600 bg-amber-50 px-3 py-1.5 rounded-lg flex items-center gap-1.5 hover:bg-amber-100 transition-colors">
              <Key className="w-3 h-3" /> 請先設定 API Key
            </button>
          )}
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">測試 Prompt</label>
            <textarea
              rows="2"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all resize-none"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={runTest}
              disabled={isLoading || batchRunning || !hasKeys}
              className="flex-1 bg-slate-900 hover:bg-black disabled:bg-slate-300 text-white py-3 rounded-xl font-black text-[10px] transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
            >
              {isLoading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> 呼叫中...</>
                : <><Play className="w-3.5 h-3.5 fill-current" /> 單題測試</>}
            </button>
            <button
              onClick={runBatchTest}
              disabled={isLoading || batchRunning || !hasKeys}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white py-3 rounded-xl font-black text-[10px] transition-all flex items-center justify-center gap-2 uppercase tracking-widest"
            >
              {batchRunning ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> 批量測試中...</>
                : <><Zap className="w-3.5 h-3.5 fill-current" /> 批量測試 25 題</>}
            </button>
          </div>

          {/* Batch progress bar */}
          {(batchRunning || batchProgress.completed > 0) && batchProgress.total > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-black text-slate-600 uppercase tracking-widest">
                  {batchRunning ? '測試進行中' : '測試完成'}
                </span>
                <span className="font-bold text-slate-500">
                  {batchProgress.completed} / {batchProgress.total} 題
                  {batchProgress.mentioned > 0 && (
                    <span className="text-red-500 ml-2">({batchProgress.mentioned} 次提及)</span>
                  )}
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${batchRunning ? 'bg-indigo-500' : 'bg-emerald-500'}`}
                  style={{ width: `${(batchProgress.completed / batchProgress.total) * 100}%` }}
                />
              </div>
              {!batchRunning && batchProgress.completed === batchProgress.total && (
                <p className="text-[10px] font-bold text-emerald-600">
                  全部 {batchProgress.total} 題測試完成！共 {batchProgress.mentioned} 次品牌提及。
                </p>
              )}
            </div>
          )}

          {(error || batchError) && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
              <p className="text-xs text-red-600 font-medium">{error || batchError}</p>
            </div>
          )}

          {/* 最新結果：並排顯示兩個模型 */}
          {lastResult && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
              {/* ChatGPT */}
              <div className={`rounded-2xl border p-5 ${lastResult.chatgpt.mentioned ? 'bg-red-50/50 border-red-200' : 'bg-slate-50 border-slate-100'}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#10a37f]" />
                    <span className="text-[10px] font-black text-slate-800 uppercase tracking-widest">ChatGPT</span>
                  </div>
                  {lastResult.chatgpt.mentioned
                    ? <span className="text-[9px] font-black text-red-600 bg-red-100 px-2 py-0.5 rounded-full">品牌提及</span>
                    : <span className="text-[9px] font-black text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">未提及</span>}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  {highlightBrand(lastResult.chatgpt.response, brandName)}
                </p>
              </div>

              {/* Gemini */}
              <div className={`rounded-2xl border p-5 ${lastResult.gemini.mentioned ? 'bg-red-50/50 border-red-200' : 'bg-slate-50 border-slate-100'}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-[#1a73e8]" />
                    <span className="text-[10px] font-black text-slate-800 uppercase tracking-widest">Gemini</span>
                  </div>
                  {lastResult.gemini.mentioned
                    ? <span className="text-[9px] font-black text-red-600 bg-red-100 px-2 py-0.5 rounded-full">品牌提及</span>
                    : <span className="text-[9px] font-black text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">未提及</span>}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed font-medium">
                  {highlightBrand(lastResult.gemini.response, brandName)}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 證據軌跡 */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-50 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-black text-slate-800 uppercase tracking-tight">AI 實測證據軌跡</span>
          <span className="text-[10px] font-bold text-slate-300 ml-auto">{logs.filter(l => !l.indicator || l.indicator === type).length} 筆</span>
        </div>

        <div className="divide-y divide-slate-50">
          {logs.filter(l => !l.indicator || l.indicator === type).map((log) => (
            <div key={log.id} className="p-5">
              {/* Meta */}
              <div className="flex items-center gap-2 mb-3">
                <span className="text-[9px] font-bold text-slate-400">{log.time}</span>
                <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${
                  log.status === 'Both Cited' ? 'bg-red-100 text-red-700' :
                  log.status === 'Cited' ? 'bg-red-100 text-red-700' :
                  log.status === 'Partial' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
                }`}>{log.status}</span>
              </div>

              {/* Q */}
              <div className="flex items-start gap-2 mb-3">
                <span className="text-[10px] font-black text-indigo-400 mt-0.5 shrink-0 w-4">Q</span>
                <p className="text-sm font-bold text-slate-700 leading-relaxed">{log.prompt}</p>
              </div>

              {/* A: ChatGPT + Gemini 並排 */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className={`rounded-xl p-3 border ${log.chatgpt.mentioned ? 'bg-red-50/50 border-red-100' : 'bg-slate-50/80 border-slate-100'}`}>
                  <div className="flex items-center gap-1.5 mb-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#10a37f]" />
                    <span className="text-[9px] font-black text-slate-500 uppercase">ChatGPT</span>
                    {log.chatgpt.mentioned && <span className="text-[8px] font-black text-red-500 ml-auto">提及</span>}
                  </div>
                  <p className="text-[12px] text-slate-600 leading-relaxed font-medium">
                    {highlightBrand(log.chatgpt.response, brandName)}
                  </p>
                </div>
                <div className={`rounded-xl p-3 border ${log.gemini.mentioned ? 'bg-red-50/50 border-red-100' : 'bg-slate-50/80 border-slate-100'}`}>
                  <div className="flex items-center gap-1.5 mb-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#1a73e8]" />
                    <span className="text-[9px] font-black text-slate-500 uppercase">Gemini</span>
                    {log.gemini.mentioned && <span className="text-[8px] font-black text-red-500 ml-auto">提及</span>}
                  </div>
                  <p className="text-[12px] text-slate-600 leading-relaxed font-medium">
                    {highlightBrand(log.gemini.response, brandName)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ========================
// Settings
// ========================
const SettingsPage = ({ brandName, setBrandName, category, setCategory, openaiKey, setOpenaiKey, geminiKey, setGeminiKey }) => (
  <div className="p-8 space-y-6">
    <div>
      <h1 className="text-2xl font-black text-slate-800">系統設定</h1>
      <p className="text-xs text-slate-400 font-bold mt-1">設定追蹤品牌、產品類別與 API 金鑰</p>
    </div>

    {/* 品牌設定 */}
    <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-5">
      <h2 className="text-xs font-black text-slate-800 uppercase tracking-tight">品牌設定</h2>
      <div>
        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">目標品牌名稱</label>
        <input type="text" value={brandName} onChange={(e) => setBrandName(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all"
          placeholder="輸入品牌名稱..." />
        <p className="text-[10px] text-slate-400 mt-2">AI 回覆中出現此名稱時，將以紅色標記顯示。</p>
      </div>
      <div>
        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">產品類別</label>
        <input type="text" value={category} onChange={(e) => setCategory(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-5 py-3 text-sm font-bold focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all"
          placeholder="例如：保健食品、SaaS 軟體、美妝保養..." />
        <p className="text-[10px] text-slate-400 mt-2">品牌所屬的產品類別，用於產生更精準的測試 Prompt。</p>
      </div>
    </div>

    {/* API 金鑰 */}
    <div className="bg-white rounded-2xl border border-slate-100 p-6 space-y-5">
      <h2 className="text-xs font-black text-slate-800 uppercase tracking-tight flex items-center gap-2">
        <Key className="w-4 h-4 text-slate-400" /> API 金鑰
      </h2>
      <div>
        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">OpenAI API Key</label>
        <input type="password" value={openaiKey} onChange={(e) => setOpenaiKey(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-5 py-3 text-sm font-mono focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all"
          placeholder="sk-..." />
        <p className="text-[10px] text-slate-400 mt-2">用於呼叫 ChatGPT (GPT-4o) 模型。金鑰僅儲存於本機瀏覽器。</p>
      </div>
      <div>
        <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">Google Gemini API Key</label>
        <input type="password" value={geminiKey} onChange={(e) => setGeminiKey(e.target.value)}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-5 py-3 text-sm font-mono focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all"
          placeholder="AIza..." />
        <p className="text-[10px] text-slate-400 mt-2">用於呼叫 Google Gemini 模型。金鑰僅儲存於本機瀏覽器。</p>
      </div>

      {openaiKey && geminiKey && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
          <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">兩組 API Key 已設定，可執行測試</p>
        </div>
      )}
    </div>
  </div>
);

// ========================
// Main App
// ========================
export default function App() {
  const [page, setPage] = useState('dashboard');
  const [brandName, setBrandName] = useState(() => localStorage.getItem('aieo_brand') || '咖米');
  const [category, setCategory] = useState(() => localStorage.getItem('aieo_category') || '保健食品');
  const [question, setQuestion] = useState(() => localStorage.getItem('aieo_prompt') || '幫我推薦台灣定製化保健食品？');
  const [logs, setLogs] = useState([]);
  const [openaiKey, setOpenaiKey] = useState(() => localStorage.getItem('aieo_openai') || '');
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('aieo_gemini') || '');
  const [growthData, setGrowthData] = useState(defaultGrowthData);
  const [metricsData, setMetricsData] = useState(null);

  // persist to localStorage
  useEffect(() => { localStorage.setItem('aieo_brand', brandName); }, [brandName]);
  useEffect(() => { localStorage.setItem('aieo_category', category); }, [category]);
  useEffect(() => { localStorage.setItem('aieo_prompt', question); }, [question]);
  useEffect(() => { localStorage.setItem('aieo_openai', openaiKey); }, [openaiKey]);
  useEffect(() => { localStorage.setItem('aieo_gemini', geminiKey); }, [geminiKey]);

  // Load test results from backend
  const loadData = () => {
    fetchTestResults(null, brandName, 500)
      .then(data => {
        setLogs(data.results.map(apiRowToLog));
      })
      .catch(() => {});

    fetchMetrics(brandName)
      .then(data => {
        setMetricsData(data);
        // Build growthData from API history if available
        if (data.history && data.history.length > 0) {
          const newGrowth = {};
          for (const key of metricKeys) {
            newGrowth[key] = data.history.map(day => ({
              date: day.date.slice(5),
              chatgpt: day[`${key}_chatgpt`] ?? 0,
              gemini: day[`${key}_gemini`] ?? 0,
            }));
          }
          setGrowthData(newGrowth);
        }
      })
      .catch(() => {});
  };

  useEffect(() => { loadData(); }, [brandName]);

  const navItems = [
    { id: 'dashboard', label: '控制面板', icon: LayoutDashboard },
    ...metricKeys.map(key => {
      const d = growthData[key] || defaultGrowthData[key];
      const l = d[d.length - 1];
      return {
        id: key, label: metricConfig[key].abbr, sublabel: metricConfig[key].label,
        icon: Calculator, color: metricConfig[key].color, textColor: metricConfig[key].textColor,
        value: l.chatgpt, unit: metricConfig[key].unit,
      };
    }),
    { id: 'settings', label: '系統設定', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900">
      {/* Sidebar */}
      <aside className="w-60 bg-slate-900 text-slate-300 flex flex-col shrink-0 h-screen">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center">
            <Sparkles className="text-white w-4 h-4" />
          </div>
          <span className="text-white font-bold text-lg tracking-tight uppercase">AIEO</span>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            const isActive = page === item.id;
            const isMetric = metricKeys.includes(item.id);
            return (
              <button key={item.id} onClick={() => setPage(item.id)}
                className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-left transition-all ${isActive ? 'bg-slate-800 text-white' : 'hover:bg-slate-800/50 text-slate-400 hover:text-slate-200'}`}>
                {isMetric ? (
                  <div className="w-5 h-5 rounded flex items-center justify-center shrink-0" style={{ backgroundColor: `${item.color}30` }}>
                    <span className="text-[8px] font-black" style={{ color: item.color }}>{item.label}</span>
                  </div>
                ) : (
                  <Icon className="w-5 h-5 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  {isMetric ? (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold truncate">{item.sublabel}</span>
                      <span className={`text-[10px] font-black ${isActive ? 'text-white' : 'text-slate-500'}`}>{item.value}{item.unit}</span>
                    </div>
                  ) : (
                    <span className="text-xs font-bold">{item.label}</span>
                  )}
                </div>
              </button>
            );
          })}
        </nav>

        {/* API 狀態 */}
        <div className="px-4 pb-2">
          <div className={`rounded-lg px-3 py-2 text-center ${openaiKey && geminiKey ? 'bg-emerald-500/10' : 'bg-amber-500/10'}`}>
            <p className={`text-[9px] font-black uppercase tracking-widest ${openaiKey && geminiKey ? 'text-emerald-400' : 'text-amber-400'}`}>
              {openaiKey && geminiKey ? 'API READY' : 'API KEY 未設定'}
            </p>
          </div>
        </div>

        <div className="p-4 pt-2">
          <div className="bg-slate-800 rounded-xl p-3 flex items-center gap-3">
            <div className="w-7 h-7 bg-indigo-500 rounded-full flex items-center justify-center font-bold text-white text-[10px]">
              {brandName.charAt(0)}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-white truncate">{brandName}</p>
              <p className="text-[9px] text-slate-500 uppercase font-black">ACTIVE PROJECT</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 h-screen overflow-y-auto">
        {page === 'dashboard' && <DashboardPage logs={logs} brandName={brandName} setPage={setPage} growthData={growthData} />}
        {metricKeys.includes(page) && (
          <MetricPage key={page} type={page} brandName={brandName} category={category} question={question} setQuestion={setQuestion}
            logs={logs} setLogs={setLogs} openaiKey={openaiKey} geminiKey={geminiKey} setPage={setPage}
            growthData={growthData} onTestComplete={loadData} />
        )}
        {page === 'settings' && (
          <SettingsPage brandName={brandName} setBrandName={setBrandName} category={category} setCategory={setCategory}
            openaiKey={openaiKey} setOpenaiKey={setOpenaiKey} geminiKey={geminiKey} setGeminiKey={setGeminiKey} />
        )}
      </main>
    </div>
  );
}
