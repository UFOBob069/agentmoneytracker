"use client";
import { Banknote, Building2, ChartColumn, ClipboardList, Receipt, TrendingUp, Wallet } from "lucide-react";
import { WorkspaceHeading, Metric, WorkspaceReadError } from "../../components/Workspace";
import React, { useEffect, useState } from "react";
import { db } from "../../firebase";
import { collection, query, where, onSnapshot, Timestamp, orderBy, QuerySnapshot, DocumentData, QueryDocumentSnapshot, doc } from "firebase/firestore";
import { useWorkspaceUser } from "../../components/SubscriptionGuard";
import CashPlan,{type PlanData} from "../../components/CashPlan";
import Link from "next/link";

interface UserProfile {
  cashPlan?: PlanData;
  emergencyFund?: number;
  userId: string;
  startOfCommissionYear: Timestamp;
  commissionPercent: number | string; // Agent's commission percentage on total deal
  companySplitPercent: number | string; // Company's percentage
  companySplitCap: number | string; // Company split cap
  royaltyPercent: number | string; // Royalty percentage
  companyUncapped?: boolean;
  royaltyCap: number | string; // Royalty cap
}

interface Deal {
  id: string;
  userId?: string;
  address?: string;
  client?: string;
  closeDate?: string;
  totalDealAmount?: number; // Total deal amount
  commissionPercent?: number; // Agent's commission percentage
  agentCommission?: number; // Agent's commission amount
  companySplit?: number; // Company split amount
  royaltyUsed?: number; // Royalty amount
  grossIncome?: number; // Gross before taxes
  estimatedTaxes?: number; // Estimated taxes
  netIncome?: number; // Take-home amount
  referralFee?: number; // Optional referral fee
  transactionFee?: number; // Optional transaction fee
  createdAt?: Timestamp;
  [key: string]: unknown;
}

interface Expense {
  id: string;
  userId?: string;
  description?: string;
  amount?: number;
  category?: string;
  date?: string;
  createdAt?: Timestamp;
  [key: string]: unknown;
}

interface CommissionSchedule {
  id: string;
  userId: string;
  yearStart: Timestamp;
  commissionType: 'percentage' | 'fixed';
  companySplitPercent: number | string;
  companySplitCap: number | string;
  royaltyPercent: number | string;
  companyUncapped?: boolean;
  royaltyCap: number | string;
  estimatedTaxPercent: number | string;
  fixedCommissionAmount?: number | string;
  createdAt?: Timestamp;
}

// Helper function to calculate YTD royalty usage
function calculateYtdRoyaltyUsage(deals: Deal[], startDate: Date, endDate: Date): number {
  return deals
    .filter(deal => {
      let dealDate: Date | null = null;
      if (deal.closeDate) {
        dealDate = new Date(deal.closeDate+"T00:00:00");
        if (isNaN(dealDate.getTime())) dealDate = null;
      }
      if (!dealDate && deal.createdAt) {
        if (typeof (deal.createdAt as Timestamp).toDate === "function") {
          dealDate = (deal.createdAt as Timestamp).toDate();
        }
      }
      if (!dealDate) return false;
      return dealDate >= startDate && dealDate <= endDate;
    })
    .reduce((sum, deal) => sum + (deal.royaltyUsed || 0), 0);
}

// Helper function to calculate YTD company split usage
function calculateYtdCompanySplitUsage(deals: Deal[], startDate: Date, endDate: Date): number {
  return deals
    .filter(deal => {
      let dealDate: Date | null = null;
      if (deal.closeDate) {
        dealDate = new Date(deal.closeDate+"T00:00:00");
        if (isNaN(dealDate.getTime())) dealDate = null;
      }
      if (!dealDate && deal.createdAt) {
        if (typeof (deal.createdAt as Timestamp).toDate === "function") {
          dealDate = (deal.createdAt as Timestamp).toDate();
        }
      }
      if (!dealDate) return false;
      return dealDate >= startDate && dealDate <= endDate;
    })
    .reduce((sum, deal) => sum + (deal.companySplit || 0), 0);
}

