export type IrsQuarterKey = "Q1" | "Q2" | "Q3" | "Q4";

const IRS_DEADLINES: Array<{
  quarter: IrsQuarterKey;
  periodLabel: string;
  month: number;
  day: number;
  nextYear?: boolean;
}> = [
  {
    quarter: "Q1",
    periodLabel: "Jan 1 – Mar 31",
    month: 4,
    day: 15,
  },
  {
    quarter: "Q2",
    periodLabel: "Apr 1 – May 31",
    month: 6,
    day: 15,
  },
  {
    quarter: "Q3",
    periodLabel: "Jun 1 – Aug 31",
    month: 9,
    day: 15,
  },
  {
    quarter: "Q4",
    periodLabel: "Sep 1 – Dec 31",
    month: 1,
    day: 15,
    nextYear: true,
  },
];

export function getNextIrsDeadline(taxYear: number) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  for (const item of IRS_DEADLINES) {
    const dueYear = item.nextYear
      ? taxYear + 1
      : taxYear;
    const dueUtc = Date.UTC(dueYear, item.month - 1, item.day);
    const diffDays = Math.ceil((dueUtc - todayUtc) / (1000 * 60 * 60 * 24));

    if (diffDays >= 0) {
      const dueDateLabel = new Date(dueUtc).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      });
      return { ...item, dueDateLabel, daysRemaining: diffDays };
    }
  }

  const q4 = IRS_DEADLINES[3]!;
  const dueUtc = Date.UTC(taxYear + 1, q4.month - 1, q4.day);
  const dueDateLabel = new Date(dueUtc).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return { ...q4, dueDateLabel, daysRemaining: null };
}
