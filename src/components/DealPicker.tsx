"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../firebase";
export default function DealPicker({
  uid,
  label,
  id,
  onSelect,
}: {
  uid: string;
  label: string;
  id?: string;
  onSelect: (label: string, id: string) => void;
}) {
  const [rows, setRows] = useState<
      { id: string; label: string; date: string }[]
    >([]),
    [issue, setIssue] = useState("");
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "deals"), where("userId", "==", uid)),
        (s) =>
          setRows(
            s.docs
              .map((d) => ({
                id: d.id,
                label: String(d.data().address || d.data().client || d.id),
                date: String(d.data().closeDate || ""),
              }))
              .sort((a, b) => b.date.localeCompare(a.date)),
          ),
        () => setIssue("Could not load deals."),
      ),
    [uid],
  );
  const selected = rows.find((r) => r.id === id);
  return (
    <>
      <select
        aria-label="Tag to deal"
        className="w-full px-4 py-3 border border-rule rounded-lg"
        value={selected?.id || (label ? "legacy" : "")}
        onChange={(e) => {
          const r = rows.find((d) => d.id === e.target.value);
          onSelect(r?.label ?? "", r?.id ?? "");
        }}
      >
        <option value="">No deal</option>
        {!selected && label && <option value="legacy">{label}</option>}
        {rows.map((d) => (
          <option value={d.id} key={d.id}>
            {d.label} · {d.date}
          </option>
        ))}
      </select>
      {issue && <p role="alert">{issue}</p>}
    </>
  );
}
