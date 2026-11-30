import { API_URL } from "$lib/config.js";
import { hasMessage, t } from "$lib/i18n.svelte.js";
import { bearer, fetchReportReasons, jsonBody, send, type Failure, type Result } from "./api.js";
import { formFailure } from "./uploads.js";
import type { ReportReasons } from "./types.js";

// what someone reports, replays only take an explanation
export type ReportSubject =
  | { kind: "chart"; chartId: string }
  | { kind: "comment"; chartId: string; commentId: number }
  | { kind: "replay"; chartId: string; recordId: number };

const reportPath = (subject: ReportSubject): string =>
  subject.kind === "chart"
    ? `/v1/charts/${subject.chartId}/report`
    : subject.kind === "comment"
      ? `/v1/charts/${subject.chartId}/comments/${subject.commentId}/report`
      : `/v1/charts/${subject.chartId}/leaderboards/${subject.recordId}/report`;

// reporting the same thing again while the first report is open does nothing
export function sendReport(key: string, subject: ReportSubject, reason: string | null, explanation: string | null): Promise<Result> {
  const json = jsonBody(subject.kind === "replay" ? { explanation } : { reason, explanation });
  return send(`${API_URL}${reportPath(subject)}`, { method: "POST", headers: { ...json.headers, ...bearer(key) }, body: json.body });
}

// the api only sends reason ids, an unknown one shows as it is
export function reasonName(target: "chart" | "comment", reason: string): string {
  if (reason === "other") return t("generic.other");
  return hasMessage(`report.reasons.${target}.${reason}`) ? t(`report.reasons.${target}.${reason}`) : reason;
}

// the open report cap is the one thing the browser can't know first
export const reportFailure = (res: Failure): string =>
  res.code === "error.report.too_many" ? t("report.tooMany", [String(res.params?.limit ?? "")]) : formFailure(res);

// the reasons hardly ever change, so one request per visit is enough
let reasons: Promise<ReportReasons | null> | null = null;
export function reportReasons(): Promise<ReportReasons | null> {
  reasons ??= fetchReportReasons(fetch).then((list) => {
    if (!list) reasons = null;
    return list;
  });
  return reasons;
}
