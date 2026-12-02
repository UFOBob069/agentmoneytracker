"use client";
import NumberField from "../../components/NumberField";
import { ChartColumn, ClipboardList, FileText, Folder, Plus, Receipt } from "lucide-react";
import { WorkspaceHeading, Metric, WorkspaceReadError } from "../../components/Workspace";
import ExpenseImport from "../../components/ExpenseImport";
import RecurringExpenses, {nextMonth} from "../../components/RecurringExpenses";
import DealPicker from "../../components/DealPicker";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { db, storage } from "../../firebase";
import {
  collection,
  writeBatch,
  query,
  where,
  onSnapshot,
  Timestamp,
  orderBy,
  deleteDoc,
  doc,
  QuerySnapshot,
  DocumentData,
  QueryDocumentSnapshot,
  updateDoc,
} from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useWorkspaceUser } from "../../components/SubscriptionGuard";
import LedgerExport from "../../components/LedgerExport";
import {entrySaved} from "../../components/Funnel";
import {localDay} from "../../lib/ledger";

const standardCategories = [
  "MLS dues", "Board dues", "E&O insurance", "Listing photography", "Signs", "Staging",
  "Automotive",
  "Meals",
  "Software",
  "Marketing",
  "Supplies",
  "Education",
  "Other",
];

// Utility function to convert array of objects to CSV


// Add Expense type
interface Expense {
  id: string;
  date: string;
  category: string;
  amount: number;
  notes: string;
  dealId?: string;
  deal: string;
  receiptUrl?: string;
  [key: string]: unknown;
}

// Add MileageEntry type
interface MileageEntry {
  id: string;
  userId?: string;
  odometerStart?: number;
  odometerEnd?: number;
  beginAddress?: string;
  endAddress?: string;
  roundTrip?: boolean;
  miles?: number;
  costPerMile?: number;
  totalCost?: number;
  dealId?: string;
  deal?: string;
  date?: string;
  notes?: string;
  createdAt?: Timestamp;
  [key: string]: unknown;
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Array<Expense>>([]);
  const categories=[...new Set([...standardCategories,...expenses.map(e=>e.category).filter(c=>c && c!=="Mileage")])];
  const [custom,setCustom]=useState("");
  const [monthly,setMonthly]=useState(false);
  const [mileageEntries, setMileageEntries] = useState<Array<MileageEntry>>([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    date: localDay(),
    category: "",
    amount: "",
    notes: "",
    deal: "", dealId:"",
    receipt: null as File | null,
  });
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const user = useWorkspaceUser();
  const [readFailed, setReadFailed] = useState(false);
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [editForm, setEditForm] = useState<Partial<Expense>>({});
  const [editLoading, setEditLoading] = useState(false);


