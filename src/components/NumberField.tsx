"use client";

import { useLayoutEffect, useRef, type InputHTMLAttributes } from "react";

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange"
> & {
  value: string | number | undefined;
  onValueChange?: (value: string, name: string) => void;
};

// Keep the user's decimal precision and unfinished fraction while grouping only the integer.
function group(raw: string) {
  return raw.replace(
    /^(-?)(\d+)/,
    (_, sign: string, digits: string) =>
      sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ","),
  );
}

export default function NumberField({
  value,
  onValueChange,
  min,
  max,
  step = "any",
  name,
  ...props
}: Props) {
  const field = useRef<HTMLInputElement>(null);
  const raw = String(value ?? "");
  useLayoutEffect(() => {
    const check = document.createElement("input");
    check.type = "number";
    if (min != null) check.min = String(min);
    if (max != null) check.max = String(max);
    check.step = String(step);
    check.value = raw.endsWith(".") ? raw.slice(0, -1) : raw;
    const incomplete = raw !== "" && check.value === "";
    field.current?.setCustomValidity(
      incomplete ? "Enter a number." : check.validationMessage,
    );
  }, [raw, min, max, step]);

  return (
    <input
      {...props}
      ref={field}
      name={name}
      type="text"
      inputMode="decimal"
      value={group(raw)}
      onKeyDown={(event) => {
        const input = event.currentTarget;
        const pos = input.selectionStart ?? 0;
        if (pos !== input.selectionEnd) return;
        // Delete the adjacent digit in the same keystroke when the caret touches a comma.
        if (event.key === "Backspace" && input.value[pos - 1] === ",")
          input.setSelectionRange(Math.max(0, pos - 2), pos);
        if (event.key === "Delete" && input.value[pos] === ",")
          input.setSelectionRange(pos, pos + 2);
      }}
      onChange={(event) => {
        const input = event.currentTarget;
        const entered = input.value;
        const next = entered.replace(/,/g, "");
        if (!/^-?\d*(?:\.\d*)?$/.test(next)) return;
        const charsBeforeCaret = entered
          .slice(0, input.selectionStart ?? entered.length)
          .replace(/,/g, "").length;
        const formatted = group(next);
        let caret = 0,
          chars = 0;
        while (chars < charsBeforeCaret && caret < formatted.length) {
          if (formatted[caret++] !== ",") chars++;
        }
        input.value = formatted;
        input.setSelectionRange(caret, caret);
        onValueChange?.(next, name || "");
      }}
    />
  );
}