// Helper function to calculate monthly net income
function calculateMonthlyNetIncome(deals: Deal[], expenses: Expense[], months: number = 12): Array<{ month: string; netIncome: number }> {
  const monthlyData: { [key: string]: number } = {};
  
  // Helper function to parse date safely
  function parseDateSafely(dateString: string): Date | null {
    if (!dateString) return null;
    
    // Handle ISO date format (YYYY-MM-DD)
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split('-').map(Number);
      // month is 0-indexed in Date constructor
      return new Date(year, month - 1, day);
    }
    
    // Fallback to standard Date parsing
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? null : date;
  }
  
  // Get all unique months from deals and expenses
  const allDates: Date[] = [];
  
  // Add deal dates
  deals.forEach(deal => {
    if (deal.closeDate) {
      const dealDate = parseDateSafely(deal.closeDate);
      if (dealDate) {
        allDates.push(dealDate);
      }
    }
  });
  
  // Add expense dates
  expenses.forEach(expense => {
    if (expense.date) {
      const expenseDate = parseDateSafely(expense.date);
      if (expenseDate) {
        allDates.push(expenseDate);
      }
    }
  });
  
  // If no dates, fall back to last 12 months
  if (allDates.length === 0) {
    const now = new Date();
    for (let i = months - 1; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      monthlyData[monthKey] = 0;
    }
  } else {
    // Initialize months for all dates found
    allDates.forEach(date => {
      const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      if (!(monthKey in monthlyData)) {
        monthlyData[monthKey] = 0;
      }
    });
  }
  
  // Add deal income
  deals.forEach(deal => {
    if (deal.closeDate) {
      const dealDate = parseDateSafely(deal.closeDate);
      if (dealDate) {
        const monthKey = dealDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        if (monthlyData[monthKey] !== undefined) {
          const dealIncome = safeNumber(deal.netIncome);
          monthlyData[monthKey] += dealIncome;
        }
      }
    }
  });
  
  // Subtract expenses (only regular expenses, not mileage)
  expenses.forEach(expense => {
    if (expense.date) {
      const expenseDate = parseDateSafely(expense.date);
      if (expenseDate) {
        const monthKey = expenseDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        if (monthlyData[monthKey] !== undefined) {
          const expenseAmount = safeNumber(expense.amount);
          monthlyData[monthKey] -= expenseAmount;
        }
      }
    }
  });
  
  // Filter out months with no activity and sort by date
  const result = Object.entries(monthlyData)
    .filter(([, netIncome]) => netIncome !== 0) // Only show months with activity
    .map(([month, netIncome]) => ({ month, netIncome }))
    .sort((a, b) => {
      const dateA = new Date(a.month);
      const dateB = new Date(b.month);
      return dateA.getTime() - dateB.getTime();
    });
  
  // If no months have activity, show the last 3 months
  if (result.length === 0) {
    const now = new Date();
    const last3Months = [];
    for (let i = 2; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      last3Months.push({ month: monthKey, netIncome: 0 });
    }
    return last3Months;
  }
  
  return result;
}

function safeNumber(val: number | string | undefined): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFloat(val) || 0;
  return 0;
}

