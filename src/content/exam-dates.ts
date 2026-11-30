/**
 * Exam dates. `date` (YYYY-MM-DD) is a date APPSC has announced. An exam with `date: null` and a `month` (YYYY-MM) is tentative: it is
 * expected in that month and is shown as a tentative window until the exact day is announced. Only the two prelims dates are announced
 * so far; when APPSC announces another, set its `date` (and drop `month`).
 */
import type { ExamId } from "./catalog";

export interface ExamDate {
  id: string;
  examId: ExamId;
  /** Short name used on the calendar. */
  name: string;
  /** Two-letter mark shown inside the calendar cell. */
  mark: string;
  date: string | null;
  /** Expected month (YYYY-MM) while the exact date is not announced yet. */
  month?: string;
}

export const EXAM_DATES: ExamDate[] = [
  { id: "group1-prelims", examId: "group1", name: "Group-1 Prelims", mark: "G1", date: "2027-01-24" },
  { id: "group2-prelims", examId: "group2", name: "Group-2 Prelims", mark: "G2", date: "2027-02-21" },
  { id: "group1-mains", examId: "group1", name: "Group-1 Mains", mark: "G1M", date: null, month: "2027-05" },
  { id: "group2-mains", examId: "group2", name: "Group-2 Mains", mark: "G2M", date: null, month: "2027-04" },
  { id: "aee-pcb", examId: "aee-pcb", name: "AEE · PCB", mark: "PCB", date: null, month: "2027-03" },
  { id: "aee-prtw", examId: "aee-prtw", name: "AEE · PR & TW", mark: "PRT", date: null, month: "2027-03" },
  { id: "aee-rbi", examId: "aee-rbi", name: "AEE · R&B / Irrigation", mark: "RBI", date: null, month: "2027-03" },
  { id: "aswo", examId: "aswo", name: "ASWO / ATWO", mark: "ASW", date: null, month: "2027-03" },
  { id: "eo", examId: "eo", name: "Endowment EO", mark: "EO", date: null, month: "2027-03" },
  { id: "draughtsman", examId: "draughtsman", name: "Draughtsman", mark: "DM", date: null, month: "2027-03" },
];
