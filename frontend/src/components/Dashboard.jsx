import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, Trash2, Upload, LogOut, Edit3, Check, X, AlertTriangle, 
  TrendingUp, Tag, FileText, Sparkles, ShieldAlert, Award, 
  FileSpreadsheet, ArrowRight, User, Wallet, BarChart3, Home, Sun, Moon
} from 'lucide-react';
import { 
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip as ChartTooltip, 
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts';

const API_BASE_URL = 'http://localhost:8000/api';

const CATEGORIES = ['Food', 'Rent', 'Entertainment', 'Utilities', 'Shopping', 'Travel', 'Others'];

const COLORS = [
  '#8b5cf6', // Violet
  '#3b82f6', // Blue
  '#bef264', // Lime Green
  '#38bdf8', // Light Blue
  '#ec4899', // Pink
  '#64748b', // Slate Gray
  '#14b8a6'  // Teal
];

export default function Dashboard({ token, email, onLogout, darkMode, toggleTheme }) {
  const [summary, setSummary] = useState(null);
  const [insightsData, setInsightsData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('Overview');
  
  // Manual form state
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState(false);

  // Budget state
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [newBudget, setNewBudget] = useState('');

  // CSV upload state
  const [csvFile, setCsvFile] = useState(null);
  const [csvUploadResult, setCsvUploadResult] = useState(null);
  const [csvUploading, setCsvUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Transaction filter state
  const [filterText, setFilterText] = useState('');
  const [filterCategory, setFilterCategory] = useState('All');

  const fetchAllData = async () => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      const [resSummary, resInsights, resTransactions] = await Promise.all([
        fetch(`${API_BASE_URL}/insights/summary`, { headers }),
        fetch(`${API_BASE_URL}/insights/smart`, { headers }),
        fetch(`${API_BASE_URL}/transactions/`, { headers })
      ]);

      if (!resSummary.ok || !resInsights.ok || !resTransactions.ok) {
        throw new Error('Failed to load data.');
      }

      const summaryData = await resSummary.json();
      const insightsVal = await resInsights.json();
      const transactionsVal = await resTransactions.json();

      setSummary(summaryData);
      setInsightsData(insightsVal);
      setTransactions(transactionsVal);
      setNewBudget(summaryData.monthly_budget.toString());
    } catch (err) {
      console.error(err);
      onLogout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [token]);

  const handleAddTransaction = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess(false);

    if (!date || !description || !amount || !category) {
      setFormError('Please fill out all fields.');
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/transactions/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          date,
          description,
          amount: parseFloat(amount),
          category
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || 'Failed to add transaction');
      }

      setDescription('');
      setAmount('');
      setFormSuccess(true);
      setTimeout(() => setFormSuccess(false), 3000);
      fetchAllData();
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleDeleteTransaction = async (id) => {
    if (!confirm('Are you sure you want to delete this transaction?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/transactions/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) {
        throw new Error('Failed to delete transaction');
      }

      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveBudget = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/transactions/budget`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ monthly_budget: parseFloat(newBudget) })
      });

      if (!response.ok) {
        throw new Error('Failed to update budget');
      }

      setIsEditingBudget(false);
      fetchAllData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCsvUpload = async (e) => {
    e.preventDefault();
    if (!csvFile) return;

    setCsvUploading(true);
    setCsvUploadResult(null);

    const formData = new FormData();
    formData.append('file', csvFile);

    try {
      const response = await fetch(`${API_BASE_URL}/transactions/upload-csv`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || 'Failed to upload CSV');
      }

      setCsvUploadResult(data);
      setCsvFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchAllData();
    } catch (err) {
      setCsvUploadResult({ error: err.message });
    } finally {
      setCsvUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen mesh-gradient text-slate-900 dark:text-slate-100">
        <span className="w-12 h-12 border-4 border-primary-500/20 border-t-primary-600 rounded-full animate-spin mb-4" />
        <h2 className="text-xl font-medium text-slate-600 dark:text-slate-300">Loading SmartSpend Insights...</h2>
      </div>
    );
  }

  const spentPct = summary && summary.monthly_budget > 0 
    ? (summary.total_spent / summary.monthly_budget) * 100 
    : 0;

  const filteredTransactions = transactions.filter(tx => {
    const matchesText = tx.description.toLowerCase().includes(filterText.toLowerCase()) || 
                        tx.category.toLowerCase().includes(filterText.toLowerCase());
    const matchesCat = filterCategory === 'All' || tx.category.toLowerCase() === filterCategory.toLowerCase();
    return matchesText && matchesCat;
  });

  // Recharts theme variables
  const gridStroke = darkMode ? '#1e293b' : '#f1f5f9';
  const axisStroke = darkMode ? '#475569' : '#94a3b8';
  const chartBarColor = darkMode ? '#a78bfa' : '#0f172a'; // violet vs dark slate
  const chartActiveBarColor = darkMode ? '#bef264' : '#bef264'; // lime green remains constant

  return (
    <div className="flex min-h-screen bg-[#f8fafc] dark:bg-[#020617] text-slate-800 dark:text-slate-200 transition-colors duration-300">
      
      {/* 1. LEFT SIDEBAR (Always dark slate for mockup contrast) */}
      <aside className="w-20 hidden md:flex flex-col items-center py-8 justify-between bg-[#070b14] text-slate-400 shrink-0 h-screen sticky top-0 rounded-r-[2rem] shadow-xl z-30">
        <div className="flex flex-col items-center space-y-8 w-full">
          {/* Top Logo */}
          <div className="p-3 bg-gradient-to-tr from-primary-600 to-emerald-500 rounded-2xl shadow-lg shadow-primary-500/20 animate-float text-white">
            <Wallet className="h-6 w-6" />
          </div>

          {/* Navigation group */}
          <div className="flex flex-col items-center space-y-5 w-full px-2">
            <button 
              onClick={() => setActiveTab('Overview')}
              className={`p-3 rounded-2xl transition-all relative group ${
                activeTab === 'Overview' ? 'bg-slate-800 text-white shadow-md' : 'hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              <Home className="h-5 w-5" />
              <span className="absolute left-full ml-3 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-nowrap shadow-md">
                Overview
              </span>
            </button>
            <button 
              onClick={() => setActiveTab('Add Transaction')}
              className={`p-3 rounded-2xl transition-all relative group ${
                activeTab === 'Add Transaction' ? 'bg-slate-800 text-white shadow-md' : 'hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              <Plus className="h-5 w-5" />
              <span className="absolute left-full ml-3 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-nowrap shadow-md">
                Add Transaction
              </span>
            </button>
            <button 
              onClick={() => setActiveTab('Import CSV')}
              className={`p-3 rounded-2xl transition-all relative group ${
                activeTab === 'Import CSV' ? 'bg-slate-800 text-white shadow-md' : 'hover:bg-slate-900 hover:text-slate-200'
              }`}
            >
              <FileSpreadsheet className="h-5 w-5" />
              <span className="absolute left-full ml-3 px-2.5 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-nowrap shadow-md">
                Import CSV
              </span>
            </button>
          </div>
        </div>

        {/* Profile / Theme Toggle / Logout bottom area */}
        <div className="flex flex-col items-center space-y-5 w-full">
          {/* Theme Switcher Button */}
          <button 
            onClick={toggleTheme}
            className="p-3 rounded-2xl bg-slate-900/60 hover:bg-slate-800 text-slate-400 hover:text-white transition-all"
            title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {darkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5 text-primary-400" />}
          </button>
          
          <button 
            onClick={onLogout}
            className="p-3 rounded-2xl bg-slate-900/60 hover:bg-red-950/40 text-slate-500 hover:text-red-400 border border-slate-800/20 transition-all"
            title="Log Out"
          >
            <LogOut className="h-5 w-5" />
          </button>
          
          <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-primary-400 font-bold text-xs" title={email}>
            {email.slice(0, 2).toUpperCase()}
          </div>
        </div>
      </aside>

      {/* 2. MAIN CONTENT AREA */}
      <main className="flex-grow min-h-screen overflow-y-auto px-4 sm:px-8 py-8 flex flex-col space-y-8 mesh-gradient">
        
        {/* Mobile Navbar Header */}
        <div className="md:hidden flex justify-between items-center bg-[#070b14] text-white p-4 rounded-3xl shadow-lg">
          <div className="flex items-center space-x-2">
            <Wallet className="h-5 w-5 text-primary-400" />
            <span className="font-extrabold text-sm tracking-tight">SmartSpend</span>
          </div>
          <div className="flex items-center space-x-3">
            <button 
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-900 text-slate-400"
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-primary-400" />}
            </button>
            <button 
              onClick={onLogout} 
              className="p-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Top Notification Banner */}
        {insightsData?.exceeds_budget && (
          <div className="p-4 bg-red-50 dark:bg-red-950/10 border border-red-100 dark:border-red-900/20 text-red-700 dark:text-red-400 rounded-[1.5rem] flex items-center space-x-3.5 shadow-sm">
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-500 dark:text-red-400 animate-pulse" />
            <div>
              <p className="font-bold text-xs">Over-Budget Warning</p>
              <p className="text-[11px] text-red-600 dark:text-red-300 mt-0.5">Your monthly spending of ₹{summary?.total_spent.toFixed(2)} has exceeded your threshold limit of ₹{summary?.monthly_budget.toFixed(2)}!</p>
            </div>
          </div>
        )}

        {/* Layout Columns */}
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          
          {/* Main Panel Area */}
          <div className="flex-grow w-full lg:max-w-5xl space-y-8">
            
            {/* Header Title Grid */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                  Analyzing Your <span className="inline-flex items-center px-3 py-1 rounded-full bg-violet-100 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 text-xs font-semibold mx-1 border border-violet-200 dark:border-violet-850">Finance</span>
                  <br />and <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#f4fca3] dark:bg-lime-950/20 text-slate-800 dark:text-lime-300 text-xs font-semibold mx-1 border border-[#e2ea8d] dark:border-lime-900/30 shadow-sm">Spending Insights</span>
                </h1>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 font-medium">Visualizing transactions, predictions, and budget alert matrices</p>
              </div>

              {/* Horizontal Pill Navigation */}
              <div className="flex bg-slate-100 dark:bg-slate-900 p-1.5 rounded-full border border-slate-200/60 dark:border-slate-800 shadow-inner">
                {['Overview', 'Add Transaction', 'Import CSV'].map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all ${
                      activeTab === tab 
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 shadow-md' 
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800/30'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Overview View */}
            {activeTab === 'Overview' && (
              <>
                {/* 3. METRICS GRID - Colored Blocks */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                  
                  {/* Spent Block (Lavender bg) */}
                  <div className="bg-[#f6f2fe] dark:bg-violet-950/10 border border-violet-100 dark:border-violet-900/20 p-6 rounded-[2rem] relative overflow-hidden shadow-sm">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-violet-600/5 rounded-full blur-2xl" />
                    <p className="text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">Total Spent</p>
                    <h3 className="text-3xl font-black text-slate-900 dark:text-white mt-2 animate-pulse-once">
                      ₹{summary?.total_spent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </h3>
                    <div className="mt-4 flex items-center text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="px-2 py-0.5 bg-violet-200/50 dark:bg-violet-900/40 rounded-full font-bold text-violet-800 dark:text-violet-300 mr-2">Current Month</span>
                      <span>Updated live</span>
                    </div>
                  </div>

                  {/* Budget Block (Lime Green bg) */}
                  <div className="bg-[#f5fcd4] dark:bg-lime-950/10 border border-[#e2ea8d] dark:border-lime-900/20 p-6 rounded-[2rem] relative overflow-hidden shadow-sm flex flex-col justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700 dark:text-lime-400">Monthly Budget</p>
                      {isEditingBudget ? (
                        <div className="flex items-center space-x-1.5 mt-2">
                          <input
                            type="number"
                            value={newBudget}
                            onChange={(e) => setNewBudget(e.target.value)}
                            className="w-24 px-2 py-1 bg-white dark:bg-slate-900 border border-slate-350 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-bold focus:outline-none focus:border-slate-500 text-xs"
                          />
                          <button onClick={handleSaveBudget} className="p-1 bg-slate-900 dark:bg-slate-100 rounded-lg text-white dark:text-slate-950">
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => { setIsEditingBudget(false); setNewBudget(summary?.monthly_budget.toString() || '0'); }} className="p-1 bg-slate-200 dark:bg-slate-800 rounded-lg text-slate-600 dark:text-slate-400">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-baseline justify-between mt-2">
                          <h3 className="text-3xl font-black text-slate-900 dark:text-white">
                            ₹{summary?.monthly_budget.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                          </h3>
                          <button 
                            onClick={() => setIsEditingBudget(true)}
                            className="p-1 bg-white/60 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-lg transition-colors border border-slate-300/40 dark:border-slate-850"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between text-[10px] text-slate-650 dark:text-slate-300 font-bold mb-1">
                        <span>Used</span>
                        <span>{spentPct.toFixed(0)}%</span>
                      </div>
                      <div className="w-full bg-slate-900/10 dark:bg-white/10 rounded-full h-1 overflow-hidden">
                        <div 
                          className="h-full rounded-full bg-slate-900 dark:bg-lime-400"
                          style={{ width: `${Math.min(spentPct, 100)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Projected Block (Black/Slate bg) */}
                  <div className="bg-[#090d16] dark:bg-slate-900/40 border dark:border-slate-800/60 p-6 rounded-[2rem] relative overflow-hidden shadow-xl text-white flex flex-col justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-450 dark:text-slate-400">Projection Rate</p>
                      <h3 className="text-3xl font-black text-white mt-2">
                        ₹{insightsData?.projected_spend ? insightsData.projected_spend.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : '0'}
                      </h3>
                    </div>

                    <button 
                      onClick={() => alert("SmartSpend recommends reviewing food delivery charges and setting small budget targets in high-expense slots.")}
                      className="w-full mt-4 py-2 px-3 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-200 border dark:border-slate-800 font-bold text-xs rounded-xl hover:bg-slate-100 dark:hover:bg-slate-850 transition-colors flex items-center justify-center space-x-1"
                    >
                      <span>Curb Spending</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                </div>

                {/* 4. STATISTICS CHARTS ROW */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  {/* Monthly Trend rounded BarChart */}
                  <div className="glass-panel p-6 rounded-[2rem] md:col-span-2 flex flex-col">
                    <h4 className="text-sm font-bold text-slate-850 dark:text-white mb-6 flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <BarChart3 className="h-4.5 w-4.5 text-primary-600 dark:text-primary-450" />
                        <span>Monthly Spending Trends</span>
                      </div>
                      <span className="text-[10px] px-2.5 py-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-full font-bold text-slate-500 dark:text-slate-400">2026 Records</span>
                    </h4>

                    <div className="h-56 w-full">
                      {summary?.monthly_trends && summary.monthly_trends.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={summary.monthly_trends} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                            <XAxis dataKey="month" stroke={axisStroke} style={{ fontSize: '10px', fontWeight: 'bold' }} tickLine={false} axisLine={false} />
                            <YAxis stroke={axisStroke} style={{ fontSize: '10px', fontWeight: 'bold' }} tickLine={false} axisLine={false} />
                            <ChartTooltip 
                              contentStyle={{ background: darkMode ? '#0f172a' : '#ffffff', border: darkMode ? '1px solid #1e293b' : '1px solid #e2e8f0', color: darkMode ? '#ffffff' : '#0f172a', borderRadius: '12px', fontSize: '11px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)' }}
                              formatter={(value) => [`₹${value.toFixed(2)}`, 'Total Spent']}
                            />
                            <Bar dataKey="amount" fill={chartBarColor} radius={[6, 6, 0, 0]} barSize={28}>
                              {summary.monthly_trends.map((entry, index) => (
                                <Cell 
                                  key={`cell-${index}`} 
                                  fill={index === summary.monthly_trends.length - 1 ? chartActiveBarColor : chartBarColor} 
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="h-full flex items-center justify-center text-slate-400 dark:text-slate-500 text-xs">
                          No trend data available
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Category Pie Chart */}
                  <div className="glass-panel p-6 rounded-[2rem] flex flex-col justify-between">
                    <div>
                      <h4 className="text-sm font-bold text-slate-850 dark:text-white flex items-center">
                        <Tag className="h-4.5 w-4.5 mr-2 text-primary-600 dark:text-primary-450" />
                        Category Shares
                      </h4>
                      <p className="text-[10px] text-slate-400 dark:text-slate-555 mt-1">Current Month allocations</p>
                    </div>

                    <div className="h-36 relative flex-grow my-4">
                      {summary?.category_breakdown && summary.category_breakdown.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={summary.category_breakdown}
                              cx="50%"
                              cy="50%"
                              innerRadius={38}
                              outerRadius={55}
                              paddingAngle={3}
                              dataKey="amount"
                              nameKey="category"
                            >
                              {summary.category_breakdown.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <ChartTooltip 
                              contentStyle={{ background: darkMode ? '#0f172a' : '#ffffff', border: darkMode ? '1px solid #1e293b' : '1px solid #e2e8f0', color: darkMode ? '#ffffff' : '#0f172a', borderRadius: '12px', fontSize: '11px' }}
                              formatter={(value) => [`₹${value.toFixed(2)}`, 'Spent']}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-450 dark:text-slate-500 text-xs">
                          No transactions logged
                        </div>
                      )}
                    </div>

                    {summary?.category_breakdown && summary.category_breakdown.length > 0 && (
                      <div className="grid grid-cols-2 gap-1.5 text-[9px] font-bold">
                        {summary.category_breakdown.slice(0, 4).map((item, idx) => (
                          <div key={item.category} className="flex items-center space-x-1.5 truncate">
                            <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                            <span className="truncate text-slate-600 dark:text-slate-400">{item.category} ({item.percentage}%)</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>

                {/* 5. TRANSACTION HISTORY TABLE */}
                <div className="glass-panel p-6 rounded-[2rem] space-y-6">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <h4 className="text-sm font-bold text-slate-850 dark:text-white flex items-center">
                      <FileText className="h-4.5 w-4.5 mr-2 text-primary-600 dark:text-primary-450" />
                      Transaction Ledger
                    </h4>
                    
                    {/* Search Filters */}
                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                      <input
                        type="text"
                        placeholder="Search description..."
                        value={filterText}
                        onChange={(e) => setFilterText(e.target.value)}
                        className="px-3.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs placeholder-slate-450 focus:outline-none focus:border-slate-500 text-slate-800 dark:text-white w-full sm:w-36 font-semibold"
                      />
                      <select
                        value={filterCategory}
                        onChange={(e) => setFilterCategory(e.target.value)}
                        className="px-3.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:border-slate-500 text-slate-655 dark:text-slate-350 w-full sm:w-32 font-bold"
                      >
                        <option value="All">All Categories</option>
                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 dark:text-slate-555 text-[10px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Description</th>
                          <th className="py-3 px-4">Category</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-900">
                        {filteredTransactions.length > 0 ? (
                          filteredTransactions.map((tx) => (
                            <tr key={tx.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 text-xs transition-colors">
                              <td className="py-3 px-4 font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">{tx.date}</td>
                              <td className="py-3 px-4 text-slate-850 dark:text-white font-bold max-w-xs truncate">{tx.description}</td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/50 dark:border-slate-700">
                                  {tx.category}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right text-slate-900 dark:text-white font-black whitespace-nowrap">
                                ₹{tx.amount.toFixed(2)}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <button
                                  onClick={() => handleDeleteTransaction(tx.id)}
                                  className="p-1 text-slate-400 hover:text-red-500 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400 dark:text-slate-500 text-xs">
                              No transaction items found
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* Manual Form View */}
            {activeTab === 'Add Transaction' && (
              <div className="glass-panel p-8 rounded-[2rem] max-w-xl mx-auto space-y-6 animate-fade-in">
                <div>
                  <h4 className="text-xl font-bold text-slate-900 dark:text-white flex items-center">
                    <Plus className="h-5 w-5 mr-2 text-primary-600 dark:text-primary-450" />
                    Record New Transaction
                  </h4>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Fill out the fields to register a manual transaction item in the DB ledger.</p>
                </div>

                {formError && (
                  <p className="p-3 bg-red-50 dark:bg-red-950/10 border border-red-100 dark:border-red-900/20 text-red-700 dark:text-red-400 rounded-xl text-xs">{formError}</p>
                )}
                {formSuccess && (
                  <p className="p-3 bg-emerald-50 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/20 text-emerald-700 dark:text-emerald-400 rounded-xl text-xs">Transaction registered successfully!</p>
                )}

                <form onSubmit={handleAddTransaction} className="space-y-5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <div className="space-y-1.5">
                    <label className="uppercase tracking-wider">Transaction Date</label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 text-xs font-bold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="uppercase tracking-wider">Description</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Swiggy delivery"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-slate-500 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="uppercase tracking-wider">Amount (₹)</label>
                      <input
                        type="number"
                        required
                        step="any"
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-slate-500 text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="uppercase tracking-wider">Category</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:border-slate-500 text-xs font-bold"
                      >
                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 font-bold rounded-xl transition-all shadow-md"
                  >
                    Submit Transaction
                  </button>
                </form>
              </div>
            )}

            {/* CSV Import View */}
            {activeTab === 'Import CSV' && (
              <div className="glass-panel p-8 rounded-[2rem] max-w-xl mx-auto space-y-6 animate-fade-in">
                <div>
                  <h4 className="text-xl font-bold text-slate-900 dark:text-white flex items-center">
                    <FileSpreadsheet className="h-5 w-5 mr-2 text-primary-600 dark:text-primary-450" />
                    Batch CSV Importer
                  </h4>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Upload files containing headers: `Date, Description, Amount, Category` to sync ledger items.</p>
                </div>

                {csvUploadResult && (
                  <div className={`p-4 rounded-xl border text-xs leading-relaxed ${
                    csvUploadResult.error 
                      ? 'bg-red-50 dark:bg-red-950/10 border-red-100 dark:border-red-900/20 text-red-700 dark:text-red-400' 
                      : 'bg-emerald-50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/20 text-emerald-700 dark:text-emerald-400'
                  }`}>
                    {csvUploadResult.error ? (
                      <p>{csvUploadResult.error}</p>
                    ) : (
                      <div className="space-y-1">
                        <p className="font-bold">Sync Completed!</p>
                        <p>Loaded records: {csvUploadResult.success_count}</p>
                        {csvUploadResult.error_count > 0 && (
                          <p className="text-amber-700 dark:text-amber-400 font-bold">Unparsed rows: {csvUploadResult.error_count} (Check date format).</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleCsvUpload} className="space-y-5 text-xs font-semibold">
                  <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-6 bg-slate-50 dark:bg-slate-900/60 flex flex-col items-center justify-center text-center space-y-3 relative hover:bg-slate-100/50 dark:hover:bg-slate-900 transition-colors">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept=".csv"
                      onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl text-slate-400 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <Upload className="h-5 w-5 text-primary-600 dark:text-primary-450" />
                    </div>
                    <div>
                      <p className="text-slate-700 dark:text-slate-300 font-bold text-sm">
                        {csvFile ? csvFile.name : 'Select or drop CSV file'}
                      </p>
                      <p className="text-slate-400 dark:text-slate-500 mt-1 text-[10px] uppercase font-bold">
                        File limit: 5MB
                      </p>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!csvFile || csvUploading}
                    className="w-full py-3 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-slate-200 text-white dark:text-slate-900 font-bold rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center space-x-1.5 shadow-md"
                  >
                    {csvUploading ? (
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <span>Import Records</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

          </div>

          {/* 6. RIGHT SIDEBAR COLUMN - Smart Insights Cards */}
          <div className="w-full lg:w-80 shrink-0 space-y-6">
            
            <div className="glass-panel p-6 rounded-[2rem] space-y-4">
              <h4 className="text-sm font-extrabold text-slate-800 dark:text-white flex items-center">
                <Sparkles className="h-4.5 w-4.5 mr-2 text-primary-600 dark:text-primary-450" />
                Smart Insights
              </h4>
              
              <div className="space-y-3">
                {insightsData?.insights && insightsData.insights.length > 0 ? (
                  insightsData.insights.map((ins, idx) => {
                    let cardBg = 'bg-slate-50 dark:bg-slate-900/60 border-slate-100 dark:border-slate-800 text-slate-750 dark:text-slate-300';
                    let iconBg = 'bg-slate-200/50 dark:bg-slate-800 text-slate-600 dark:text-slate-400';
                    let IconComponent = Sparkles;

                    if (ins.severity === 'warning') {
                      cardBg = 'bg-amber-50 dark:bg-amber-950/10 border-amber-100 dark:border-amber-900/20 text-amber-900 dark:text-amber-400';
                      iconBg = 'bg-amber-200/50 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300';
                      IconComponent = AlertTriangle;
                    } else if (ins.severity === 'success') {
                      cardBg = 'bg-emerald-50 dark:bg-emerald-950/10 border-emerald-100 dark:border-emerald-900/20 text-emerald-900 dark:text-emerald-400';
                      iconBg = 'bg-emerald-200/50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300';
                      IconComponent = Award;
                    }

                    return (
                      <div key={idx} className={`p-4 rounded-2xl border flex items-start space-x-3.5 ${cardBg} transition-all`}>
                        <div className={`p-2 rounded-xl shrink-0 ${iconBg}`}>
                          <IconComponent className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-extrabold text-xs text-slate-900 dark:text-white">{ins.title}</p>
                          <p className="text-[11px] font-medium leading-relaxed mt-1 text-slate-650 dark:text-slate-400">
                            {ins.message}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-[11px] text-slate-450 dark:text-slate-500 text-center py-6 font-medium">No active insights yet. Keep logging transactions.</p>
                )}
              </div>
            </div>

            {/* Helper Advice Card */}
            <div className="bg-slate-900 dark:bg-slate-950 text-slate-300 p-6 rounded-[2rem] relative overflow-hidden shadow-lg border dark:border-slate-900">
              <div className="absolute -top-16 -right-16 w-32 h-32 bg-primary-500/10 rounded-full blur-2xl" />
              <div className="p-2 bg-slate-800 rounded-xl w-fit text-primary-400 mb-4 border border-slate-700">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <h5 className="font-bold text-xs text-white uppercase tracking-wider">Saving Advice</h5>
              <h4 className="text-sm font-black text-white mt-1 leading-snug">Did you know?</h4>
              <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                Aggregating transactions helps identify redundant services. Users who log daily expenses save an average of 18% more monthly.
              </p>
              <button 
                onClick={() => alert("Tip: Export your transactions quarterly to compare year-over-year baseline trends!")}
                className="mt-4 flex items-center text-[10px] font-bold text-primary-400 hover:text-primary-300 transition-colors"
              >
                <span>Read guide</span>
                <ArrowRight className="h-3 w-3 ml-1" />
              </button>
            </div>

          </div>

        </div>

      </main>
    </div>
  );
}
