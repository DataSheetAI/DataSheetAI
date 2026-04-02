/** Functions supported by the grid engine (see formula.ts). Grouped for the Formula Reference UI. */

export type FormulaEntry = {
  name: string;
  syntax: string;
  description: string;
  example?: string;
};

export type FormulaCategory = { id: string; label: string; items: FormulaEntry[] };

export const FORMULA_REFERENCE: FormulaCategory[] = [
  {
    id: "aggregate",
    label: "Aggregate & stats",
    items: [
      {
        name: "SUM",
        syntax: "SUM(range | n1, n2, …)",
        description: "Adds numeric values from ranges or arguments.",
        example: "=SUM(A1:A10)",
      },
      {
        name: "AVERAGE",
        syntax: "AVERAGE(range | …)",
        description: "Arithmetic mean of numbers.",
        example: "=AVERAGE(B2:B20)",
      },
      {
        name: "MIN",
        syntax: "MIN(range | …)",
        description: "Smallest number in arguments or range.",
        example: "=MIN(C:C)",
      },
      {
        name: "MAX",
        syntax: "MAX(range | …)",
        description: "Largest number in arguments or range.",
        example: "=MAX(D2:D100)",
      },
      {
        name: "COUNT",
        syntax: "COUNT(range | …)",
        description: "Counts cells that contain numbers.",
        example: "=COUNT(E2:E50)",
      },
      {
        name: "COUNTA",
        syntax: "COUNTA(range | …)",
        description: "Counts non-empty cells.",
        example: "=COUNTA(A:A)",
      },
    ],
  },
  {
    id: "logic",
    label: "Logical",
    items: [
      {
        name: "IF",
        syntax: "IF(condition, value_if_true, value_if_false)",
        description: "Returns one value if TRUE, another if FALSE.",
        example: '=IF(A1>0, "yes", "no")',
      },
      {
        name: "AND",
        syntax: "AND(cond1, cond2, …)",
        description: "TRUE if all conditions are TRUE.",
        example: "=AND(A1>0, B1<10)",
      },
      {
        name: "OR",
        syntax: "OR(cond1, cond2, …)",
        description: "TRUE if any condition is TRUE.",
        example: "=OR(A1=1, A1=2)",
      },
      {
        name: "NOT",
        syntax: "NOT(value)",
        description: "Reverses TRUE/FALSE.",
        example: "=NOT(A1=\"\")",
      },
    ],
  },
  {
    id: "math",
    label: "Math",
    items: [
      {
        name: "ROUND",
        syntax: "ROUND(number, digits)",
        description: "Rounds to a number of decimal places.",
        example: "=ROUND(A1, 2)",
      },
      { name: "ABS", syntax: "ABS(number)", description: "Absolute value.", example: "=ABS(A1-B1)" },
      { name: "SQRT", syntax: "SQRT(number)", description: "Square root (non-negative).", example: "=SQRT(A1)" },
    ],
  },
  {
    id: "text",
    label: "Text",
    items: [
      { name: "LEN", syntax: "LEN(text)", description: "Length of a string.", example: "=LEN(A1)" },
      { name: "UPPER", syntax: "UPPER(text)", description: "Uppercase.", example: "=UPPER(A1)" },
      { name: "LOWER", syntax: "LOWER(text)", description: "Lowercase.", example: "=LOWER(A1)" },
      { name: "TRIM", syntax: "TRIM(text)", description: "Removes leading/trailing spaces.", example: "=TRIM(A1)" },
      {
        name: "LEFT",
        syntax: "LEFT(text, num_chars)",
        description: "First num_chars characters from the left.",
        example: "=LEFT(A1, 3)",
      },
      {
        name: "RIGHT",
        syntax: "RIGHT(text, num_chars)",
        description: "Last num_chars characters.",
        example: "=RIGHT(A1, 4)",
      },
      {
        name: "MID",
        syntax: "MID(text, start, num_chars)",
        description: "Substring; start is 1-based (Excel-style).",
        example: '=MID(A1, 2, 5)',
      },
      {
        name: "CONCATENATE",
        syntax: "CONCATENATE(a, b, …) or CONCAT",
        description: "Joins text values.",
        example: '=CONCAT(A1, " ", B1)',
      },
    ],
  },
  {
    id: "ref",
    label: "Cell & sheet references",
    items: [
      {
        name: "A1 / R1C1 style",
        syntax: "A1, B2, Sheet1!C3",
        description: "Relative references. Use sheet name and ! for other sheets.",
        example: "=Sheet2!A1+5",
      },
      {
        name: "Range",
        syntax: "A1:B10",
        description: "Rectangular range for SUM, etc.",
        example: "=SUM(A1:B10)",
      },
      {
        name: "ROW",
        syntax: "ROW() or ROW(reference)",
        description: "Current row (1-based) or row of a reference/range.",
        example: "=ROW()",
      },
      {
        name: "COLUMN",
        syntax: "COLUMN() or COLUMN(reference)",
        description: "Current column (1-based) or column of reference.",
        example: "=COLUMN()",
      },
    ],
  },
  {
    id: "date",
    label: "Date & time",
    items: [
      {
        name: "TODAY",
        syntax: "TODAY()",
        description: "Serial for today’s date (no time).",
        example: "=TODAY()",
      },
      {
        name: "NOW",
        syntax: "NOW()",
        description: "Serial for current date and time.",
        example: "=NOW()",
      },
    ],
  },
];

export function allFormulaEntries(): FormulaEntry[] {
  return FORMULA_REFERENCE.flatMap((g) => g.items);
}
