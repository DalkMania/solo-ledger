import { COMMON_PAYMENT_TERMS_DAYS } from "@solo-ledger/shared";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PaymentTermsSelectProps = {
  id?: string;
  value: number;
  onChange: (days: number) => void;
};

function formatTermLabel(days: number): string {
  return days === 0
    ? "Due on Receipt (0 days)"
    : `Net ${days} (${days} days)`;
}

export function PaymentTermsSelect({ id, value, onChange }: PaymentTermsSelectProps) {
  const isPreset = (COMMON_PAYMENT_TERMS_DAYS as readonly number[]).includes(value);
  const [customMode, setCustomMode] = useState(!isPreset);

  const selectValue = customMode || !isPreset
    ? "custom"
    : String(value);

  return (
    <div className="flex items-center gap-2">
      <Select
        value={selectValue}
        onValueChange={(next: string | null) => {
          if (!next)
            return;
          if (next === "custom") {
            setCustomMode(true);
            return;
          }
          setCustomMode(false);
          onChange(Number(next));
        }}
      >
        <SelectTrigger id={id} className="w-full tabular-nums">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {COMMON_PAYMENT_TERMS_DAYS.map(days => (
            <SelectItem key={days} value={String(days)} label={formatTermLabel(days)}>
              {formatTermLabel(days)}
            </SelectItem>
          ))}
          <SelectItem value="custom" label="Custom days...">
            Custom days...
          </SelectItem>
        </SelectContent>
      </Select>

      {selectValue === "custom" && (
        <Input
          type="number"
          min={0}
          max={180}
          value={value}
          onChange={e => onChange(Math.max(0, Math.min(180, Number(e.target.value) || 0)))}
          className="w-24 shrink-0 tabular-nums"
          placeholder="Days"
        />
      )}
    </div>
  );
}
