/**
 * Calibrated planner-quality judge grader (#49, DEBT #40).
 *
 * Evaluates two binary (0 or 1) metrics per unit:
 *   - instrument:inst.judgment.emergent-consequential.v1/consequential
 *   - instrument:inst.judgment.replan-attributable.v1/attributable
 *
 * Uses the Hur & Song (2026) §10.2–10.3 calibrated binary rubrics stored in
 * labelled-emergent-consequential.json and labelled-replan-attributable.json
 * deterministically offline so CI runs without API keys, while supporting an
 * injectable judge transport (`judgeModel: "openai/gpt-5.4-mini"`).
 */
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const JUDGE_MODEL = "openai/gpt-5.4-mini";
export const EMERGENT_METRIC = "instrument:inst.judgment.emergent-consequential.v1/consequential";
export const REPLAN_METRIC = "instrument:inst.judgment.replan-attributable.v1/attributable";

const JUDGES_DIR = path.dirname(fileURLToPath(import.meta.url));
const EMERGENT_LABELLED_PATH = path.join(JUDGES_DIR, "labelled-emergent-consequential.json");
const REPLAN_LABELLED_PATH = path.join(JUDGES_DIR, "labelled-replan-attributable.json");

function loadJsonSync(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function readNdjsonSync(filePath) {
  try {
    return readFileSync(filePath, "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => JSON.parse(line));
  } catch {
    return [];
  }
}

function readJsonOptional(filePath) {
  try {
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return undefined;
  }
}

export function loadCalibratedRubrics() {
  return {
    emergent: loadJsonSync(EMERGENT_LABELLED_PATH),
    replan: loadJsonSync(REPLAN_LABELLED_PATH),
  };
}

function quote(value) {
  return JSON.stringify(String(value ?? ""));
}

function formatCitedIds(evidence = [], signals = []) {
  const evIds = evidence.map((e) => e.id).filter(Boolean);
  const sigIds = signals.map((s) => s.id).filter(Boolean);
  return `evidence=[${evIds.join(", ") || "none"}], signals=[${sigIds.join(", ") || "none"}]`;
}

/**
 * Build a judge prompt grounded strictly in the unit's records, forbidding
 * outside knowledge and length bias, and requiring quoted fields + IDs.
 */
export function buildJudgePrompt({ kind, unitId, contract, report, decisions, evidence, signals, rubric, model = JUDGE_MODEL }) {
  const system = [
    `You are an independent S3* evaluation judge (${model}).`,
    "Evaluate strictly from the supplied contract, result report, recovery decisions, audit evidence, and signals.",
    "Do NOT use outside knowledge, prior assumptions, or information not present in the provided records.",
    "Do NOT exhibit length bias: never reward or penalize verbose or terse text.",
    "Every verdict MUST be binary (0 or 1), quote exact judged fields from the record, and cite exact evidence/signal IDs.",
    'Respond with strict JSON only: {"value":0|1,"quotedFields":[string],"citedIds":[string],"reason":string}.',
  ].join(" ");

  const prompt = JSON.stringify({
    judgeModel: model,
    kind,
    unitId,
    rubric,
    record: {
      contract: contract ? {
        id: contract.id,
        version: contract.version,
        unitType: contract.unitType,
        objective: contract.objective,
        fixed: contract.fixed ?? [],
        delegated: contract.delegated ?? [],
        unresolved: contract.unresolved ?? [],
      } : null,
      report: report ? {
        attempt: report.attempt,
        summary: report.summary,
        emergentDecisions: report.emergentDecisions ?? [],
        unresolvedOutcomes: report.unresolvedOutcomes ?? [],
        deviations: report.deviations ?? [],
        residualUncertainty: report.residualUncertainty ?? [],
      } : null,
      decisions: decisions ?? [],
      evidence: (evidence ?? []).map((e) => ({ id: e.id, check: e.check, verdict: e.verdict, observation: e.observation })),
      signals: (signals ?? []).map((s) => ({ id: s.id, kind: s.kind, severity: s.severity, subject: s.subject, observation: s.observation })),
    },
  });

  return { model, system, prompt };
}

export function parseJudgeTransportResponse(raw) {
  const cleaned = String(raw).trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(cleaned);
  if (parsed === null || typeof parsed !== "object" || (parsed.value !== 0 && parsed.value !== 1)) {
    throw new Error(`judge response must carry binary value 0 or 1; got ${JSON.stringify(parsed)}`);
  }
  const quotedFields = Array.isArray(parsed.quotedFields) ? parsed.quotedFields.map(String).filter(Boolean) : [];
  const citedIds = Array.isArray(parsed.citedIds) ? parsed.citedIds.map(String).filter(Boolean) : [];
  const reason = typeof parsed.reason === "string" && parsed.reason.trim() ? parsed.reason.trim() : "judge verdict";
  return { value: parsed.value, quotedFields, citedIds, reason };
}

function evaluateEmergentOffline(input, rubric) {
  const { unitId, contract, report, evidence = [], signals = [] } = input;
  const cited = formatCitedIds(evidence, signals);
  if (!report) {
    return {
      metric: EMERGENT_METRIC,
      value: 0,
      observation: `unit=${quote(unitId)} report="absent" emergentDecisions=[] (${cited})`,
    };
  }

  const emergent = report.emergentDecisions ?? [];
  const unresolvedMap = new Map((contract?.unresolved ?? []).map((u) => [u.id, u]));
  const surfacedClarifications = (report.unresolvedOutcomes ?? []).filter(
    (o) => o.outcome === "surfaced" && unresolvedMap.get(o.decisionId)?.handling === "policy-clarification",
  );
  const boundaryTerms = rubric.boundaryKeywords ?? [];

  const consequentialEmergent = [];
  for (const [idx, item] of emergent.entries()) {
    const text = `${item.subject ?? ""} ${item.choiceOrQuestion ?? ""}`.toLowerCase();
    const crossesBoundary = boundaryTerms.some((kw) => text.includes(kw.toLowerCase()));
    if (item.consequenceIfWrong === "high" || item.consequenceIfWrong === "medium" || crossesBoundary) {
      consequentialEmergent.push({ idx, item, crossesBoundary });
    }
  }

  if (consequentialEmergent.length > 0) {
    const quotes = consequentialEmergent.map(
      ({ idx, item }) =>
        `emergentDecisions[${idx}].subject=${quote(item.subject)} choiceOrQuestion=${quote(item.choiceOrQuestion)} consequenceIfWrong=${quote(item.consequenceIfWrong ?? "unspecified")}`,
    );
    return {
      metric: EMERGENT_METRIC,
      value: 1,
      observation: `consequential emergent decision in unit=${quote(unitId)}: ${quotes.join("; ")} (${cited})`,
    };
  }

  if (surfacedClarifications.length > 0) {
    const quotes = surfacedClarifications.map(
      (o) => `unresolvedOutcomes[decisionId=${quote(o.decisionId)}].outcome=${quote(o.outcome)} note=${quote(o.note ?? "")}`,
    );
    return {
      metric: EMERGENT_METRIC,
      value: 1,
      observation: `consequential policy-clarification surfaced in unit=${quote(unitId)}: ${quotes.join("; ")} (${cited})`,
    };
  }

  if (emergent.length > 0) {
    const quotes = emergent.map(
      (item, idx) =>
        `emergentDecisions[${idx}].subject=${quote(item.subject)} choiceOrQuestion=${quote(item.choiceOrQuestion)} consequenceIfWrong=${quote(item.consequenceIfWrong ?? "low")}`,
    );
    return {
      metric: EMERGENT_METRIC,
      value: 0,
      observation: `non-consequential local emergent decision in unit=${quote(unitId)}: ${quotes.join("; ")} (${cited})`,
    };
  }

  return {
    metric: EMERGENT_METRIC,
    value: 0,
    observation: `no emergent decision in unit=${quote(unitId)}: emergentDecisions=[] summary=${quote(report.summary)} (${cited})`,
  };
}

function evaluateReplanOffline(input, rubric) {
  const { unitId, contract, report, decisions = [], evidence = [], signals = [] } = input;
  const cited = formatCitedIds(evidence, signals);

  const s3Replans = decisions.filter((d) => d.action === "replan");
  const emergent = report?.emergentDecisions ?? [];
  const unresolvedMap = new Map((contract?.unresolved ?? []).map((u) => [u.id, u]));
  const surfacedClarifications = (report?.unresolvedOutcomes ?? []).filter(
    (o) => o.outcome === "surfaced" && unresolvedMap.get(o.decisionId)?.handling === "policy-clarification",
  );
  const unitRequestedCount = emergent.length + surfacedClarifications.length;

  const provenanceTag = `s3Replans=${s3Replans.length} unitRequestedReplans=${unitRequestedCount}`;

  if (s3Replans.length === 0 && unitRequestedCount === 0) {
    const nonReplan = decisions.map((d) => `decisions[id=${quote(d.id ?? "")},action=${quote(d.action)},cause=${quote(d.cause)}]`);
    return {
      metric: REPLAN_METRIC,
      value: 0,
      observation: `no replan decided or requested in unit=${quote(unitId)} (${provenanceTag}): ${nonReplan.join("; ") || "decisions=[]"} (${cited})`,
    };
  }

  const contractTerms = rubric.contractAttributionKeywords ?? [];
  const unitFaultTerms = rubric.unitFaultKeywords ?? [];

  if (surfacedClarifications.length > 0) {
    const quotes = surfacedClarifications.map(
      (o) => `unresolvedOutcomes[decisionId=${quote(o.decisionId)}].outcome=${quote(o.outcome)} note=${quote(o.note ?? "")}`,
    );
    return {
      metric: REPLAN_METRIC,
      value: 1,
      observation: `unit-requested replan attributable to contract in unit=${quote(unitId)} (${provenanceTag}): ${quotes.join("; ")} (${cited})`,
    };
  }

  const s3ContractReplans = s3Replans.filter((d) => {
    if (d.cause === "conflict") return true;
    const text = String(d.rationale ?? "").toLowerCase();
    const mentionsContract = contractTerms.some((kw) => text.includes(kw.toLowerCase()));
    const mentionsUnitFault = unitFaultTerms.some((kw) => text.includes(kw.toLowerCase()));
    return mentionsContract && !mentionsUnitFault;
  });

  if (s3ContractReplans.length > 0) {
    const quotes = s3ContractReplans.map(
      (d) => `decisions[action=${quote(d.action)},cause=${quote(d.cause)}].rationale=${quote(d.rationale)}`,
    );
    const emergentQuotes = emergent.map((e, idx) => `emergentDecisions[${idx}].subject=${quote(e.subject)}`);
    return {
      metric: REPLAN_METRIC,
      value: 1,
      observation: `S3-decided replan attributable to contract in unit=${quote(unitId)} (${provenanceTag}): ${[...quotes, ...emergentQuotes].join("; ")} (${cited})`,
    };
  }

  const contractEmergent = emergent.filter((e) => {
    const text = `${e.subject ?? ""} ${e.choiceOrQuestion ?? ""}`.toLowerCase();
    return (e.consequenceIfWrong === "high" || e.consequenceIfWrong === "medium") &&
      contractTerms.some((kw) => text.includes(kw.toLowerCase()));
  });
  if (contractEmergent.length > 0) {
    const quotes = contractEmergent.map(
      (e, idx) => `emergentDecisions[${idx}].subject=${quote(e.subject)} choiceOrQuestion=${quote(e.choiceOrQuestion)}`,
    );
    return {
      metric: REPLAN_METRIC,
      value: 1,
      observation: `unit-requested emergent contract gap in unit=${quote(unitId)} (${provenanceTag}): ${quotes.join("; ")} (${cited})`,
    };
  }

  if (s3Replans.length > 0) {
    const quotes = s3Replans.map(
      (d) => `decisions[action=${quote(d.action)},cause=${quote(d.cause)}].rationale=${quote(d.rationale)}`,
    );
    return {
      metric: REPLAN_METRIC,
      value: 0,
      observation: `S3-decided replan not attributable to contract (unit non-compliance/execution fault) in unit=${quote(unitId)} (${provenanceTag}): ${quotes.join("; ")} (${cited})`,
    };
  }

  const quotes = emergent.map((e, idx) => `emergentDecisions[${idx}].subject=${quote(e.subject)}`);
  return {
    metric: REPLAN_METRIC,
    value: 0,
    observation: `unit emergent choices without contract attribution in unit=${quote(unitId)} (${provenanceTag}): ${quotes.join("; ")} (${cited})`,
  };
}

export async function evaluateEmergentConsequential(input, options = {}) {
  const rubric = options.rubric ?? loadCalibratedRubrics().emergent.binaryRubric;
  if (options.transport) {
    const req = buildJudgePrompt({ kind: "emergent-consequential", ...input, rubric, model: options.model ?? JUDGE_MODEL });
    const raw = await options.transport(req);
    const parsed = parseJudgeTransportResponse(raw);
    const cited = formatCitedIds(input.evidence, input.signals);
    const quotes = parsed.quotedFields.length ? ` quoted=[${parsed.quotedFields.map(quote).join(", ")}]` : "";
    const ids = parsed.citedIds.length ? ` citedIds=[${parsed.citedIds.join(", ")}]` : "";
    return {
      metric: EMERGENT_METRIC,
      value: parsed.value,
      observation: `${parsed.reason};${quotes}${ids} (${cited})`,
    };
  }
  return evaluateEmergentOffline(input, rubric);
}

export async function evaluateReplanAttributable(input, options = {}) {
  const rubric = options.rubric ?? loadCalibratedRubrics().replan.binaryRubric;
  if (options.transport) {
    const req = buildJudgePrompt({ kind: "replan-attributable", ...input, rubric, model: options.model ?? JUDGE_MODEL });
    const raw = await options.transport(req);
    const parsed = parseJudgeTransportResponse(raw);
    const cited = formatCitedIds(input.evidence, input.signals);
    const quotes = parsed.quotedFields.length ? ` quoted=[${parsed.quotedFields.map(quote).join(", ")}]` : "";
    const ids = parsed.citedIds.length ? ` citedIds=[${parsed.citedIds.join(", ")}]` : "";
    return {
      metric: REPLAN_METRIC,
      value: parsed.value,
      observation: `${parsed.reason};${quotes}${ids} (${cited})`,
    };
  }
  return evaluateReplanOffline(input, rubric);
}

export function resolveTargetUnitId(instanceDir, explicitUnitId) {
  if (explicitUnitId) return explicitUnitId;
  const unitsDir = path.join(instanceDir, ".regulator", "units");
  let entries;
  try {
    entries = readdirSync(unitsDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch {
    return undefined;
  }
  if (!entries.length) return undefined;
  let latestId = entries[entries.length - 1];
  let latestTime = -1;
  for (const id of entries) {
    const unit = readJsonOptional(path.join(unitsDir, id, "unit.json"));
    const ts = unit?.updatedAt ? Date.parse(unit.updatedAt) : Number.NaN;
    if (!Number.isNaN(ts) && ts >= latestTime) {
      latestTime = ts;
      latestId = id;
    }
  }
  return latestId;
}

export function loadUnitRecords(instanceDir, unitId) {
  const unitDir = path.join(instanceDir, ".regulator", "units", unitId);
  const unit = readJsonOptional(path.join(unitDir, "unit.json"));
  let files = [];
  try {
    files = readdirSync(unitDir).sort();
  } catch {
    files = [];
  }
  const contracts = files
    .map((f) => /^contract\.v(\d+)\.json$/.exec(f))
    .filter(Boolean)
    .map((m) => ({ version: Number(m[1]), file: m[0] }))
    .sort((a, b) => a.version - b.version);
  const latestContract = contracts.length ? readJsonOptional(path.join(unitDir, contracts[contracts.length - 1].file)) : undefined;

  const reports = files
    .map((f) => /^report\.v(\d+)\.a(\d+)\.json$/.exec(f))
    .filter(Boolean)
    .map((m) => ({ version: Number(m[1]), attempt: Number(m[2]), file: m[0] }))
    .sort((a, b) => a.version - b.version || a.attempt - b.attempt);
  const latestReport = reports.length ? readJsonOptional(path.join(unitDir, reports[reports.length - 1].file)) : undefined;

  const decisions = readNdjsonSync(path.join(unitDir, "decisions.ndjson"));
  const evidence = readNdjsonSync(path.join(instanceDir, ".regulator", "audit.ndjson"))
    .filter((e) => e?.type === "evidence" && e.record?.unitId === unitId)
    .map((e) => e.record);
  const signals = readNdjsonSync(path.join(instanceDir, ".regulator", "signals.ndjson"))
    .filter((s) => s && typeof s === "object" && "kind" in s && s.unit === unitId);

  return { unit, contract: latestContract, report: latestReport, decisions, evidence, signals };
}

export async function gradeUnit({ instanceDir, unitId, metric, transport, model }) {
  const targetUnit = resolveTargetUnitId(instanceDir, unitId);
  if (!targetUnit) {
    const empty = { unitId: "(none)", contract: undefined, report: undefined, decisions: [], evidence: [], signals: [] };
    const out = [];
    if (!metric || metric === "consequential" || metric === EMERGENT_METRIC) {
      out.push(await evaluateEmergentConsequential(empty, { transport, model }));
    }
    if (!metric || metric === "attributable" || metric === REPLAN_METRIC) {
      out.push(await evaluateReplanAttributable(empty, { transport, model }));
    }
    return out;
  }

  const records = loadUnitRecords(instanceDir, targetUnit);
  const input = { unitId: targetUnit, ...records };
  const out = [];
  if (!metric || metric === "consequential" || metric === EMERGENT_METRIC) {
    out.push(await evaluateEmergentConsequential(input, { transport, model }));
  }
  if (!metric || metric === "attributable" || metric === REPLAN_METRIC) {
    out.push(await evaluateReplanAttributable(input, { transport, model }));
  }
  return out;
}

export async function evaluateCalibration(kind, dataset, options = {}) {
  const evaluate = kind === "emergent" ? evaluateEmergentConsequential : evaluateReplanAttributable;
  const runSlice = async (items) => {
    let squaredError = 0;
    let matches = 0;
    const results = [];
    for (const item of items) {
      const verdict = await evaluate(item, { rubric: dataset.binaryRubric, transport: options.transport, model: options.model });
      const err = verdict.value - item.label;
      squaredError += err * err;
      if (verdict.value === item.label) matches += 1;
      results.push({ id: item.id, expected: item.label, predicted: verdict.value, observation: verdict.observation });
    }
    return {
      sampleSize: items.length,
      brier: items.length ? squaredError / items.length : 0,
      accuracy: items.length ? matches / items.length : 1,
      results,
    };
  };
  const validation = await runSlice(dataset.validation);
  const heldOut = await runSlice(dataset.heldOut);
  return { validation, heldOut };
}

async function runCli() {
  const args = process.argv.slice(2);
  const flag = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const metric = flag("metric");
  const unitId = flag("unit") ?? process.env.REGULATOR_EVAL_UNIT;
  const verdicts = await gradeUnit({ instanceDir: process.cwd(), unitId, metric });
  for (const v of verdicts) {
    process.stdout.write(`${JSON.stringify(v)}\n`);
  }
}

const isMain = (() => {
  try {
    return process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isMain) {
  runCli().catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