export default function DashboardPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const user = useWorkspaceUser();
  const [readFailed, setReadFailed] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileReady,setProfileReady]=useState(false);
  const [commissionSchedules, setCommissionSchedules] = useState<CommissionSchedule[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);
  const [selectedSchedule, setSelectedSchedule] = useState<CommissionSchedule | null>(null);


  // Load user profile and check if new user
  useEffect(() => {
    const userId = user.uid;
    const profileRef = doc(db, "userProfiles", userId);
    const unsub = onSnapshot(profileRef, (doc) => {
      setProfileReady(true);
      if (doc.exists()) {
        const data = doc.data() as UserProfile;
        setUserProfile(data);
        
        // Check if this is a new user (no deals, expenses, or mileage entries)

      }
    }, () => setReadFailed(true));
    return () => unsub();
  }, [user]);

  // Fetch deals for current user
  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, "deals"), where("userId", "==", user.uid), orderBy("closeDate", "desc"));
    const unsub = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      setDeals(snapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => ({ 
        id: doc.id, 
        ...(doc.data() as Record<string, unknown>) 
      })));
      setLoading(false);
    }, () => setReadFailed(true));
    return () => unsub();
  }, [user]);

  // Fetch expenses for current user
  useEffect(() => {
    const q = query(collection(db, "expenses"), where("userId", "==", user.uid), orderBy("date", "desc"));
    const unsub = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      setExpenses(snapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => ({ 
        id: doc.id, 
        ...(doc.data() as Record<string, unknown>) 
      })));
    }, () => setReadFailed(true));
    return () => unsub();
  }, [user]);

  // Fetch commission schedules for the user
  useEffect(() => {
    const userId = user.uid;
    const q = query(collection(db, "commissionSchedules"), where("userId", "==", userId));
    return onSnapshot(q, snapshot => {
      const schedules = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as CommissionSchedule[];
      schedules.sort((a,b)=>a.yearStart.seconds-b.yearStart.seconds);
      setCommissionSchedules(schedules);
      // Default to the most recent schedule
      setSelectedScheduleId(current => schedules.find(s => s.id === current)?.id ?? schedules.at(-1)?.id ?? null);
    }, () => setReadFailed(true));
  }, [user]);

  // Set selected schedule object
  useEffect(() => {
    if (!commissionSchedules.length || !selectedScheduleId) return;
    const sched = commissionSchedules.find(s => s.id === selectedScheduleId) || null;
    setSelectedSchedule(sched);
  }, [commissionSchedules, selectedScheduleId]);

  // Helper: get start and end date for a schedule
  function getScheduleRange(schedule: CommissionSchedule, nextSchedule?: CommissionSchedule) {
    const start = schedule?.yearStart?.toDate ? schedule.yearStart.toDate() : null;
    let end = null;
    if (nextSchedule && nextSchedule.yearStart?.toDate) {
      end = new Date(nextSchedule.yearStart.toDate().getTime() - 1);
    } else if (start) {
      end = new Date(start);
      end.setFullYear(end.getFullYear() + 1);
      end.setDate(end.getDate() - 1);
    }
    return { start, end };
  }

  // Filter deals for selected schedule
  const filteredDeals = selectedSchedule ? deals.filter(deal => {
    const dealDate = deal.closeDate ? new Date(deal.closeDate+"T00:00:00") : (deal.createdAt && typeof (deal.createdAt as Timestamp).toDate === 'function' ? (deal.createdAt as Timestamp).toDate() : null);
    if (!dealDate) return false;
    const idx = commissionSchedules.findIndex(s => s.id === selectedScheduleId);
    const nextSchedule = commissionSchedules[idx + 1];
    const { start, end } = getScheduleRange(selectedSchedule, nextSchedule);
    if (!start || !end) return false;
    return dealDate >= start && dealDate <= end;
  }) : deals;

  // Use selected schedule for all calculations
  const scheduleRange = selectedSchedule ? getScheduleRange(selectedSchedule, commissionSchedules[commissionSchedules.findIndex(s => s.id === selectedScheduleId) + 1]) : null;
  const ytdRoyaltyUsage = selectedSchedule && scheduleRange?.start && scheduleRange?.end ? calculateYtdRoyaltyUsage(filteredDeals, scheduleRange.start, scheduleRange.end) : 0;
  const ytdCompanySplitUsage = selectedSchedule && scheduleRange?.start && scheduleRange?.end ? calculateYtdCompanySplitUsage(filteredDeals, scheduleRange.start, scheduleRange.end) : 0;
  const remainingRoyaltyCap = selectedSchedule ? safeNumber(selectedSchedule.royaltyCap) - ytdRoyaltyUsage : 0;
  const remainingCompanyCap = selectedSchedule ? safeNumber(selectedSchedule.companySplitCap) - ytdCompanySplitUsage : 0;
  const royaltyCapPercentage = selectedSchedule && Number(selectedSchedule.royaltyCap)>0 ? (ytdRoyaltyUsage / safeNumber(selectedSchedule.royaltyCap)) * 100 : 0;
  const companyCapPercentage = selectedSchedule && Number(selectedSchedule.companySplitCap)>0 ? (ytdCompanySplitUsage / safeNumber(selectedSchedule.companySplitCap)) * 100 : 0;

  // Calculate monthly net income for chart
  const monthlyNetIncome = calculateMonthlyNetIncome(deals, expenses, 12);
  const averageMonthlyNet = monthlyNetIncome.length > 0 
    ? monthlyNetIncome.reduce((sum, month) => sum + month.netIncome, 0) / monthlyNetIncome.length 
    : 0;
  const bestMonth = monthlyNetIncome.length > 0 
    ? Math.max(...monthlyNetIncome.map(month => month.netIncome)) 
    : 0;

  // Calculate totals
  const totalDealAmount = deals.reduce((sum, deal) => sum + (deal.totalDealAmount || 0), 0);
  const totalAgentCommission = deals.reduce((sum, deal) => sum + (deal.agentCommission || 0), 0);
  const totalNetIncome = deals.reduce((sum, deal) => sum + (deal.netIncome || 0), 0);
  const totalExpenses = expenses.reduce((sum, expense) => sum + (expense.amount || 0), 0);
  
  // Only do conditional rendering after all hooks
  if (readFailed) return <WorkspaceReadError />;
  if (loading) {
    return (
      <main className="workspace min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-forest mx-auto mb-4"></div>
          <div className="text-muted text-lg font-medium">Loading your dashboard...</div>
        </div>
      </main>
    );
  }

  return (
    <main className="workspace min-h-screen">
      <div className="workspace-inner">

        <WorkspaceHeading title="Financial dashboard" description="Your closings, spending, and cash forecast in one place." />


        {!commissionSchedules.length && <div className="notice mb-6">Calculate your first closing and set your split in one step. <Link className="text-action" href="/deals">Estimate a deal →</Link></div>}

        {/* Commission Year Selector */}
        {selectedSchedule && <div className="mb-4 flex flex-col md:flex-row md:items-center md:gap-4">
          <label className="font-semibold text-ink mr-2">Cap tracking period</label>
          <select
            value={selectedScheduleId || ''}
            onChange={e => setSelectedScheduleId(e.target.value)}
            className="px-4 py-2 border border-rule rounded-lg"
          >
            {[...commissionSchedules].sort((a, b) => (a.yearStart?.seconds || 0) - (b.yearStart?.seconds || 0)).map((sched, idx, arr) => {
              const { start, end } = getScheduleRange(sched, arr[idx + 1]);
              return (
                <option key={sched.id} value={sched.id}>
                  {start?.toLocaleDateString()} - {end?.toLocaleDateString()}
                </option>
              );
            })}
          </select>
          {selectedSchedule && (
            <span className="ml-4 text-sm text-muted">Split: {selectedSchedule.companySplitPercent}% · {selectedSchedule.companyUncapped ? 'Uncapped' : 'Cap $'+selectedSchedule.companySplitCap}, Royalty: {selectedSchedule.royaltyPercent}% / ${selectedSchedule.royaltyCap}, Tax: {selectedSchedule.estimatedTaxPercent}%</span>
          )}
        </div>}
        <dl className="workspace-metrics">
          <Metric icon={Banknote} label="Closed sales volume" detail="All time">${totalDealAmount.toLocaleString()}</Metric>
          <Metric icon={TrendingUp} label="Agent commission" detail="Gross commission · all time">${totalAgentCommission.toLocaleString()}</Metric>
          <Metric icon={Wallet} label="Take-home" detail="After estimated tax reserve · all time">${totalNetIncome.toLocaleString()}</Metric>
          <Metric icon={Receipt} label="Cash expenses" detail="Cash spent · all time">${totalExpenses.toLocaleString()}</Metric>
        </dl>

        {profileReady ? <CashPlan key={user.uid} uid={user.uid} saved={userProfile?.cashPlan} goal={Number(userProfile?.emergencyFund)||0}/> : null}
        {/* Cap Tracking Widgets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Royalty Cap Widget */}
          <div className="workspace-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="section-icon"><Wallet aria-hidden="true" /></span>
                <div>
                  <h3 className="text-lg font-bold text-ink">Royalty Cap</h3>
                  <p className="text-muted text-sm">Annual royalty tracking</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-ink">${ytdRoyaltyUsage.toLocaleString()}</div>
                <div className="text-sm text-muted">{safeNumber(selectedSchedule?.royaltyCap) > 0 ? "of $" + safeNumber(selectedSchedule?.royaltyCap).toLocaleString() : "paid this period"}</div>
              </div>
            </div>
            
            {safeNumber(selectedSchedule?.royaltyCap) > 0 && (<div className="mb-4">
              <div className="flex justify-between text-sm text-muted mb-2">
                <span>Progress</span>
                <span>{royaltyCapPercentage.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-rule rounded-full h-3">
                <div 
                  className={`h-3 rounded-full transition-all duration-500 ${
                    royaltyCapPercentage >= 90 ? 'bg-danger' :
                    royaltyCapPercentage >= 75 ? 'bg-ochre' : 'bg-forest'
                  }`}
                  style={{ width: `${Math.min(royaltyCapPercentage, 100)}%` }}
                ></div>
              </div>
            </div>)}
            <div className="flex justify-between text-sm">
              <span className={`font-medium ${
                !safeNumber(selectedSchedule?.royaltyCap) ? 'text-muted' : remainingRoyaltyCap <= 0 ? 'text-forest' :
                remainingRoyaltyCap < safeNumber(selectedSchedule?.royaltyCap) * 0.1 ? 'text-ochre' : 'text-forest'
              }`}>
                {!selectedSchedule ? <Link href="/deals">Set up your cap →</Link> : !Number(selectedSchedule.royaltyCap) ? 'No cap applies' : remainingRoyaltyCap <= 0 ? 'Cap reached!'  : `$${remainingRoyaltyCap.toLocaleString()} remaining`}
              </span>
              <span className="text-muted">
                {scheduleRange?.start && scheduleRange.end && <>{scheduleRange.start.toLocaleDateString()} – {scheduleRange.end.toLocaleDateString()}</>}
              </span>
            </div>
          </div>

          {/* Company Split Cap Widget */}
          <div className="workspace-panel p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <span className="section-icon"><Building2 aria-hidden="true" /></span>
              <div>
                  <h3 className="text-lg font-bold text-ink">Company Split Cap</h3>
                  <p className="text-muted text-sm">Annual company split tracking</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-ink">${ytdCompanySplitUsage.toLocaleString()}</div>
                <div className="text-sm text-muted">{safeNumber(selectedSchedule?.companySplitCap) > 0 ? "of $" + safeNumber(selectedSchedule?.companySplitCap).toLocaleString() : "paid this period"}</div>
              </div>
            </div>
            
            {safeNumber(selectedSchedule?.companySplitCap) > 0 && (<div className="mb-4">
              <div className="flex justify-between text-sm text-muted mb-2">
                <span>Progress</span>
                <span>{companyCapPercentage.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-rule rounded-full h-3">
                <div 
                  className={`h-3 rounded-full transition-all duration-500 ${
                    companyCapPercentage >= 90 ? 'bg-danger' :
                    companyCapPercentage >= 75 ? 'bg-ochre' : 'bg-forest'
                  }`}
                  style={{ width: `${Math.min(companyCapPercentage, 100)}%` }}
                ></div>
              </div>
            </div>)}
            <div className="flex justify-between text-sm">
              <span className={`font-medium ${
                !safeNumber(selectedSchedule?.companySplitCap) ? 'text-muted' : remainingCompanyCap <= 0 ? 'text-forest' :
                remainingCompanyCap < safeNumber(selectedSchedule?.companySplitCap) * 0.1 ? 'text-ochre' : 'text-forest'
              }`}>
                {!selectedSchedule ? <Link href="/deals">Set up your cap →</Link> : !Number(selectedSchedule.companySplitCap) ? 'No cap applies' : remainingCompanyCap <= 0 ? 'Cap reached!'  : `$${remainingCompanyCap.toLocaleString()} remaining`}
              </span>
              <span className="text-muted">
                {scheduleRange?.start && scheduleRange.end && <>{scheduleRange.start.toLocaleDateString()} – {scheduleRange.end.toLocaleDateString()}</>}
              </span>
            </div>
          </div>
        </div>

        {/* Net Income Chart */}
        <div className="workspace-panel p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <span className="section-icon"><ChartColumn aria-hidden="true" /></span>
            <div>
              <h2 className="text-2xl font-bold text-ink">Net Income Over Time</h2>
              <p className="text-muted text-sm">Monthly net income (deals - expenses)</p>
            </div>
          </div>
          
          {monthlyNetIncome.length > 0 ? (
              <div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-mist rounded-lg p-4">
                  <div className="text-2xl font-bold text-forest">${averageMonthlyNet.toLocaleString()}</div>
                  <div className="text-sm text-muted">Average Monthly Net</div>
                </div>
                <div className="bg-mist rounded-lg p-4">
                  <div className="text-2xl font-bold text-forest">${bestMonth.toLocaleString()}</div>
                  <div className="text-sm text-muted">Best Month</div>
                </div>
                <div className="bg-mist rounded-lg p-4">
                  <div className="text-2xl font-bold text-forest">${(totalNetIncome - totalExpenses).toLocaleString()}</div>
                  <div className="text-sm text-muted">Total Net (All Time)</div>
                </div>
              </div>
              
              <div className="space-y-4">
                {monthlyNetIncome.map((month) => {
                  const maxValue = Math.max(...monthlyNetIncome.map(m => Math.abs(m.netIncome || 0)), 1);
                  return (
                    <div key={month.month} className="flex items-center gap-4">
                      <div className="w-20 text-sm font-medium text-muted">{month.month}</div>
                      <div className="flex-1 bg-rule rounded-full h-4 relative">
                        <div 
                          className={`h-4 rounded-full transition-all duration-500 ${
                            (month.netIncome || 0) >= 0 ? 'bg-forest' : 'bg-danger'
                          }`}
                          style={{ 
                            width: `${Math.min(Math.abs(month.netIncome || 0) / maxValue * 100, 100)}%` 
                          }}
                        ></div>
                      </div>
                      <div className={`w-24 text-right font-semibold ${
                        (month.netIncome || 0) >= 0 ? 'text-forest' : 'text-danger'
                      }`}>
                        ${(month.netIncome || 0).toLocaleString()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-center text-muted py-8">
              <div className="flex flex-col items-center gap-2">
                <span className="text-4xl"><ChartColumn aria-hidden="true" className="line-icon" /></span>
                <p className="text-lg font-medium">No data yet</p>
                <p className="text-sm">Add some deals and expenses to see your net income chart</p>
              </div>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Recent Deals */}
          <div className="workspace-panel p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="section-icon"><ClipboardList aria-hidden="true" /></span>
              <h3 className="text-lg font-bold text-ink">Recent Deals</h3>
            </div>
            <div className="space-y-3">
              {filteredDeals.slice(0, 5).map((deal) => (
                <div key={deal.id} className="flex items-center justify-between p-3 bg-paper rounded-lg">
                  <div>
                    <div className="font-medium text-ink">{String(deal.address ?? "").split(',')[0]}</div>
                    <div className="text-sm text-muted">{String(deal.closeDate ?? "")}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-forest">${(deal.netIncome || 0).toLocaleString()}</div>
                    <div className="text-xs text-muted">Net Income</div>
                  </div>
                </div>
              ))}
              {filteredDeals.length === 0 && (
                <div className="text-center text-muted py-4">
                  <p className="text-sm">No deals yet</p>
                </div>
              )}
            </div>
          </div>

          {/* Recent Expenses */}
          <div className="workspace-panel p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="section-icon"><Receipt aria-hidden="true" /></span>
              <h3 className="text-lg font-bold text-ink">Recent Expenses</h3>
            </div>
            <div className="space-y-3">
              {expenses.slice(0, 5).map((expense) => (
                <div key={expense.id} className="flex items-center justify-between p-3 bg-paper rounded-lg">
                  <div>
                    <div className="font-medium text-ink">{String(expense.notes || expense.description || expense.category || "Expense")}</div>
                    <div className="text-sm text-muted">{String(expense.date ?? "")}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-danger">-${(expense.amount || 0).toLocaleString()}</div>
                    <div className="text-xs text-muted">{String(expense.category ?? "")}</div>
                  </div>
                </div>
              ))}
              {expenses.length === 0 && (
                <div className="text-center text-muted py-4">
                  <p className="text-sm">No expenses yet</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="wrapper foot"><a href="mailto:support@agentmoneytracker.com?subject=Agent%20Money%20Tracker%20feedback">What did you come here to do today? Share feedback ↗</a></div>
    </main>
  );
}
