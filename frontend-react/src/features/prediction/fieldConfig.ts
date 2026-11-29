import type { PharmacyRecord } from "../../api/types";

type FormKey = keyof PharmacyRecord;

export interface FieldConfig {
  key: FormKey;
  label: string;
  type: "date" | "number" | "select";
  required: boolean;
  min?: number;
  helpText: string;
  options?: string[];
}

export const fieldConfig: FieldConfig[] = [
  {
    key: "datum",
    label: "Date",
    type: "date",
    required: true,
    helpText: "Choose the observation date.",
  },
  {
    key: "Weekday Name",
    label: "Weekday Name",
    type: "select",
    required: false,
    helpText: "Optional weekday category. It may be left blank.",
    options: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  },
  ...(["M01AE", "N02BA", "N02BE", "N05B", "N05C", "R03", "R06"] as const).map((key) => ({
    key,
    label: key,
    type: "number" as const,
    min: 0,
    required: false,
    helpText: "Leave blank if unknown; blank is sent as null, not zero.",
  })),
];
