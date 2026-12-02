"use client";
import NumberField from "../../components/NumberField";
import { Banknote, ChartColumn, ClipboardList, Gauge, Plus } from "lucide-react";
import { WorkspaceHeading, Metric, WorkspaceReadError } from "../../components/Workspace";
import DealPicker from "../../components/DealPicker";
import React, { useEffect, useState, useRef } from "react";
import { db } from "../../firebase";
import { collection, getDoc, addDoc, query, where, onSnapshot, Timestamp, QuerySnapshot, DocumentData, QueryDocumentSnapshot, doc, updateDoc, deleteDoc } from "firebase/firestore";
import { useWorkspaceUser } from "../../components/SubscriptionGuard";
import LedgerExport from "../../components/LedgerExport";
import {entrySaved} from "../../components/Funnel";
import {localDay,mileageRate} from "../../lib/ledger";

const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

interface MileageEntry {
  id: string;
  userId?: string;
  beginAddress?: string;
  endAddress?: string;
  odometerStart?: number;
  odometerEnd?: number;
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

interface MapboxFeature {
  place_name: string;
  center: [number, number];
}

interface MapboxResponse {
  features?: MapboxFeature[];
}

interface MapboxDirectionsResponse {
  routes?: Array<{
    distance: number;
  }>;
}

async function fetchAddressSuggestions(query: string) {
  if (!query || !MAPBOX_TOKEN) return [];
  const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${MAPBOX_TOKEN}&country=us&autocomplete=true&limit=5`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data: MapboxResponse = await res.json();
  return data.features?.map((f: MapboxFeature) => f.place_name) || [];
}

async function getMiles(begin: string, end: string) {
  if (!begin || !end || !MAPBOX_TOKEN) return null;
  // Geocode both addresses
  const geocode = async (address: string) => {
    const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(address)}.json?access_token=${MAPBOX_TOKEN}&country=us&limit=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data: MapboxResponse = await res.json();
    return data.features?.[0]?.center;
  };
  const beginCoord = await geocode(begin);
  const endCoord = await geocode(end);
  if (!beginCoord || !endCoord) return null;
  // Get driving distance
  const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${beginCoord[0]},${beginCoord[1]};${endCoord[0]},${endCoord[1]}?access_token=${MAPBOX_TOKEN}&overview=false`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data: MapboxDirectionsResponse = await res.json();
  const meters = data.routes?.[0]?.distance;
  if (!meters) return null;
  return meters / 1609.34; // meters to miles
}

// Utility function to convert array of objects to CSV


export default function MileagePage() {
  const [mileageEntries, setMileageEntries] = useState<MileageEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const user = useWorkspaceUser();
  const [readFailed, setReadFailed] = useState(false);
  const [trackingMethod, setTrackingMethod] = useState<'address' | 'odometer'>('address');
  const [timeZone,setTimeZone]=useState<string>();
  const dateTouched=useRef(false);
  useEffect(()=>{
    if(!user)return;
    let current=true;
    getDoc(doc(db,'userProfiles',user.uid)).then(snap=>{
      const zone=snap.data()?.timezone;
      if(!current||!zone)return;
      const date=localDay(new Date(),zone);
      setTimeZone(zone);
      if(!dateTouched.current)setForm(f=>({...f,date,costPerMile:String(mileageRate(date)??'')}));
    }).catch(()=>{});
    return ()=>{current=false;};
  },[user]);
  const [form, setForm] = useState({
    beginAddress: "",
    endAddress: "",
    odometerStart: "",
    odometerEnd: "",
    roundTrip: false,
    miles: "",
    costPerMile: String(mileageRate(localDay()) ?? ""),
    deal: "", dealId:"",
    date: localDay(),
    notes: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [calculatedMiles, setCalculatedMiles] = useState<number | null>(null);
  const [beginSuggestions, setBeginSuggestions] = useState<string[]>([]);
  const [endSuggestions, setEndSuggestions] = useState<string[]>([]);
  const beginTimeout = useRef<NodeJS.Timeout | undefined>(undefined);
  const endTimeout = useRef<NodeJS.Timeout | undefined>(undefined);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MileageEntry | null>(null);
  const [editForm, setEditForm] = useState<Partial<MileageEntry>>({});
  const [editLoading, setEditLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);


  // Fetch mileage entries for current user
  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, "mileage"), where("userId", "==", user.uid));
    const unsub = onSnapshot(q, (snapshot: QuerySnapshot<DocumentData>) => {
      const entries = snapshot.docs.map((doc: QueryDocumentSnapshot<DocumentData>) => ({ 
        id: doc.id, 
        ...(doc.data() as Record<string, unknown>) 
      })) as MileageEntry[];
      // Sort by date descending client-side
      entries.sort((a, b) => {
        const dateA = a.date ? new Date(a.date as string).getTime() : 0;
        const dateB = b.date ? new Date(b.date as string).getTime() : 0;
        return dateB - dateA;
      });
      setMileageEntries(entries);
      setLoading(false);
    }, () => setReadFailed(true));
    return () => unsub();
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    if(name==="date"||name==="costPerMile")dateTouched.current=true;
    
    setForm((f) => ({ 
      ...f, 
      [name]: type === "checkbox" ? checked : value,
      ...(name === "date" ? {costPerMile: String(mileageRate(value) ?? "")} : {})
    }));

    if (name === "beginAddress") {
      clearTimeout(beginTimeout.current);
      beginTimeout.current = setTimeout(async () => {
        setBeginSuggestions(await fetchAddressSuggestions(value));
      }, 300);
      setCalculatedMiles(null);
    }
    if (name === "endAddress") {
      clearTimeout(endTimeout.current);
      endTimeout.current = setTimeout(async () => {
        setEndSuggestions(await fetchAddressSuggestions(value));
      }, 300);
      setCalculatedMiles(null);
    }
    if (["roundTrip","odometerStart","odometerEnd"].includes(name)) {
      setCalculatedMiles(null);
    }
  };