  // Fetch expenses for current user
  useEffect(() => {
    const q = query(
      collection(db, "expenses"),
      where("userId", "==", user.uid),
      orderBy("date", "desc")
    );
    const unsub = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      setExpenses(snapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => ({ id: doc.id, ...doc.data() } as Expense)));
    }, () => setReadFailed(true));
    return () => unsub();
  }, [user]);

  // Fetch mileage entries for current user
  useEffect(() => {
    const q = query(
      collection(db, "mileage"),
      where("userId", "==", user.uid)
    );
    const unsub = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      const entries = snapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => ({ 
        id: doc.id, 
        ...doc.data() 
      } as MileageEntry));
      // Sort by date descending
      entries.sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateB - dateA;
      });
      setMileageEntries(entries);
    }, () => setReadFailed(true));
    return () => unsub();
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, files } = e.target as unknown as { name: string; value: string; files: FileList };
    if (name === "receipt") {
      setForm((f) => ({ ...f, receipt: files[0] }));
    } else {
      setForm((f) => ({ ...f, [name]: value }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const category=form.category==="__custom"?custom.trim():form.category;
      if(!category || category.toLowerCase()==="mileage")throw Error("Choose a cash expense category. Record mileage on the Mileage page.");
      let receiptUrl = "";
      if (form.receipt) {
        const storageRef = ref(
          storage,
          `receipts/${user.uid}/${Date.now()}_${form.receipt.name}`
        );
        const uploadTask = uploadBytesResumable(storageRef, form.receipt);
        uploadTask.on("state_changed", (snap) => {
          setUploadProgress((snap.bytesTransferred / snap.totalBytes) * 100);
        });
        await uploadTask;
        receiptUrl = await getDownloadURL(storageRef);
      }
      const entry = doc(collection(db,"expenses"));
      const batch=writeBatch(db);
      batch.set(entry,{
        userId: user.uid,
        date: form.date,
        category,
        amount: parseFloat(form.amount),
        notes: form.notes,
        deal: form.deal, dealId:form.dealId,
        receiptUrl,
        createdAt: Timestamp.now(),
      });
      if(monthly)batch.set(doc(db,"userProfiles",user.uid),{userId:user.uid,recurringExpenses:{[entry.id]:{amount:Number(form.amount),category,notes:form.notes,deal:form.deal,dealId:form.dealId,anchor:Number(form.date.slice(8)),due:nextMonth(form.date,Number(form.date.slice(8)))}}},{merge:true});
      await batch.commit();
      setMonthly(false);setCustom("");
      entrySaved('expense',entry.id);
      setForm({ date: localDay(), category: "", amount: "", notes: "", deal: "", dealId:"", receipt: null });
      setUploadProgress(null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to add expense";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this expense?")) return;
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, "expenses", id));
    } finally {
      setDeletingId(null);
    }
  };

  const openEditModal = (expense: Expense) => {
    setEditingExpense(expense);
    setEditForm({ ...expense });
    setEditModalOpen(true);
  };

  const openMileageEditModal = () => {
    // For mileage entries, we'll redirect to the mileage page for editing
    router.push('/mileage');
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditingExpense(null);
    setEditForm({});
  };
  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    let newValue: string | boolean = value;
    if (type === 'checkbox' && 'checked' in e.target) {
      newValue = (e.target as HTMLInputElement).checked;
    }
    setEditForm((f) => ({ ...f, [name]: newValue }));
  };
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    setEditLoading(true);
    try {
      const docRef = doc(db, "expenses", editingExpense.id);
      const toNumber = (val: string | number | undefined) => typeof val === 'number' ? val : parseFloat(val || '0') || 0;
      await updateDoc(docRef, {
        date: editForm.date,
        category: editForm.category,
        amount: toNumber(editForm.amount),
        notes: editForm.notes || "",
        deal: editForm.deal || "", dealId:editForm.dealId||"",
      });
      closeEditModal();
    } catch {
      alert("Failed to update expense");
    } finally {
      setEditLoading(false);
    }
  };

  function safeDisplay(val: unknown): string {
    if (val === null || val === undefined) return "";
    return String(val);
  }

  // Combine expenses and mileage entries for display
  const allExpenses = [
    ...expenses.map(exp => ({
      ...exp,
      type: 'expense' as const,
      displayId: exp.id
    })),
    ...mileageEntries.map(mileage => ({
      id: mileage.id,
      displayId: `mileage-${mileage.id}`,
      type: 'mileage' as const,
      date: mileage.date || '',
      category: 'Mileage',
      amount: mileage.totalCost || 0,
      notes: mileage.notes || (mileage.odometerStart != null && mileage.odometerEnd != null
        ? 'Odometer ' + mileage.odometerStart + ' → ' + mileage.odometerEnd
        : [mileage.beginAddress, mileage.endAddress].filter(Boolean).join(' → ') + (mileage.roundTrip ? ' (round trip)' : '')),
      deal: mileage.deal || '',
      receiptUrl: undefined,
      miles: mileage.miles,
      costPerMile: mileage.costPerMile,
      odometerStart: mileage.odometerStart,
      odometerEnd: mileage.odometerEnd,
      beginAddress: mileage.beginAddress,
      endAddress: mileage.endAddress,
      roundTrip: mileage.roundTrip
    }))
  ].sort((a, b) => {
    const dateA = a.date ? new Date(a.date).getTime() : 0;
    const dateB = b.date ? new Date(b.date).getTime() : 0;
    return dateB - dateA;
  });

  // Calculate totals
  const totalExpenses = expenses.reduce((sum, item) => sum + (item.amount as number || 0), 0);
  const expensesByCategory = allExpenses.reduce((acc, item) => {
    const category = item.category as string || 'Other';
    acc[category] = (acc[category] || 0) + (item.amount as number || 0);
    return acc;
  }, {} as Record<string, number>);

  if (readFailed) return <WorkspaceReadError />;

  return (
    <>
      <main className="workspace min-h-screen">
        <div className="workspace-inner">

        <WorkspaceHeading title="Expenses" description="Track business spending, attach receipts, and export your records.">
          <LedgerExport filename="expenses.csv" rows={allExpenses.map(row=>({...row,cash:row.type==="expense"?row.amount:"",deduction:row.type==="mileage"?row.amount:""}))} columns={[["date", "Date"], ["type", "Record type"], ["category", "Category"], ["cash", "Cash expense"], ["deduction", "Mileage deduction"], ["miles", "Miles"], ["costPerMile", "Rate per mile"], ["beginAddress", "From"], ["endAddress", "To"], ["odometerStart", "Start odometer"], ["odometerEnd", "End odometer"], ["notes", "Notes"], ["deal", "Deal"], ["receiptUrl", "Receipt"]]}/>
        </WorkspaceHeading>


          <dl className="workspace-metrics">
          <Metric icon={Receipt} label="Cash expenses" detail="Cash spent · all time">${totalExpenses.toLocaleString()}</Metric>
          <Metric icon={ClipboardList} label="Total Entries" detail="Expense records">{allExpenses.length}</Metric>
          <Metric icon={Folder} label="Categories" detail="Active categories">{Object.keys(expensesByCategory).length}</Metric>
        </dl>

          <RecurringExpenses uid={user.uid}/><ExpenseImport uid={user.uid}/>
          {/* Add Expense Form */}
          <div className="workspace-panel p-8 mb-8">
            <div className="flex items-center gap-3 mb-6">
              <span className="section-icon"><Plus aria-hidden="true" /></span>
              <div>
                <h2 className="text-2xl font-bold text-ink">Add New Expense</h2>
                <p className="text-muted text-sm">Track your business expenses with receipts</p>
              </div>
            </div>
            
            <form className="grid grid-cols-1 md:grid-cols-2 gap-6" onSubmit={handleSubmit}>
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Date</label>
                <input 
                  type="date" 
                  name="date" 
                  value={form.date} 
                  onChange={handleChange} 
                  className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                  required 
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Category</label>
                <select 
                  name="category" 
                  value={form.category} 
                  onChange={handleChange} 
                  className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                  required
                >
                  <option value="">Select category...</option>
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="__custom">Add custom category…</option>
                </select>
                {form.category==="__custom"&&<label>Custom category<input required maxLength={80} value={custom} onChange={e=>setCustom(e.target.value)} className="w-full border border-rule p-3"/></label>}
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Amount</label>
                <NumberField
                  name="amount" 
                  step="0.01" 
                  min="0" 
                  value={form.amount} 
                  onValueChange={(value, name) => setForm(previous => ({ ...previous, [name]: value }))}
                  className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                  required 
                  placeholder="0.00"
                />
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Notes</label>
                <input 
                  type="text" 
                  name="notes" 
                  value={form.notes} 
                  onChange={handleChange} 
                  className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                  placeholder="Brief description"
                />
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-ink mb-2">Receipt (optional)</label>
                <div className="relative border-2 border-dashed border-rule rounded-lg p-6 text-center hover:border-forest transition-colors">
                  <input 
                    type="file" 
                    name="receipt" 
                    accept="image/*,application/pdf" 
                    onChange={handleChange} 
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                  />
                  <div className="space-y-2 pointer-events-none">
                    <span className="text-4xl"><FileText aria-hidden="true" className="line-icon" /></span>
                    <p className="text-muted">Click to upload receipt</p>
                    <p className="text-sm text-muted">Supports images and PDFs</p>
                  </div>
                </div>
                <label className="text-action">Take a receipt photo<input name="receipt" type="file" accept="image/*" capture="environment" className="block" onChange={handleChange}/></label>
                {form.receipt && <p>Selected receipt: {form.receipt.name}</p>}
                {uploadProgress !== null && (
                  <div className="mt-3">
                    <div className="flex justify-between text-sm text-muted mb-1">
                      <span>Uploading...</span>
                      <span>{uploadProgress.toFixed(0)}%</span>
                    </div>
                    <div className="w-full bg-rule rounded-full h-2">
                      <div 
                        className="bg-forest h-2 rounded-full transition-all duration-300"
                        style={{ width: `${uploadProgress}%` }}
                      ></div>
                    </div>
                  </div>
                )}
              </div>
              
              <div className="md:col-span-2">
                <label className="block text-sm font-semibold text-ink mb-2">Tag to Deal (optional)</label>
                <DealPicker uid={user.uid} label={form.deal} id={form.dealId} onSelect={(deal,dealId)=>setForm(f=>({...f,deal,dealId}))}/>
              </div>
              
              <label><input type="checkbox" checked={monthly} onChange={e=>setMonthly(e.target.checked)}/> Repeat monthly · review each occurrence before recording</label>
              <div className="md:col-span-2 flex flex-col items-end gap-3">
                {error && (
                  <div className="bg-danger-soft border border-danger-line text-danger px-4 py-3 rounded-lg text-sm w-full">
                    {error}
                  </div>
                )}
                <button 
                  type="submit" 
 disabled={loading}
                  className="bg-forest text-white px-8 py-3 rounded-lg font-semibold transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? "Adding..." : "Add Expense"}
                </button>
              </div>
            </form>
          </div>

          {/* Expenses Table */}
          <div className="workspace-panel p-8">
            <div className="flex items-center gap-3 mb-6">
              <span className="section-icon"><ChartColumn aria-hidden="true" /></span>
              <div>
                <h2 className="text-2xl font-bold text-ink">Expense History</h2>
                <p className="text-muted text-sm">{allExpenses.length} expense{allExpenses.length !== 1 ? 's' : ''} tracked</p>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-paper border-b border-rule">
                    <th className="px-4 py-3 text-left font-semibold text-ink">Date</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Category</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Amount</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Notes</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Receipt</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Deal</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {allExpenses.map((item) => (
                    <tr key={item.displayId} className="border-b border-rule hover:bg-paper transition-colors">
                      <td className="px-4 py-3 font-medium">{safeDisplay(item.date)}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-mist text-forest">
                          {safeDisplay(item.category)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-danger">
                        ${typeof item.amount === 'number' ? item.amount.toFixed(2) : safeDisplay(item.amount)}
                      </td>
                      <td className="px-4 py-3 text-muted max-w-xs truncate">{safeDisplay(item.notes)}</td>
                      <td className="px-4 py-3">
                        {item.receiptUrl ? (
                          <a 
                            href={item.receiptUrl as string} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-forest hover:text-forest underline font-medium"
                          >
                            View
                          </a>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">{safeDisplay(item.deal) || "-"}</td>
                      <td className="px-4 py-3">
                        {item.type === 'expense' && (
                          <>
                            <button
                              onClick={() => openEditModal(item as Expense)}
                              className="text-forest hover:text-forest font-medium mr-2"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
 disabled={deletingId === item.id}
                              className="text-danger hover:text-danger font-medium disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                            >
                              {deletingId === item.id ? "Deleting..." : "Delete"}
                            </button>
                          </>
                        )}
                        {item.type === 'mileage' && (
                          <button
                            onClick={() => openMileageEditModal()}
                            className="text-forest hover:text-forest font-medium mr-2"
                          >
                            Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {allExpenses.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center text-muted py-8">
                        <div className="flex flex-col items-center gap-2">
                          <span className="text-4xl"><ChartColumn aria-hidden="true" className="line-icon" /></span>
                          <p className="text-lg font-medium">No expenses yet</p>
                          <p className="text-sm">Add your first expense to get started!</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {/* Edit Expense Modal */}
        {editModalOpen && editingExpense && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="workspace-dialog p-8 w-full max-w-lg relative">
              <button onClick={closeEditModal} className="absolute top-4 right-4 text-muted hover:text-ink text-2xl">&times;</button>
              <h3 className="text-2xl font-bold mb-4">Edit Expense</h3>
              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Date</label>
                  <input type="date" name="date" value={editForm.date || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-rule rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Category</label>
                  <select name="category" value={editForm.category || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-rule rounded-lg" required>
                    <option value="">Select category...</option>
                    {[...new Set([...categories, editForm.category || "Other"])].map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Amount</label>
                  <NumberField name="amount" value={editForm.amount ?? ''} onValueChange={(value, name) => setEditForm(previous => ({ ...previous, [name]: value }))} className="w-full px-4 py-3 border border-rule rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Notes</label>
                  <input type="text" name="notes" value={editForm.notes || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-rule rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Deal</label>
                  <DealPicker uid={user.uid} label={editForm.deal||""} id={editForm.dealId} onSelect={(deal,dealId)=>setEditForm(f=>({...f,deal,dealId}))}/>
                </div>
                <div className="flex justify-end gap-2 mt-6">
                  <button type="button" onClick={closeEditModal} className="px-6 py-2 rounded-lg bg-paper text-ink font-semibold">Cancel</button>
                  <button type="submit" disabled={editLoading} className="px-6 py-2 rounded-lg bg-forest text-white font-semibold shadow hover:bg-forest disabled:opacity-60">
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
