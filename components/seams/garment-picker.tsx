"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";

export function GarmentPicker({ value, options }: {
  value: string;
  options: { value: string; label: string; href: string }[];
}) {
  const router = useRouter();
  return (
    <label className="seams-garment-picker">
      <span>Garment</span>
      <select value={value} onChange={(event) => {
        const option = options.find((option) => option.value === event.target.value);
        if (option) router.push(option.href, { scroll: false });
      }}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <ChevronDown size={14} aria-hidden="true" />
    </label>
  );
}