  const selectBegin = (address: string) => {
    setForm((f) => ({ ...f, beginAddress: address }));
    setBeginSuggestions([]);
    setCalculatedMiles(null);
  };

  const selectEnd = (address: string) => {
    setForm((f) => ({ ...f, endAddress: address }));
    setEndSuggestions([]);
    setCalculatedMiles(null);
  };

  const handleCalculateMiles = async () => {
    setError("");
    setCalculatedMiles(null);
    setCalculating(true);
    try {
      let miles: number | null = null;
      
      if (trackingMethod === 'address') {
        miles = await getMiles(form.beginAddress, form.endAddress);
        if (miles == null) throw new Error("Could not calculate distance between addresses.");
      } else if (trackingMethod === 'odometer') {
        const start = parseFloat(form.odometerStart);
        const end = parseFloat(form.odometerEnd);
        if (isNaN(start) || isNaN(end)) throw new Error("Please enter valid odometer readings.");
        if (end < start) throw new Error("End odometer reading must be greater than start reading.");
        miles = end - start;
      }
      
      if (miles !== null) {
        // Only apply round trip doubling for address-based tracking
        setCalculatedMiles(trackingMethod === 'address' && form.roundTrip ? miles * 2 : miles);
      }
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to calculate miles";
      setError(errorMessage);
    } finally {
      setCalculating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      
      let miles = calculatedMiles;
      if (miles == null) {
        if (trackingMethod === 'address') {
          miles = await getMiles(form.beginAddress, form.endAddress);
          if (miles == null) throw new Error("Could not calculate distance between addresses.");
          if (form.roundTrip) miles *= 2;
        } else if (trackingMethod === 'odometer') {
          const start = parseFloat(form.odometerStart);
          const end = parseFloat(form.odometerEnd);
          if (isNaN(start) || isNaN(end)) throw new Error("Please enter valid odometer readings.");
          if (end < start) throw new Error("End odometer reading must be greater than start reading.");
          miles = end - start;
          // Round trip doesn't apply to odometer-based tracking
        }
      }
      
      if (miles == null) throw new Error("Could not calculate miles.");
      
      const costPerMile = parseFloat(form.costPerMile);
      if (!Number.isFinite(costPerMile) || costPerMile < 0) throw new Error("Enter a valid rate for this trip.");
      const totalCost = Math.round(miles * costPerMile * 100) / 100;

      const mileageData: Partial<MileageEntry> = {
        userId: user.uid,
        roundTrip: form.roundTrip,
        miles: miles,
        costPerMile: costPerMile,
        totalCost: totalCost,
        deal: form.deal, dealId:form.dealId,
        date: form.date,
        notes: form.notes,
        createdAt: Timestamp.now(),
      };

      // Add tracking method specific data
      if (trackingMethod === 'address') {
        mileageData.beginAddress = form.beginAddress;
        mileageData.endAddress = form.endAddress;
      } else if (trackingMethod === 'odometer') {
        mileageData.odometerStart = parseFloat(form.odometerStart);
        mileageData.odometerEnd = parseFloat(form.odometerEnd);
      }

      const entry = await addDoc(collection(db, "mileage"), mileageData);
      entrySaved("mileage",entry.id);
      dateTouched.current=false;
      
      setForm({ 
        beginAddress: "", 
        endAddress: "", 
        odometerStart: "",
        odometerEnd: "",
        roundTrip: false, 
        miles: "", 
        costPerMile: String(mileageRate(localDay(new Date(),timeZone)) ?? ""),
        deal: "", dealId:"",
        date: localDay(new Date(),timeZone),
        notes: "" 
      });
      setCalculatedMiles(null);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Failed to add mileage entry";
      setError(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (entry: MileageEntry) => {
    setEditingEntry(entry);
    setEditForm({ ...entry });
    setEditModalOpen(true);
  };
  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditingEntry(null);
    setEditForm({});
  };
  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    let newValue: string | boolean = value;
    if (type === 'checkbox') {
      newValue = (e.target as HTMLInputElement).checked;
    }
    setEditForm((f) => ({ ...f, [name]: newValue }));
  };
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setEditLoading(true);
    try {
      const docRef = doc(db, "mileage", editingEntry.id);
      const toNumber = (val: string | number | undefined) => typeof val === 'number' ? val : parseFloat(val || '0') || 0;
      await updateDoc(docRef, {
        ...(editingEntry.odometerStart == null ? {beginAddress: editForm.beginAddress || "", endAddress: editForm.endAddress || ""} : {}),
        roundTrip: !!editForm.roundTrip,
        miles: toNumber(editForm.miles),
        costPerMile: toNumber(editForm.costPerMile),
        totalCost: Math.round(toNumber(editForm.miles)*toNumber(editForm.costPerMile)*100)/100,
        deal: editForm.deal || "", dealId:editForm.dealId||"",
        date: editForm.date || "",
        notes: editForm.notes || "",
      });
      closeEditModal();
    } catch {
      alert("Failed to update mileage entry");
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this mileage entry?")) return;
    setDeletingId(id);
    try {
      await deleteDoc(doc(db, "mileage", id));
    } finally {
      setDeletingId(null);
    }
  };

  // Calculate totals
  const totalMiles = mileageEntries.reduce((sum, entry) => sum + (entry.miles || 0), 0);
  const totalCost = mileageEntries.reduce((sum, entry) => sum + (entry.totalCost || 0), 0);
  const averageCostPerMile = totalMiles > 0 ? totalCost / totalMiles : 0;

  if (readFailed) return <WorkspaceReadError />;
  if (loading) {
    return (
      <main className="workspace min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-forest mx-auto mb-4"></div>
          <div className="text-muted text-lg font-medium">Loading mileage tracker...</div>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="workspace min-h-screen">
        <div className="workspace-inner">
          {mileageEntries.some(row=>row.date && mileageRate(row.date)!==undefined && row.costPerMile!==mileageRate(row.date)) && <p className="notice">Some trips use a different rate from the IRS business rate for their date. Review them in Mileage History before exporting. Custom rates can be intentional.</p>}

        <WorkspaceHeading title="Mileage" description="Log business trips and keep a record of your mileage deductions.">
          <LedgerExport filename="mileage.csv" rows={mileageEntries} columns={[["date", "Trip date"], ["beginAddress", "From"], ["endAddress", "To"], ["roundTrip", "Round trip"], ["odometerStart", "Start odometer"], ["odometerEnd", "End odometer"], ["miles", "Miles"], ["costPerMile", "Rate per mile"], ["totalCost", "Mileage deduction"], ["deal", "Deal"], ["notes", "Notes"]]}/>
        </WorkspaceHeading>


          <dl className="workspace-metrics">
          <Metric icon={Gauge} label="Total Miles" detail="Business miles logged">{totalMiles.toFixed(1)}</Metric>
          <Metric icon={Banknote} label="Total Deduction" detail="Tax deductible amount">${totalCost.toFixed(2)}</Metric>
          <Metric icon={ChartColumn} label="Avg Rate" detail="Per mile average">${averageCostPerMile.toFixed(2)}</Metric>
        </dl>

          {/* Add Mileage Form */}
          <div className="workspace-panel p-8 mb-8">
            <div className="flex items-center gap-3 mb-6">
              <span className="section-icon"><Plus aria-hidden="true" /></span>
              <div>
                <h2 className="text-2xl font-bold text-ink">Log New Mileage</h2>
                <p className="text-muted text-sm">Enter trip details and calculate distance automatically</p>
              </div>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Tracking Method Toggle */}
              <div className="bg-paper rounded-lg p-4">
                <label className="block text-sm font-semibold text-ink mb-3">Tracking Method</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setTrackingMethod('address')}
                    className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all ${
                      trackingMethod === 'address'
                        ? 'bg-forest text-white shadow-md'
                        : 'bg-white text-ink border border-rule hover:bg-paper'
                    }`}
                  >
                    Address-based
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrackingMethod('odometer')}
                    className={`flex-1 px-4 py-2 rounded-lg font-medium transition-all ${
                      trackingMethod === 'odometer'
                        ? 'bg-forest text-white shadow-md'
                        : 'bg-white text-ink border border-rule hover:bg-paper'
                    }`}
                  >
                    Odometer-based
                  </button>
                </div>
              </div>

              {/* Address-based inputs */}
              {trackingMethod === 'address' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="relative">
                    <label className="block text-sm font-semibold text-ink mb-2">Begin Address</label>
                    <input 
                      type="text" 
                      name="beginAddress" 
                      value={form.beginAddress} 
                      onChange={handleChange} 
                      className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                      required={trackingMethod === 'address'}
                      autoComplete="off" 
                      placeholder="Enter starting address"
                    />
                    {beginSuggestions.length > 0 && (
                      <ul className="absolute z-10 bg-white border border-rule rounded-lg w-full mt-1 shadow-lg max-h-40 overflow-y-auto">
                        {beginSuggestions.map((s, i) => (
                          <li key={i} className="px-4 py-3 hover:bg-mist cursor-pointer transition-colors" onClick={() => selectBegin(s)}>{s}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  
                  <div className="relative">
                    <label className="block text-sm font-semibold text-ink mb-2">End Address</label>
                    <input 
                      type="text" 
                      name="endAddress" 
                      value={form.endAddress} 
                      onChange={handleChange} 
                      className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                      required={trackingMethod === 'address'}
                      autoComplete="off" 
                      placeholder="Enter destination address"
                    />
                    {endSuggestions.length > 0 && (
                      <ul className="absolute z-10 bg-white border border-rule rounded-lg w-full mt-1 shadow-lg max-h-40 overflow-y-auto">
                        {endSuggestions.map((s, i) => (
                          <li key={i} className="px-4 py-3 hover:bg-mist cursor-pointer transition-colors" onClick={() => selectEnd(s)}>{s}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {/* Odometer-based inputs */}
              {trackingMethod === 'odometer' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-ink mb-2">Start Odometer</label>
                    <NumberField
                      name="odometerStart" 
                      value={form.odometerStart} 
                      onValueChange={(value, name) => { setCalculatedMiles(null); setForm(previous => ({ ...previous, [name]: value })); }}
                      className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                      required={trackingMethod === 'odometer'}
                      placeholder="e.g., 12,345"
                      step="0.1"
                      min="0"
                    />
                    <p className="text-xs text-muted mt-1">Beginning of day reading</p>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-semibold text-ink mb-2">End Odometer</label>
                    <NumberField
                      name="odometerEnd" 
                      value={form.odometerEnd} 
                      onValueChange={(value, name) => { setCalculatedMiles(null); setForm(previous => ({ ...previous, [name]: value })); }}
                      className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                      required={trackingMethod === 'odometer'}
                      placeholder="e.g., 12,450"
                      step="0.1"
                      min="0"
                    />
                    <p className="text-xs text-muted mt-1">End of day reading</p>
                  </div>
                </div>
              )}

              {trackingMethod === 'address' && (
                <div className="flex items-center gap-3 p-3 bg-paper rounded-lg">
                  <input 
                    type="checkbox" 
                    name="roundTrip" 
                    checked={form.roundTrip} 
                    onChange={handleChange} 
                    id="roundTrip" 
                    className="w-4 h-4 text-forest rounded focus:ring-forest"
                  />
                  <label htmlFor="roundTrip" className="text-sm font-medium text-ink">Round Trip</label>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Cost per Mile</label>
                  <NumberField
                    name="costPerMile" 
                    value={form.costPerMile} 
                    onValueChange={(value, name) => { dateTouched.current = true; setForm(previous => ({ ...previous, [name]: value })); }}
                    step="any"
                    min="0" 
                    className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all"
                    required 
                  />
                  <p className="text-xs text-muted mt-1">{mileageRate(form.date) === undefined ? "Enter a rate for this trip date." : "IRS business rate for this date: $" + mileageRate(form.date) + "/mile"}</p>
                </div>
                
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
                  <label className="block text-sm font-semibold text-ink mb-2">Tag to Deal (optional)</label>
                  <DealPicker uid={user.uid} label={form.deal} id={form.dealId} onSelect={(deal,dealId)=>setForm(f=>({...f,deal,dealId}))}/>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-ink mb-2">Notes (optional)</label>
                <textarea 
                  name="notes" 
                  value={form.notes} 
                  onChange={handleChange} 
                  rows={3}
                  placeholder="Additional trip details..." 
                  className="w-full px-4 py-3 border border-rule rounded-lg focus:ring-2 focus:ring-forest focus:border-transparent transition-all resize-none"
                />
              </div>

              <div className="space-y-4">
                {error && (
                  <div className="bg-danger-soft border border-danger-line text-danger px-4 py-3 rounded-lg text-sm">
                    {error}
                  </div>
                )}
                
                <div className="flex gap-4">
                  <button 
                    type="button" 
                    onClick={handleCalculateMiles} 
 disabled={calculating || (trackingMethod === 'address' && (!form.beginAddress || !form.endAddress)) || (trackingMethod === 'odometer' && (!form.odometerStart || !form.odometerEnd))}
                    className="flex-1 bg-paper text-ink px-6 py-3 rounded-lg font-semibold shadow hover:bg-rule transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {calculating ? "Calculating..." : "Calculate Miles"}
                  </button>
                  
                  <button 
                    type="submit" 
 disabled={submitting || (!calculatedMiles && ((trackingMethod === 'address' && (!form.beginAddress || !form.endAddress)) || (trackingMethod === 'odometer' && (!form.odometerStart || !form.odometerEnd))))}
                    className="flex-1 bg-forest text-white px-6 py-3 rounded-lg font-semibold transition-all disabled:opacity-60 disabled:cursor-not-allowed "
                  >
                    {submitting ? "Adding..." : "Add Mileage Entry"}
                  </button>
                </div>
                
                {calculatedMiles !== null && (
                  <div className="bg-mist border border-rule text-forest px-4 py-3 rounded-lg text-sm text-center font-semibold">
                    {calculatedMiles.toFixed(2)} miles {trackingMethod === 'address' && form.roundTrip ? "(round trip)" : ""}
                  </div>
                )}
              </div>
            </form>
          </div>

          {/* Mileage Entries Table */}
          <div className="workspace-panel p-8">
            <div className="flex items-center gap-3 mb-6">
              <span className="section-icon"><ClipboardList aria-hidden="true" /></span>
              <div>
                <h2 className="text-2xl font-bold text-ink">Mileage History</h2>
                <p className="text-muted text-sm">{mileageEntries.length} trip{mileageEntries.length !== 1 ? 's' : ''} logged</p>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-paper border-b border-rule">
                    <th className="px-4 py-3 text-left font-semibold text-ink">Date</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Details</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Miles</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Rate</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Total</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Deal</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Notes</th>
                    <th className="px-4 py-3 text-left font-semibold text-ink">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {mileageEntries.map((entry) => (
                    <tr key={entry.id} className="border-b border-rule hover:bg-paper transition-colors">
                      <td className="px-4 py-3 text-muted">{String(entry.date ?? "")}</td>
                      <td className="px-4 py-3">
                        {entry.odometerStart != null && entry.odometerEnd != null ? (
                          <div className="text-sm">
                            <div className="font-medium">Odometer</div>
                            <div className="text-muted">
                              {entry.odometerStart} → {entry.odometerEnd}
                            </div>
                          </div>
                        ) : (
                          <div className="text-sm">
                            <div className="font-medium">Address</div>
                            <div className="text-muted">
                              {String(entry.beginAddress ?? "").split(',')[0]} → {String(entry.endAddress ?? "").split(',')[0]}
                            </div>
                          </div>
                        )}
                        {entry.roundTrip && entry.odometerStart == null && (
                          <div className="text-xs text-forest font-medium mt-1">Round Trip</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-semibold text-forest">{(entry.miles || 0).toFixed(1)}</td>
                      <td className="px-4 py-3 text-muted">${(entry.costPerMile || 0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:4})}</td>
                      <td className="px-4 py-3 font-semibold text-forest">${(entry.totalCost || 0).toFixed(2)}</td>
                      <td className="px-4 py-3 text-muted">{String(entry.deal ?? "") || "-"}</td>
                      <td className="px-4 py-3 text-muted max-w-xs truncate" title={String(entry.notes ?? "")}>
                        {String(entry.notes ?? "") || "-"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => openEditModal(entry)}
                          className="text-forest hover:text-forest font-medium mr-2"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(entry.id)}
 disabled={deletingId === entry.id}
                          className="text-danger hover:text-danger font-medium disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                        >
                          {deletingId === entry.id ? "Deleting..." : "Delete"}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {mileageEntries.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center text-muted py-8">
                        <div className="flex flex-col items-center gap-2">
                          <span className="text-4xl"><Gauge aria-hidden="true" className="line-icon" /></span>
                          <p className="text-lg font-medium">No mileage entries yet</p>
                          <p className="text-sm">Log your first trip to get started!</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {/* Edit Mileage Modal */}
        {editModalOpen && editingEntry && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="workspace-dialog p-8 w-full max-w-lg relative">
              <button onClick={closeEditModal} className="absolute top-4 right-4 text-muted hover:text-ink text-2xl">&times;</button>
              <h3 className="text-2xl font-bold mb-4">Edit Mileage Entry</h3>
              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Date</label>
                  <input type="date" name="date" value={editForm.date || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-rule rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Begin Address</label>
                  <input type="text" name="beginAddress" disabled={editingEntry.odometerStart != null} value={editForm.beginAddress || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-rule rounded-lg" required />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">End Address</label>
                  <input type="text" name="endAddress" disabled={editingEntry.odometerStart != null} value={editForm.endAddress || ''} onChange={handleEditChange} className="w-full px-4 py-3 border border-rule rounded-lg" required />
                </div>
                {editingEntry.odometerStart == null && (
                  <div className="flex items-center gap-3">
                    <input type="checkbox" name="roundTrip" checked={!!editForm.roundTrip} onChange={handleEditChange} id="editRoundTrip" className="w-4 h-4 text-forest rounded focus:ring-forest" />
                    <label htmlFor="editRoundTrip" className="text-sm font-medium text-ink">Round Trip</label>
                  </div>
                )}
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Miles</label>
                  <NumberField min="0" step="any" name="miles" value={editForm.miles ?? ''} onValueChange={(value, name) => setEditForm(previous => ({ ...previous, [name]: value }))} className="w-full px-4 py-3 border border-rule rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Cost per Mile</label>
                  <NumberField step="any" min="0" name="costPerMile" value={editForm.costPerMile ?? ''} onValueChange={(value, name) => setEditForm(previous => ({ ...previous, [name]: value }))} className="w-full px-4 py-3 border border-rule rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Total Cost</label>
                  <NumberField readOnly name="totalCost" value={(Number(editForm.costPerMile||0)*Number(editForm.miles||0)).toFixed(2)} className="w-full px-4 py-3 border border-rule rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Deal</label>
                  <DealPicker uid={user.uid} label={editForm.deal||""} id={editForm.dealId} onSelect={(deal,dealId)=>setEditForm(f=>({...f,deal,dealId}))}/>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-ink mb-2">Notes</label>
                  <textarea name="notes" value={editForm.notes || ''} onChange={handleEditChange} rows={3} className="w-full px-4 py-3 border border-rule rounded-lg resize-none" />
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
