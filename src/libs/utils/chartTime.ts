import { findChoice } from "./adminList.js";
import { badRequest } from "./inputChecks.js";
import { Period, startOfDay, startOfMonth } from "./shopTime.js";

//* The times to choose from above the chart of the admin home. The first one is shown when the page opens

type ChartUnit = "day" | "month";

export interface ChartTime {
  value: string; // in the address
  name: string;
  unit: ChartUnit;
  count: number; // today or this month is the last one
}

export const CHART_TIMES: ChartTime[] = [
  { value: "7d", name: "7 days", unit: "day", count: 7 },
  { value: "30d", name: "30 days", unit: "day", count: 30 },
  { value: "12m", name: "12 months", unit: "month", count: 12 },
];

const START_OF = { day: startOfDay, month: startOfMonth };

//!----- readChartTime -----//
export const readChartTime = (raw: unknown): ChartTime => {
  const value = findChoice(
    CHART_TIMES.map((time) => time.value),
    raw,
  );
  const time = CHART_TIMES.find((choice) => choice.value === value);
  if (!time) throw badRequest("Please choose 7 days, 30 days or 12 months.");
  return time;
};

//!----- getChartStarts -----//
//* The start of every day or month in the chart, the oldest first
export const getChartStarts = (
  { unit, count }: ChartTime,
  now: Date,
): Date[] =>
  Array.from({ length: count }, (_, i) => START_OF[unit](now, i - count + 1));

//!----- getChartPeriod -----//
export const getChartPeriod = (time: ChartTime, now: Date): Period => ({
  from: START_OF[time.unit](now, 1 - time.count),
  to: START_OF[time.unit](now, 1),
});
