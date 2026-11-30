"use client";
import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { db, auth } from "../../firebase";
import { collection, addDoc, query, where, onSnapshot, Timestamp, orderBy, QuerySnapshot, DocumentData, QueryDocumentSnapshot, doc, deleteDoc, updateDoc, getDocs } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import {percentageClosing} from "../../lib/commission";
import QuickSplit from "../../components/QuickSplit";
import LedgerExport from "../../components/LedgerExport";
import {entrySaved} from "../../components/Funnel";
import {localDay} from "../../lib/ledger";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

interface CommissionSchedule {
  id: string;
  userId: string;
  yearStart: Timestamp;
  commissionType: 'percentage' | 'fixed';
  companySplitPercent: number | string;
  companySplitCap: number | string;
  companyUncapped?: boolean;
  royaltyPercent: number | string;
  royaltyCap: number | string;
  estimatedTaxPercent: number | string;
  fixedCommissionAmount?: number | string;
  createdAt?: Timestamp;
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
  notes?: string; // New field for notes
  [key: string]: unknown;
}

async function fetchAddressSuggestions(query: string) {
  if (!query || !MAPBOX_TOKEN) return [];
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${MAPBOX_TOKEN}&autocomplete=true&limit=5`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  return data.features?.map((f: { place_name: string }) => f.place_name) || [];
}

function safeNumber(val: number | string | undefined): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return parseFloat(val) || 0;
  return 0;
}

function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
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

// Step-by-step commission calculation with detailed breakdown
function calculateDealBreakdown(
  totalDealAmount: number,
  commissionSchedule: CommissionSchedule,
  ytdRoyaltyUsage: number,
  ytdCompanySplitUsage: number,
  referralFee: number = 0,
  transactionFee: number = 0,
  commissionPercent: number
): {
  steps: {
    step1: { label: string; amount: number; description: string };
    step2: { label: string; amount: number; description: string };
    step3: { label: string; amount: number; description: string };
    step4: { label: string; amount: number; description: string };
    step5: { label: string; amount: number; description: string };
  };
  agentCommission: number;
  companySplit: number;
  royaltyUsed: number;
  grossIncome: number;
  estimatedTaxes: number;
  netIncome: number;
} {
  const commissionType = commissionSchedule.commissionType || 'percentage';
  
  if (commissionType === 'fixed') {
    const fixedAmount = round2(safeNumber(commissionSchedule.fixedCommissionAmount));
    const grossAfterFees = round2(fixedAmount - referralFee - transactionFee);
    const estimatedTaxes = round2(Math.max(0, grossAfterFees) * (safeNumber(commissionSchedule.estimatedTaxPercent) / 100));
    const netIncome = round2(grossAfterFees - estimatedTaxes);
    
    return {
      steps: {
        step1: {
          label: "Property Sale Price",
          amount: round2(totalDealAmount),
          description: `Property sold for $${round2(totalDealAmount).toLocaleString()}`
        },
        step2: {
          label: "Fixed Commission",
          amount: fixedAmount,
          description: `Flat commission of $${fixedAmount.toLocaleString()} per deal`
        },
        step3: {
          label: "Commission after fees",
          amount: grossAfterFees,
          description: "No company split or royalty with fixed commission"
        },
        step4: {
          label: "Estimated Taxes",
          amount: estimatedTaxes,
          description: `${safeNumber(commissionSchedule.estimatedTaxPercent)}% of gross income`
        },
        step5: {
          label: "Net Take-Home",
          amount: netIncome,
          description: "Gross income minus taxes"
        }
      },
      agentCommission: fixedAmount,
      companySplit: 0,
      royaltyUsed: 0,
      grossIncome: grossAfterFees,
      estimatedTaxes,
      netIncome
    };
  } else {
    const companySplitPercent = safeNumber(commissionSchedule.companySplitPercent);
    const companySplitCap = safeNumber(commissionSchedule.companySplitCap);
    const royaltyPercent = safeNumber(commissionSchedule.royaltyPercent);
    const royaltyCap = safeNumber(commissionSchedule.royaltyCap);
    const estimatedTaxPercent = safeNumber(commissionSchedule.estimatedTaxPercent);
    
    const {gross:totalCommission,brokerage:companySplit,royaltyUsed,before:grossIncome,taxes:estimatedTaxes,takeHome:netIncome}=percentageClosing({
      price:totalDealAmount,percent:commissionPercent,split:companySplitPercent,
      cap:commissionSchedule.companyUncapped ? Infinity : round2(companySplitCap-ytdCompanySplitUsage),
      royalty:royaltyPercent,royaltyCap:round2(royaltyCap-ytdRoyaltyUsage),
      fees:referralFee+transactionFee,reserve:estimatedTaxPercent
    });
    return {
      steps: {
        step1: {
          label: "Property Sale Price",
          amount: round2(totalDealAmount),
          description: `Property sold for $${round2(totalDealAmount).toLocaleString()}`
        },
        step2: {
          label: "Total Commission",
          amount: totalCommission,
          description: `${commissionPercent}% of sale price`
        },
        step3: {
          label: "After Company Split & Royalty",
          amount: grossIncome,
          description: `Minus company split ($${companySplit.toLocaleString()}) and royalty ($${royaltyUsed.toLocaleString()})`
        },
        step4: {
          label: "Estimated Taxes",
          amount: estimatedTaxes,
          description: `${estimatedTaxPercent}% of gross income`
        },
        step5: {
          label: "Net Take-Home",
          amount: netIncome,
          description: "Gross income minus taxes"
        }
      },
      agentCommission: totalCommission,
      companySplit,
      royaltyUsed,
      grossIncome,
      estimatedTaxes,
      netIncome
    };
  }
}

// Utility function to convert array of objects to CSV


/**
 * Recalculate all deals for the commission year in close date order and update them in Firestore if needed.
 * Call this after any deal is added or edited.
 */
async function recalculateAllDealsForYear(userId: string, commissionSchedules: CommissionSchedule[], db: typeof import("../../firebase").db) {
  for (const schedule of commissionSchedules) {
    // Get the date range for this schedule
    const sortedSchedules = [...commissionSchedules].sort((a, b) => (a.yearStart?.seconds || 0) - (b.yearStart?.seconds || 0));
    const scheduleIndex = sortedSchedules.findIndex(s => s.id === schedule.id);
    const nextSchedule = sortedSchedules[scheduleIndex + 1];
    // getScheduleRange is defined below in this file
    const { start, end } = getScheduleRange(schedule, nextSchedule);
    if (!start || !end) continue;

    // Fetch all deals for this user in this schedule's date range
    // (Firestore does not support range queries on two fields, so we filter in JS)
    const q = query(
      collection(db, "deals"),
      where("userId", "==", userId)
    );
    const snapshot = await getDocs(q);
    let deals: Deal[] = snapshot.docs.map(docSnap => ({ id: docSnap.id, ...docSnap.data() })) as Deal[];
    // Filter by closeDate in range
    deals = deals.filter(deal => {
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
      return dealDate >= start && dealDate <= end;
    });
    // Sort deals by closeDate ascending
    deals = deals.sort((a, b) => {
      const dateA = a.closeDate ? new Date(a.closeDate).getTime() : 0;
      const dateB = b.closeDate ? new Date(b.closeDate).getTime() : 0;
      return dateA - dateB;
    });
    // Recalculate each deal in order
    let ytdRoyaltyUsage = 0;
    let ytdCompanySplitUsage = 0;
    for (const deal of deals) {
      const breakdown = calculateDealBreakdown(
        deal.totalDealAmount || 0,
        schedule,
        ytdRoyaltyUsage,
        ytdCompanySplitUsage,
        deal.referralFee || 0,
        deal.transactionFee || 0,
        deal.commissionPercent || 0
      );
      // If values differ, update the deal in Firestore
      if (
        deal.agentCommission !== breakdown.agentCommission ||
        deal.companySplit !== breakdown.companySplit ||
        deal.royaltyUsed !== breakdown.royaltyUsed ||
        deal.grossIncome !== breakdown.grossIncome ||
        deal.estimatedTaxes !== breakdown.estimatedTaxes ||
        deal.netIncome !== breakdown.netIncome
      ) {
        await updateDoc(doc(db, "deals", deal.id), {
          agentCommission: breakdown.agentCommission,
          companySplit: breakdown.companySplit,
          royaltyUsed: breakdown.royaltyUsed,
          grossIncome: breakdown.grossIncome,
          estimatedTaxes: breakdown.estimatedTaxes,
          netIncome: breakdown.netIncome,
        });
      }
      ytdRoyaltyUsage += breakdown.royaltyUsed;
      ytdCompanySplitUsage += breakdown.companySplit;
    }
  }
}

// Helper function to get schedule range (same as dashboard)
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

// Helper function to get the appropriate commission schedule for a given date
function getCommissionScheduleForDate(date: Date, commissionSchedules: CommissionSchedule[]): CommissionSchedule | null {
  if (!commissionSchedules.length) return null;
  
  // Sort schedules by start date
  const sortedSchedules = [...commissionSchedules].sort((a, b) => 
    (a.yearStart?.seconds || 0) - (b.yearStart?.seconds || 0)
  );
  
  // Find the schedule that applies to this date
  for (let i = 0; i < sortedSchedules.length; i++) {
    const schedule = sortedSchedules[i];
    const nextSchedule = sortedSchedules[i + 1];
    
    const { start, end } = getScheduleRange(schedule, nextSchedule);
    
    if (start && end && date >= start && date <= end) {
      return schedule;
    }
  }
  
  // If no specific schedule found, return the most recent one
  return sortedSchedules[sortedSchedules.length - 1] || null;
}

export default function DealsPage() {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<unknown>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [commissionSchedules, setCommissionSchedules] = useState<CommissionSchedule[]>([]);
  const [form, setForm] = useState({
    address: "",
    client: "",
    closeDate: localDay(),
    totalDealAmount: "",
    commissionPercent: "",
    referralFee: "",
    transactionFee: "",
  });
  const [estimate,setEstimate]=useState<{split?:string;reserve?:string;cap?:string}>();
  useEffect(()=>{try{const raw=sessionStorage.getItem('closingEstimate');if(!raw)return;
    const saved=JSON.parse(raw);setEstimate(saved);
    setForm(f=>({...f,totalDealAmount:saved.price,commissionPercent:saved.commission,transactionFee:saved.fees}));
  }catch{/* Ignore an expired estimate. */}},[]);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [breakdown, setBreakdown] = useState<{
    steps: {
      step1: { label: string; amount: number; description: string };
      step2: { label: string; amount: number; description: string };
      step3: { label: string; amount: number; description: string };
      step4: { label: string; amount: number; description: string };
      step5: { label: string; amount: number; description: string };
    };
    agentCommission: number;
    companySplit: number;
    royaltyUsed: number;
    grossIncome: number;
    estimatedTaxes: number;
    netIncome: number;
  } | null>(null);
  const router = useRouter();
  const [addressSuggestions, setAddressSuggestions] = useState<string[]>([]);
  const addressTimeout = useRef<NodeJS.Timeout | undefined>(undefined);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [editForm, setEditForm] = useState<Partial<Deal>>({});
  const [editLoading, setEditLoading] = useState(false);

  // Auth guard
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user: unknown) => {
      setUser(user);
      setAuthLoading(false);
      if (!user) router.replace("/signin");
    });
    return () => unsub();
  }, [router]);

  // Fetch deals for current user
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    const q = query(collection(db, "deals"), where("userId", "==", (user as { uid: string }).uid), orderBy("closeDate", "desc"));
    const unsub = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      setDeals(snapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => ({ 
        id: doc.id, 
        ...(doc.data() as Record<string, unknown>) 
      })));
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  // Fetch commission schedules for the user
  useEffect(() => {
    if (!user) return;
    const userId = (user as { uid: string }).uid;
    const q = query(collection(db, "commissionSchedules"), where("userId", "==", userId));
    return onSnapshot(q,snapshot => {
      const schedules = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as CommissionSchedule[];
      setCommissionSchedules(schedules);
    });
  }, [user]);

  // Calculate breakdown when user profile loads or form values change
  useEffect(() => {
    if (!form.totalDealAmount || !form.closeDate) {setBreakdown(null); return;}
    
    const totalDealAmount = parseFloat(form.totalDealAmount) || 0;
    if (totalDealAmount > 0) {
      const closeDate = new Date(form.closeDate+"T00:00:00");
      const commissionSchedule = getCommissionScheduleForDate(closeDate, commissionSchedules);
      
      if (!commissionSchedule) {
        setBreakdown(null);
        return;
      }
      
      // Get the schedule range for this commission schedule
      const sortedSchedules = [...commissionSchedules].sort((a, b) => 
        (a.yearStart?.seconds || 0) - (b.yearStart?.seconds || 0)
      );
      const scheduleIndex = sortedSchedules.findIndex(s => s.id === commissionSchedule.id);
      const nextSchedule = sortedSchedules[scheduleIndex + 1];
      const { start, end } = getScheduleRange(commissionSchedule, nextSchedule);
      
      if (!start || !end) {
        setBreakdown(null);
        return;
      }
      
      const priorDeals = deals.filter(deal => !deal.closeDate || deal.closeDate <= form.closeDate);
      const ytdRoyaltyUsage = calculateYtdRoyaltyUsage(priorDeals, start, end);
      const ytdCompanySplitUsage = calculateYtdCompanySplitUsage(priorDeals, start, end);
      const commissionPercent = parseFloat(form.commissionPercent) || 0;
      const referralFee = parseFloat(form.referralFee) || 0;
      const transactionFee = parseFloat(form.transactionFee) || 0;
      
      const breakdownResult = calculateDealBreakdown(
        totalDealAmount,
        commissionSchedule,
        ytdRoyaltyUsage,
        ytdCompanySplitUsage,
        referralFee,
        transactionFee,
        commissionPercent
      );
      setBreakdown(breakdownResult);
    } else {
      setBreakdown(null);
    }
  }, [commissionSchedules, form.totalDealAmount, form.closeDate, form.commissionPercent, form.referralFee, form.transactionFee, deals]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
    if (name === "address") {
      clearTimeout(addressTimeout.current);
      addressTimeout.current = setTimeout(async () => {
        setAddressSuggestions(await fetchAddressSuggestions(value));
      }, 300);
    }
  };

  const selectAddress = (address: string) => {
    setForm((f) => ({ ...f, address }));
    setAddressSuggestions([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      if (!user || !form.closeDate) throw new Error("You must be signed in and select a close date.");
      
      const totalDealAmount = parseFloat(form.totalDealAmount) || 0;
      const commissionPercent = parseFloat(form.commissionPercent) || 0;
      const referralFee = parseFloat(form.referralFee) || 0;
      const transactionFee = parseFloat(form.transactionFee) || 0;
      
      const closeDate = new Date(form.closeDate+"T00:00:00");
      const commissionSchedule = getCommissionScheduleForDate(closeDate, commissionSchedules);
      
      if (!commissionSchedule) {
        throw new Error("No commission schedule found for the selected close date. Please add a commission schedule in Settings.");
      }
      
      // Get the schedule range for this commission schedule
      const sortedSchedules = [...commissionSchedules].sort((a, b) => 
        (a.yearStart?.seconds || 0) - (b.yearStart?.seconds || 0)
      );
      const scheduleIndex = sortedSchedules.findIndex(s => s.id === commissionSchedule.id);
      const nextSchedule = sortedSchedules[scheduleIndex + 1];
      const { start, end } = getScheduleRange(commissionSchedule, nextSchedule);
      
      if (!start || !end) {
        throw new Error("Could not determine schedule range for the selected close date.");
      }
      
      // Calculate YTD usage for both caps
      const priorDeals = deals.filter(deal => !deal.closeDate || deal.closeDate <= form.closeDate);
      const ytdRoyaltyUsage = calculateYtdRoyaltyUsage(priorDeals, start, end);
      const ytdCompanySplitUsage = calculateYtdCompanySplitUsage(priorDeals, start, end);
      
      // Calculate deal breakdown
      const breakdown = calculateDealBreakdown(
        totalDealAmount,
        commissionSchedule,
        ytdRoyaltyUsage,
        ytdCompanySplitUsage,
        referralFee,
        transactionFee,
        commissionPercent
      );

      const entry = await addDoc(collection(db, "deals"), {
        userId: (user as { uid: string }).uid,
        address: form.address,
        client: form.client,
        closeDate: form.closeDate,
        totalDealAmount,
        commissionPercent,
        agentCommission: breakdown.agentCommission,
        companySplit: breakdown.companySplit,
        royaltyUsed: breakdown.royaltyUsed,
        grossIncome: breakdown.grossIncome,
        estimatedTaxes: breakdown.estimatedTaxes,
        netIncome: breakdown.netIncome,
        referralFee,
        transactionFee,
        createdAt: Timestamp.now(),
      });
      entrySaved("deal",entry.id);
      sessionStorage.removeItem("closingEstimate");
      // Recalculate all deals for the year after add
      await recalculateAllDealsForYear((user as { uid: string }).uid, commissionSchedules, db);
      setForm({ address: "", client: "", closeDate: localDay(), totalDealAmount: "", commissionPercent: "", referralFee: "", transactionFee: "" });
      setBreakdown(null); // Clear the breakdown display
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to add deal";
      setError(errorMessage);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this deal? This action cannot be undone.")) return;
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, "deals", id));
      // Recalculate all deals for the year after delete
      await recalculateAllDealsForYear((user as { uid: string }).uid, commissionSchedules, db);
    } finally {
      setDeletingId(null);
    }
  };

  const openEditModal = (deal: Deal) => {
    setEditingDeal(deal);
    setEditForm({ ...deal });
    setEditModalOpen(true);
  };
  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditingDeal(null);
    setEditForm({});
  };
  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEditForm((f) => ({ ...f, [name]: value }));
  };
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDeal) return;
    setEditLoading(true);
    try {
      const docRef = doc(db, "deals", editingDeal.id);
      const toNumber = (val: string | number | undefined) => typeof val === 'number' ? val : parseFloat(val || '0') || 0;
      await updateDoc(docRef, {
        address: editForm.address,
        client: editForm.client,
        closeDate: editForm.closeDate,
        totalDealAmount: toNumber(editForm.totalDealAmount),
        commissionPercent: toNumber(editForm.commissionPercent),
        referralFee: toNumber(editForm.referralFee),
        transactionFee: toNumber(editForm.transactionFee),
        notes: editForm.notes || "",
      });
      // Recalculate all deals for the year after edit
      await recalculateAllDealsForYear((user as { uid: string }).uid, commissionSchedules, db);
      closeEditModal();
    } catch {
      alert("Failed to update deal");
    } finally {
      setEditLoading(false);
    }
  };

  // Calculate totals
  const totalDealAmount = deals.reduce((sum, deal) => sum + (deal.totalDealAmount || 0), 0);
  const totalAgentCommission = deals.reduce((sum, deal) => sum + (deal.agentCommission || 0), 0);
  const totalNetIncome = deals.reduce((sum, deal) => sum + (deal.netIncome || 0), 0);
  
  // Get the most recent commission schedule for summary calculations
  const mostRecentSchedule = commissionSchedules.length > 0 
    ? [...commissionSchedules].sort((a, b) => (b.yearStart?.seconds || 0) - (a.yearStart?.seconds || 0))[0]
    : null;
  
  // Calculate caps based on most recent schedule
  let ytdRoyaltyUsage = 0;
  let ytdCompanySplitUsage = 0;
  let remainingRoyaltyCap = 0;
  let remainingCompanyCap = 0;
  
  if (mostRecentSchedule) {
    const sortedSchedules = [...commissionSchedules].sort((a, b) => 
      (a.yearStart?.seconds || 0) - (b.yearStart?.seconds || 0)
    );
    const scheduleIndex = sortedSchedules.findIndex(s => s.id === mostRecentSchedule.id);
    const nextSchedule = sortedSchedules[scheduleIndex + 1];
    const { start, end } = getScheduleRange(mostRecentSchedule, nextSchedule);
    
    if (start && end) {
      ytdRoyaltyUsage = calculateYtdRoyaltyUsage(deals, start, end);
      ytdCompanySplitUsage = calculateYtdCompanySplitUsage(deals, start, end);
      remainingRoyaltyCap = Math.max(0, safeNumber(mostRecentSchedule.royaltyCap) - ytdRoyaltyUsage);
      remainingCompanyCap = Math.max(0, safeNumber(mostRecentSchedule.companySplitCap) - ytdCompanySplitUsage);
    }
  }

  if (authLoading || loading) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-600 text-lg font-medium">Loading your deals...</div>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header Section */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-4xl font-bold text-gray-900 mb-2">Deal Tracking</h1>
              <p className="text-gray-600 text-lg">Track your real estate deals and commissions</p>
            </div>
            <div className="flex items-center gap-3">
              <LedgerExport filename="deals.csv" rows={deals} dateKey="closeDate" columns={[["closeDate", "Closing date"], ["address", "Property"], ["client", "Client"], ["totalDealAmount", "Sale price"], ["commissionPercent", "Commission percent"], ["agentCommission", "Gross commission"], ["companySplit", "Brokerage split"], ["royaltyUsed", "Royalty"], ["referralFee", "Referral fee"], ["transactionFee", "Transaction fee"], ["grossIncome", "Income before reserve"], ["estimatedTaxes", "Estimated tax reserve"], ["netIncome", "Take-home"]]}/>
              <button
                onClick={() => router.push('/dashboard')}
                className="bg-white/80 backdrop-blur-sm border border-gray-200 text-gray-700 px-4 py-2 rounded-xl font-medium shadow-sm hover:bg-white hover:shadow-md transition-all duration-200"
              >
                📊 Dashboard
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                <span className="text-2xl">💰</span>
              </div>
              <span className="text-green-600 text-sm font-medium">Total Deals</span>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">${round2(totalDealAmount).toLocaleString()}</div>
            <p className="text-gray-500 text-sm">Total deal volume</p>
          </div>
          
          <div className="bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <span className="text-2xl">📈</span>
              </div>
              <span className="text-blue-600 text-sm font-medium">Agent Commission</span>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">${round2(totalAgentCommission).toLocaleString()}</div>
            <p className="text-gray-500 text-sm">Your commission total</p>
          </div>
          
          <div className="bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                <span className="text-2xl">👑</span>
              </div>
              <span className="text-purple-600 text-sm font-medium">Take-Home</span>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">${round2(totalNetIncome).toLocaleString()}</div>
            <p className="text-gray-500 text-sm">Net after taxes</p>
          </div>
          
          <div className="bg-white rounded-2xl shadow-lg p-6 hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                <span className="text-2xl">🎯</span>
              </div>
              <span className="text-orange-600 text-sm font-medium">Caps Remaining</span>
            </div>
            <div className="text-3xl font-bold text-gray-900 mb-1">{!mostRecentSchedule ? "Set up split" : mostRecentSchedule.companyUncapped && !Number(mostRecentSchedule.royaltyCap) ? "Uncapped" : "$" + round2(remainingRoyaltyCap + remainingCompanyCap).toLocaleString()}</div>
            <p className="text-gray-500 text-sm">Royalty + Company</p>
          </div>
        </div>

        {/* Add Deal Form */}
        <div className="bg-white rounded-2xl shadow-lg p-8 mb-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <span className="text-xl">➕</span>
          </div>
          <div>
              <h2 className="text-2xl font-bold text-gray-900">Add New Deal</h2>
              <p className="text-gray-500 text-sm">Enter deal details and see automatic breakdown</p>
            </div>
          </div>
          
          <form id="new-closing" onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6" autoComplete="off">
            <div className="relative">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Property Address</label>
              <input 
                type="text" 
                name="address" 
                value={form.address} 
                onChange={handleChange} 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                required 
                autoComplete="off" 
                placeholder="Enter property address"
              />
              {addressSuggestions.length > 0 && (
                <ul className="absolute z-10 bg-white border border-gray-200 rounded-xl w-full mt-1 shadow-lg max-h-40 overflow-y-auto">
                  {addressSuggestions.map((s, i) => (
                    <li key={i} className="px-4 py-3 hover:bg-blue-50 cursor-pointer transition-colors" onClick={() => selectAddress(s)}>{s}</li>
                  ))}
                </ul>
              )}
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Client Name</label>
              <input 
                type="text" 
                name="client" 
                value={form.client} 
                onChange={handleChange} 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                required 
                placeholder="Enter client name"
              />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Close Date</label>
              <input 
                type="date" 
                name="closeDate" 
                value={form.closeDate} 
                onChange={handleChange} 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                required 
              />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Total Deal Amount (house sale price or locator fees)</label>
              <input 
                type="number" 
                name="totalDealAmount" 
                value={form.totalDealAmount} 
                onChange={handleChange} 
                step="0.01" 
                min="0" 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                required 
                placeholder="0.00"
              />
            </div>
            
            {form.closeDate && (() => {
              const closeDate = new Date(form.closeDate+"T00:00:00");
              const commissionSchedule = getCommissionScheduleForDate(closeDate, commissionSchedules);
              
              if (!commissionSchedule) {
                return (
                  <QuickSplit uid={(user as {uid:string}).uid} day={form.closeDate} initial={estimate}/>
                );
              }
              
              return commissionSchedule.commissionType === 'fixed' ? (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Fixed Commission</label>
                  <div className="w-full px-4 py-3 bg-gray-100 rounded-xl text-gray-600">
                    ${round2(safeNumber(commissionSchedule.fixedCommissionAmount)).toLocaleString()} per deal
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Fixed amount from commission schedule</p>
                  <p className="text-xs text-blue-600 mt-1">Schedule: {commissionSchedule.yearStart?.toDate ? commissionSchedule.yearStart.toDate().toLocaleDateString() : ''}</p>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Your Commission %</label>
                  <input 
                    type="number" 
                    name="commissionPercent" 
                    value={form.commissionPercent || ""} 
                    onChange={handleChange} 
                    step="0.1" 
                    min="0" 
                    max="100" 
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                    placeholder="Enter commission percentage"
                  />
                  <p className="text-xs text-gray-500 mt-1">Commission schedule: Split {commissionSchedule.companySplitPercent}% / {commissionSchedule.companyUncapped ? 'Uncapped' : 'Cap $'+commissionSchedule.companySplitCap}, Royalty {commissionSchedule.royaltyPercent}% / Cap ${commissionSchedule.royaltyCap}, Tax {commissionSchedule.estimatedTaxPercent}%</p>
                  <p className="text-xs text-blue-600 mt-1">Schedule: {commissionSchedule.yearStart?.toDate ? commissionSchedule.yearStart.toDate().toLocaleDateString() : ''}</p>
                </div>
              );
            })()}
            
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Referral Fee (optional)</label>
              <input 
                type="number" 
                name="referralFee" 
                value={form.referralFee} 
                onChange={handleChange} 
                step="0.01" 
                min="0" 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                placeholder="0.00"
              />
            </div>
            
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">Transaction Fee (optional)</label>
              <input 
                type="number" 
                name="transactionFee" 
                value={form.transactionFee} 
                onChange={handleChange} 
                step="0.01" 
                min="0" 
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                placeholder="0.00"
              />
          </div>
        </form>
          
          {/* Step-by-Step Breakdown */}
          {breakdown ? (
            <div className="mt-8 border-t border-gray-200 pt-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
                  <span className="text-xl">🧮</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-gray-900">Commission Breakdown</h3>
                  <p className="text-gray-500 text-sm">See exactly how your commission is calculated</p>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                {Object.entries(breakdown.steps).map(([key, step]: [string, { label: string; amount: number; description: string }]) => (
                  <div key={key} className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-4 border border-gray-200">
                    <div className="text-xs font-semibold text-gray-600 mb-1">{step.label}</div>
                    <div className="text-lg font-bold text-gray-900 mb-2">${round2(step.amount).toLocaleString()}</div>
                    <div className="text-xs text-gray-600 leading-relaxed">{step.description}</div>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 p-4 bg-gradient-to-r from-emerald-50 to-green-50 rounded-xl border border-emerald-200">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-emerald-800">Final Take-Home</div>
                    <div className="text-xs text-emerald-600">After all deductions and taxes</div>
                  </div>
                  <div className="text-2xl font-bold text-emerald-600">${round2(breakdown.netIncome).toLocaleString()}</div>
                </div>
              </div>

              {/* Add Deal Button - Moved below breakdown */}
              <div className="mt-8 flex flex-col items-center gap-3">
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm w-full max-w-md">
                    {error}
                  </div>
                )}
                <button 
                  type="submit" form="new-closing"
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-8 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1"
                >
                  Add Deal
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-8 border-t border-gray-200 pt-8">
              <div className="text-center py-8">
                <div className="text-gray-500 text-sm mb-2">{!commissionSchedules.length ? "Apply your split above to calculate this closing." : "Enter a closing date, sale price, and commission to see your breakdown."}</div>
                <div className="text-xs text-gray-400">The breakdown will show step-by-step how your commission is calculated</div>
              </div>
            </div>
          )}
        </div>

        {/* Deals Table */}
        <div className="bg-white rounded-2xl shadow-lg p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <span className="text-xl">📋</span>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Your Deals</h2>
              <p className="text-gray-500 text-sm">{deals.length} deal{deals.length !== 1 ? 's' : ''} tracked</p>
            </div>
      </div>
          
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Address</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Client</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Date</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Total Deal</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Agent Commission</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Company Split</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Royalty</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Referral Fee</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Transaction Fee</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Estimated Taxes</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Net Income</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {deals.map((deal) => (
                  <tr key={deal.id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium">{String(deal.address ?? "")}</td>
                    <td className="px-4 py-3">{String(deal.client ?? "")}</td>
                    <td className="px-4 py-3 text-gray-600">{String(deal.closeDate ?? "")}</td>
                    <td className="px-4 py-3 font-semibold text-green-600">${round2(deal.totalDealAmount || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-blue-600">${round2(deal.agentCommission || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-orange-600">${round2(deal.companySplit || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-purple-600">${round2(deal.royaltyUsed || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-indigo-600">${round2(deal.referralFee || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-teal-600">${round2(deal.transactionFee || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-red-500">${round2(deal.estimatedTaxes || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-600">${round2(deal.netIncome || 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => openEditModal(deal)}
                        className="px-3 py-1 rounded-lg text-sm font-medium bg-blue-100 text-blue-600 hover:bg-blue-200 hover:text-blue-700 mr-2"
                      >
                        ✏️ Edit
                      </button>
                      <button
                        onClick={() => handleDelete(deal.id)}
                        disabled={deletingId === deal.id}
                        className={`px-3 py-1 rounded-lg text-sm font-medium transition-all duration-200 ${
                          deletingId === deal.id
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : 'bg-red-100 text-red-600 hover:bg-red-200 hover:text-red-700'
                        }`}
                      >
                        {deletingId === deal.id ? (
                          <span className="flex items-center gap-1">
                            <div className="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin"></div>
                            Deleting...
                          </span>
                        ) : (
                          '🗑️ Delete'
                        )}
                      </button>
                    </td>
                </tr>
              ))}
              {deals.length === 0 && (
                <tr>
                    <td colSpan={12} className="text-center text-gray-400 py-8">
                      <div className="flex flex-col items-center gap-2">
                        <span className="text-4xl">📋</span>
                        <p className="text-lg font-medium">No deals yet</p>
                        <p className="text-sm">Add your first deal to get started!</p>
                      </div>
                    </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      </div>
      {/* Edit Deal Modal */}
      {editModalOpen && editingDeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40">
          <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-lg relative">
            <button onClick={closeEditModal} className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 text-2xl">&times;</button>
            <h3 className="text-2xl font-bold mb-4">Edit Deal</h3>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Address</label>
                <input type="text" name="address" value={editForm.address || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-gray-300 rounded-xl" required />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Client</label>
                <input type="text" name="client" value={editForm.client || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-gray-300 rounded-xl" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Close Date</label>
                <input type="date" name="closeDate" value={editForm.closeDate || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-gray-300 rounded-xl" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Total Deal Amount</label>
                <input type="number" name="totalDealAmount" value={editForm.totalDealAmount || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-gray-300 rounded-xl" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Commission %</label>
                <input type="number" name="commissionPercent" value={editForm.commissionPercent || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-gray-300 rounded-xl" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Referral Fee</label>
                <input type="number" name="referralFee" value={editForm.referralFee || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-gray-300 rounded-xl" />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Transaction Fee</label>
                <input type="number" name="transactionFee" value={editForm.transactionFee || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-gray-300 rounded-xl" />
              </div>
              <div className="flex justify-end gap-2 mt-6">
                <button type="button" onClick={closeEditModal} className="px-6 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold">Cancel</button>
                <button type="submit" disabled={editLoading} className="px-6 py-2 rounded-xl bg-blue-600 text-white font-semibold shadow hover:bg-blue-700 disabled:opacity-60">
                  {editLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
    </>
  );
} 