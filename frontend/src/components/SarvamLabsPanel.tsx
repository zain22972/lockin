import { useEffect, useRef, useState } from "react";
import {
  buildAgentBlueprint,
  cleanWithDictate,
  createAgentSession,
  getAgentStatus,
  getDocAiResults,
  getDocAiStatus,
  submitDocAiParse,
  translateWithMayura,
} from "../api";
import { LANGUAGE_NAME } from "../lib/language";
import { SourceBadge } from "./SourceBadge";
import type {
  AgentBlueprintResponse,
  AgentSessionResponse,
  AgentStatusResponse,
  Character,
  DictateCleanResponse,
  DocAiContentType,
  DocAiOutputFormat,
  DocAiParseResponse,
  DocAiResultsResponse,
  DocAiStatusResponse,
  Language,
  RoastTier,
} from "../types";

interface SarvamLabsPanelProps {
  character: Character;
  language: Language;
  roastTier: RoastTier;
  botState: string;
  activeTask: string;
  onSendTaskToLockIn: (task: string) => void;
  onLaunchChecklist?: (title: string, steps: string[]) => void;
  onToast: (msg: string) => void;
  serverMode?: string | null;
}

const SAMPLE_DOCS = [
  "RAG_Embeddings_Notes.pdf",
  "DBMS_Normalization_Unit3.pdf",
  "OS_Deadlocks_Handwritten.png",
];

export function SarvamLabsPanel({
  character,
  language,
  roastTier,
  botState,
  activeTask,
  onSendTaskToLockIn,
  onLaunchChecklist,
  onToast,
  serverMode = null,
}: SarvamLabsPanelProps) {
  /* ----- Document AI skeleton state ----- */
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docInputMode, setDocInputMode] = useState<"upload" | "paste">("upload");
  const [pastedDocText, setPastedDocText] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [docViewMode, setDocViewMode] = useState<"preview" | "markdown">("preview");
  const [sampleName, setSampleName] = useState(SAMPLE_DOCS[0]);
  const [docLang, setDocLang] = useState("en-IN");
  const [docFormat, setDocFormat] = useState<DocAiOutputFormat>("md");
  const [docContentType, setDocContentType] = useState<DocAiContentType>("mixed");
  /** Token budget: how many pages go to Sarvam Vision. Kept in sessionStorage (free re-parses). */
  const [docMaxPages, setDocMaxPages] = useState<number>(() => {
    const n = Number(window.sessionStorage?.getItem("lockin_doc_max_pages"));
    return n >= 1 && n <= 50 ? n : 10;
  });
  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [docJob, setDocJob] = useState<DocAiParseResponse | null>(null);
  const [docStatus, setDocStatus] = useState<DocAiStatusResponse | null>(null);
  const [docResults, setDocResults] = useState<DocAiResultsResponse | null>(null);
  const [docTranslated, setDocTranslated] = useState<string | null>(null);
  const [docTranslating, setDocTranslating] = useState(false);

  /* ----- Sarvam Dictate state ----- */
  const [dictateFile, setDictateFile] = useState<File | null>(null);
  const [dictateText, setDictateText] = useState(
    "Um okay so basically I have my DBMS exam on Friday, uh, I need to revise BCNF normalization and like practice 5 SQL join queries, and also uh finish my project README before 10 PM.",
  );
  const [dictateLoading, setDictateLoading] = useState(false);
  const [dictateError, setDictateError] = useState<string | null>(null);
  const [dictateResult, setDictateResult] = useState<DictateCleanResponse | null>(null);

  /* ----- Voice Agent (Samvaad) skeleton state ----- */
  const [agentStatus, setAgentStatus] = useState<AgentStatusResponse | null>(null);
  const [agentTask, setAgentTask] = useState(activeTask || "Study RAG embeddings");
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [blueprint, setBlueprint] = useState<AgentBlueprintResponse | null>(null);
  const [session, setSession] = useState<AgentSessionResponse | null>(null);

  useEffect(() => {
    if (activeTask.trim()) setAgentTask(activeTask);
  }, [activeTask]);

  useEffect(() => {
    let active = true;
    getAgentStatus()
      .then((res) => {
        if (active) setAgentStatus(res);
      })
      .catch(() => {
        // Backend offline or mocked without /agent/status; panel stays usable on click.
      });
    return () => {
      active = false;
    };
  }, []);

  const docCacheRef = useRef<Map<string, DocAiParseResponse>>(new Map());

  function docCacheKey(): string {
    const f = docInputMode === "upload" ? selectedFile : null;
    const src = f ? `${f.name}:${f.size}:${f.lastModified}` : `${sampleName}:${pastedDocText.length}:${pastedDocText.slice(0, 64)}`;
    return `${src}|${docLang}|${docFormat}|${docContentType}|${docMaxPages}`;
  }

  function chooseDocPages(n: number) {
    setDocMaxPages(n);
    try {
      window.sessionStorage?.setItem("lockin_doc_max_pages", String(n));
    } catch {
      /* storage blocked */
    }
  }

  async function runDocParse() {
    setDocLoading(true);
    setDocError(null);
    try {
      const key = docCacheKey();
      const hit = docCacheRef.current.get(key);
      if (hit) {
        applyDocJob({ ...hit, cached: true, usage: { ...(hit.usage ?? {}), credits_spent: 0 } });
        onToast?.("Reused the cached parse — 0 new Sarvam pages spent.");
        return;
      }
      const job = await submitDocAiParse({
        file: docInputMode === "upload" ? selectedFile : null,
        sampleName,
        pastedText: docInputMode === "paste" ? pastedDocText : "",
        language: docLang,
        outputFormat: docFormat,
        contentType: docContentType,
        maxPages: docMaxPages,
      });
      docCacheRef.current.set(key, job);
      applyDocJob(job);
      if (!job.markdown || !job.markdown.trim()) {
        const status = await getDocAiStatus(job.job_id);
        setDocStatus(status);
        const results = await getDocAiResults(job.job_id, docFormat);
        setDocResults(results);
      }
      setDocTranslated(null);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Document AI parse failed");
    } finally {
      setDocLoading(false);
    }
  }

  /** Prefer inline extracted content (stateless/serverless-safe) and enrich with /results if needed. */
  function applyDocJob(job: DocAiParseResponse) {
    setDocJob(job);
    if (job.markdown && job.markdown.trim()) {
      {
        setDocStatus({
          job_id: job.job_id,
          status: "completed",
          pipeline: "parse",
          model: job.model,
          usage: { pages_processed: job.pages ?? 1 },
          documents: [{ filename: job.filename, status: "completed" }],
          source: job.source,
          skeleton: job.skeleton,
        });
        setDocResults({
          job_id: job.job_id,
          status: "completed",
          type: "digitise",
          output_format: job.output_format,
          model: job.model,
          filename: job.filename,
          markdown: job.markdown,
          blocks: job.blocks ?? [],
          checklist_steps: job.checklist_steps ?? [],
          suggested_task: job.suggested_task || `Study ${job.filename}`,
          pages: job.pages ?? 1,
          word_count: job.word_count ?? job.markdown.split(/\s+/).length,
          source: job.source,
          skeleton: job.skeleton,
        });
      }
    }
    setDocTranslated(null);
  }

  async function runDocTranslate() {
    if (!docResults) return;
    setDocTranslating(true);
    try {
      const res = await translateWithMayura({
        text: docResults.markdown.slice(0, 950),
        target_language: language,
      });
      setDocTranslated(res.translated_text);
      onToast(`Translated Document AI notes → ${LANGUAGE_NAME[language]} via Mayura!`);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Mayura translation failed");
    } finally {
      setDocTranslating(false);
    }
  }

  async function runDictateClean() {
    setDictateLoading(true);
    setDictateError(null);
    try {
      const res = await cleanWithDictate({
        file: dictateFile,
        filename: dictateFile?.name,
        rawText: dictateText,
        language,
      });
      setDictateResult(res);
    } catch (err) {
      setDictateError(err instanceof Error ? err.message : "Sarvam Dictate cleanup failed");
    } finally {
      setDictateLoading(false);
    }
  }

  async function runAgentBlueprint() {
    setAgentLoading(true);
    setAgentError(null);
    try {
      const [bp, sess] = await Promise.all([
        buildAgentBlueprint({
          character,
          language,
          roast_tier: roastTier,
          task: agentTask.trim() || "Study RAG embeddings",
          bot_state: botState,
        }),
        createAgentSession({
          character,
          language,
          roast_tier: roastTier,
          task: agentTask.trim() || "Study RAG embeddings",
          bot_state: botState,
        }),
      ]);
      setBlueprint(bp);
      setSession(sess);
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : "Agent skeleton request failed");
    } finally {
      setAgentLoading(false);
    }
  }

  async function copySnippet(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      onToast(`Copied ${label} ✓`);
    } catch {
      onToast("Copy blocked by browser — select text manually");
    }
  }

  return (
    <div className="labs-stack" data-testid="sarvam-labs">
      <section className="panel labs-hero">
        <div className="labs-kicker">SARVAM AI LABS · 8 / 11 PRODUCTS LIVE</div>
        <h2 className="section-title">SARVAM LABS</h2>
        <p className="labs-lead">
          Live + zero-credit mock-ready Sarvam AI studios wired into FastAPI: <b>Sarvam Document AI</b> (
          <code>sarvam-vision-v1</code>), <b>Mayura Translate</b> (<code>mayura:v1</code>),{" "}
          <b>Sarvam Dictate</b> (<code>/v2/dictate</code>), and <b>Voice Agents (Samvaad)</b>.
        </p>
      </section>

      <div className="labs-grid">
        {/* ---------- SARVAM DOCUMENT AI SKELETON ---------- */}
        <section className="panel labs-card" data-testid="doc-ai-panel">
          <div className="labs-card-head">
            <div>
              <span className="labs-badge badge-cyan">LIVE · DOCUMENT AI</span>
              <h3 className="labs-card-title">Notes / PDF → Lock In</h3>
            </div>
            <code className="labs-model-tag">sarvam-vision-v1</code>
          </div>

          <p className="muted labs-desc">
            Upload any real <b>PDF, DOCX, TXT, MD, CSV, or HTML</b> file (or paste notes) to extract and view your
            actual document content, translate it with <b>Mayura</b>, and turn it into Lock In steps. Add your Sarvam
            key in <b>Customize</b> for live <code>sarvam-vision-v1</code> OCR on scanned/handwritten pages.
          </p>

          <div className="labs-form">
            <div className="doc-mode-switch" role="tablist" aria-label="Document input mode">
              <button
                type="button"
                className={`filter-chip ${docInputMode === "upload" ? "active" : ""}`}
                onClick={() => setDocInputMode("upload")}
              >
                📁 Upload File
              </button>
              <button
                type="button"
                className={`filter-chip ${docInputMode === "paste" ? "active" : ""}`}
                onClick={() => setDocInputMode("paste")}
              >
                📝 Paste Notes
              </button>
            </div>

            {docInputMode === "upload" ? (
              <label
                className={`doc-dropzone ${dragActive ? "dragging" : ""} ${selectedFile ? "has-file" : ""}`}
                data-testid="doc-ai-dropzone"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  if (dropped) setSelectedFile(dropped);
                }}
              >
                <input
                  type="file"
                  className="doc-file-hidden"
                  data-testid="doc-ai-file-input"
                  accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.docx,.txt,.md,.csv,.json,.html,.htm,.rtf,.zip"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                />
                {selectedFile ? (
                  <div className="doc-file-pill">
                    <span>
                      📄 <b>{selectedFile.name}</b> ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost doc-clear-btn"
                      onClick={(e) => {
                        e.preventDefault();
                        setSelectedFile(null);
                      }}
                    >
                      ✕ Remove
                    </button>
                  </div>
                ) : (
                  <div className="doc-dropzone-empty">
                    <span className="doc-drop-icon">⬆️</span>
                    <strong>Drop your PDF, DOCX, TXT, or MD file here</strong>
                    <span className="muted">or click to browse your device (up to 15 MB)</span>
                  </div>
                )}
              </label>
            ) : (
              <label className="labs-field">
                <span>Paste your study notes, syllabus, or article text</span>
                <textarea
                  className="dictate-textarea"
                  rows={4}
                  value={pastedDocText}
                  onChange={(e) => setPastedDocText(e.target.value)}
                  placeholder="Paste chapter headings, lecture notes, or assignment prompt here…"
                  data-testid="doc-ai-paste-input"
                />
              </label>
            )}

            {docInputMode === "upload" && !selectedFile && (
              <div className="labs-field">
                <span>Or pick a sample syllabus</span>
                <div className="sample-chips">
                  {SAMPLE_DOCS.map((name) => (
                    <button
                      key={name}
                      type="button"
                      className={`filter-chip ${sampleName === name ? "active" : ""}`}
                      onClick={() => setSampleName(name)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="labs-row-3">
              <label className="labs-field">
                <span>Language</span>
                <select value={docLang} onChange={(e) => setDocLang(e.target.value)}>
                  <option value="en-IN">en-IN</option>
                  <option value="hi-IN">hi-IN</option>
                  <option value="kn-IN">kn-IN (ಕನ್ನಡ)</option>
                  <option value="ml-IN">ml-IN (മലയാളം)</option>
                  <option value="te-IN">te-IN (తెలుగు)</option>
                  <option value="indic">indic (auto)</option>
                </select>
              </label>

              <label className="labs-field">
                <span>Format</span>
                <select
                  value={docFormat}
                  onChange={(e) => setDocFormat(e.target.value as DocAiOutputFormat)}
                >
                  <option value="md">md</option>
                  <option value="json">json</option>
                  <option value="html">html</option>
                </select>
              </label>

              <label className="labs-field">
                <span>Content</span>
                <select
                  value={docContentType}
                  onChange={(e) => setDocContentType(e.target.value as DocAiContentType)}
                >
                  <option value="mixed">mixed</option>
                  <option value="printed">printed</option>
                  <option value="handwritten">handwritten</option>
                </select>
              </label>

              <label className="labs-field">
                <span>Pages sent (token budget)</span>
                <select
                  value={docMaxPages}
                  onChange={(e) => chooseDocPages(Number(e.target.value))}
                  data-testid="doc-ai-max-pages"
                  title="Sarvam Vision is billed per page — only these pages are sent"
                >
                  <option value={5}>first 5 pages</option>
                  <option value={10}>first 10 pages (default)</option>
                  <option value={25}>first 25 pages</option>
                  <option value={50}>first 50 pages (max)</option>
                </select>
              </label>
            </div>

            <button
              type="button"
              className="btn btn-neon"
              onClick={() => void runDocParse()}
              disabled={docLoading}
              data-testid="doc-ai-run"
            >
              {docLoading
                ? "Extracting content…"
                : selectedFile
                  ? `📄 Extract & View “${selectedFile.name}”`
                  : docInputMode === "paste" && pastedDocText.trim()
                    ? "📄 Extract Pasted Notes"
                    : "📄 Parse Document"}
            </button>
          </div>

          {docError && <p className="labs-error">⚠️ {docError}</p>}

          {docJob && docResults && (
            <div className="labs-output" data-testid="doc-ai-output">
              <div className="labs-meta-row">
                <span>
                  File: <b>{docResults.filename}</b>
                </span>
                <span>
                  Status: <b>{docStatus?.status ?? docResults.status}</b>
                </span>
                <span>
                  Job: <code>{docJob.job_id}</code>
                </span>
                <span>
                  Source: <SourceBadge source={docResults.source} mode={serverMode} compact testId="doc-source" />
                </span>
                {docResults.word_count ? (
                  <span>
                    Words: <b>{docResults.word_count}</b>
                  </span>
                ) : null}
              </div>

              <p className="doc-budget" data-testid="doc-ai-budget">
                {docJob.cached ? (
                  <b className="budget-free">♻ Cached parse · 0 pages spent</b>
                ) : (
                  <b className={docJob.usage?.credits_spent ? "budget-paid" : "budget-free"}>
                    {docJob.usage?.credits_spent
                      ? `🧾 ${docJob.usage.credits_spent} page${docJob.usage.credits_spent === 1 ? "" : "s"} sent to Sarvam Vision`
                      : "🟢 0 Sarvam pages spent (on-device extract)"}
                  </b>
                )}
                {docJob.pages_total && docJob.pages_total > 1 ? (
                  <span>
                    {" "}
                    · kept {docJob.pages_sent ?? 1} of {docJob.pages_total} pages
                    {docJob.truncated ? " (pick more pages above if you need the rest)" : ""}
                  </span>
                ) : null}
                <span>
                  {" "}
                  · ~{docJob.est_tokens ?? Math.ceil((docResults.markdown.length || 1) / 4)} tokens of text
                  {docJob.text_dropped_chars ? ` (trimmed ${docJob.text_dropped_chars.toLocaleString()} chars of repeats)` : ""}
                </span>
              </p>

              <div className="doc-view-tabs">
                <button
                  type="button"
                  className={`filter-chip ${docViewMode === "preview" ? "active" : ""}`}
                  onClick={() => setDocViewMode("preview")}
                >
                  👁 Extracted Content ({docResults.blocks.length} blocks)
                </button>
                <button
                  type="button"
                  className={`filter-chip ${docViewMode === "markdown" ? "active" : ""}`}
                  onClick={() => setDocViewMode("markdown")}
                >
                  # Raw Markdown
                </button>
              </div>

              {docViewMode === "preview" && docResults.blocks.length > 0 ? (
                <div className="doc-preview-blocks" data-testid="doc-ai-preview">
                  {docResults.blocks.map((blk, idx) => (
                    <div key={blk.block_id ?? idx} className={`doc-block doc-block-${blk.label ?? "paragraph"}`}>
                      {blk.label === "section_header" ? (
                        <h4>{blk.text}</h4>
                      ) : (
                        <p>{blk.text}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <pre className="labs-code">{docResults.markdown}</pre>
              )}

              {docTranslated && (
                <div className="mayura-doc-box" data-testid="doc-ai-translated">
                  <div className="labs-sub-label">
                    🌐 Translated to {LANGUAGE_NAME[language]} via Mayura (mayura:v1)
                  </div>
                  <pre className="labs-code">{docTranslated}</pre>
                </div>
              )}

              <div className="labs-action-bar">
                {onLaunchChecklist && docResults.checklist_steps && docResults.checklist_steps.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-gold"
                    onClick={() => onLaunchChecklist(docResults.suggested_task, docResults.checklist_steps!)}
                    data-testid="doc-ai-load-checklist"
                  >
                    ✅ Load Steps into Lock In →
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onSendTaskToLockIn(docResults.suggested_task)}
                  data-testid="doc-ai-send-task"
                >
                  ⚡ Send to Lock In →
                </button>
                <button
                  type="button"
                  className="btn btn-neon"
                  onClick={() => void runDocTranslate()}
                  disabled={docTranslating}
                  data-testid="doc-ai-translate"
                >
                  {docTranslating ? "Translating…" : `🌐 Translate (${LANGUAGE_NAME[language]})`}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void copySnippet(docResults.markdown, "parsed Markdown")}
                >
                  Copy Markdown
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ---------- SARVAM DICTATE (BRAIN-DUMP -> MARKDOWN & CHECKLIST) ---------- */}
        <section className="panel labs-card" data-testid="dictate-panel">
          <div className="labs-card-head">
            <div>
              <span className="labs-badge badge-lime">LIVE · SARVAM DICTATE</span>
              <h3 className="labs-card-title">Brain-Dump → Clean Notes &amp; Checklist</h3>
            </div>
            <code className="labs-model-tag">/v2/dictate</code>
          </div>

          <p className="muted labs-desc">
            Upload a spoken lecture/kitchen voice memo or paste a messy brain-dump.{" "}
            <b>Sarvam Dictate</b> strips filler words (<code>um</code>, <code>uh</code>, <code>like</code>,{" "}
            <code>basically</code>) and turns it into crisp Markdown bullets + a 1-click Lock In checklist.
          </p>

          <div className="labs-form">
            <label className="labs-field">
              <span>Optional audio clip (WAV, MP3, WebM, M4A, OGG — up to 30s live)</span>
              <input
                type="file"
                accept="audio/*,.wav,.mp3,.webm,.m4a,.ogg"
                onChange={(e) => setDictateFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <label className="labs-field">
              <span>Or type / paste a messy spoken brain-dump</span>
              <textarea
                className="dictate-textarea"
                rows={3}
                value={dictateText}
                onChange={(e) => setDictateText(e.target.value)}
                placeholder="Um okay so basically I need to revise DBMS and like finish my slides..."
                maxLength={1000}
                data-testid="dictate-input"
              />
            </label>

            <button
              type="button"
              className="btn btn-neon"
              onClick={() => void runDictateClean()}
              disabled={dictateLoading || (!dictateFile && !dictateText.trim())}
              data-testid="dictate-run"
            >
              {dictateLoading ? "Cleaning brain-dump…" : "🎙 Clean with Sarvam Dictate"}
            </button>
          </div>

          {dictateError && <p className="labs-error">⚠️ {dictateError}</p>}

          {dictateResult && (
            <div className="labs-output" data-testid="dictate-output">
              <div className="labs-meta-row">
                <span>
                  Model: <code>{dictateResult.model}</code>
                </span>
                <span>
                  Locale: <code>{dictateResult.language_code}</code>
                </span>
                <span>
                  Fillers stripped: <b>{dictateResult.corrections.length}</b>
                </span>
                <span>
                  Source: <SourceBadge source={dictateResult.source} mode={serverMode} compact testId="dictate-source" />
                </span>
              </div>

              <pre className="labs-code">{dictateResult.clean_markdown}</pre>

              <div className="labs-action-bar">
                <button
                  type="button"
                  className="btn btn-gold"
                  onClick={() => {
                    if (onLaunchChecklist) {
                      onLaunchChecklist(dictateResult.suggested_task, dictateResult.checklist_steps);
                    } else {
                      onSendTaskToLockIn(dictateResult.suggested_task);
                    }
                  }}
                  data-testid="dictate-launch-checklist"
                >
                  ⚡ Load Checklist into Lock In →
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void copySnippet(dictateResult.clean_markdown, "Dictate Markdown")}
                >
                  Copy Notes
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ---------- SARVAM VOICE AGENT (SAMVAAD) SKELETON ---------- */}
        <section className="panel labs-card" data-testid="agent-panel">
          <div className="labs-card-head">
            <div>
              <span className="labs-badge badge-pink">SKELETON · VOICE AGENT (SAMVAAD)</span>
              <h3 className="labs-card-title">Accountability Caller Agent</h3>
            </div>
            <code className="labs-model-tag">sarvam-conv-ai-sdk</code>
          </div>

          <p className="muted labs-desc">
            Uses official <b>Sarvam Voice Agents (Samvaad)</b> (<code>saaras:v4</code> +{" "}
            <code>sarvam-105b-conversations</code> + <code>bulbul:v4-flash</code>) via <code>X-API-Key</code> and
            server-side <code>AsyncSamvaadAgent</code>.
          </p>

          <div className="labs-status-box">
            <div className="labs-status-line">
              <span className={`status-dot ${agentStatus?.configured ? "ok" : "mock"}`} />
              <span>
                Mode: <b>{agentStatus?.configured ? "Configured (SDK ready)" : "Mock Skeleton"}</b>
              </span>
            </div>
            {agentStatus && Array.isArray(agentStatus.missing_env) && agentStatus.missing_env.length > 0 && (
              <div className="muted labs-env-hint">
                Optional env vars for live Samvaad: <code>{agentStatus.missing_env.join(", ")}</code>
              </div>
            )}
          </div>

          <div className="labs-form">
            <label className="labs-field">
              <span>Accountability task for agent blueprint</span>
              <input
                type="text"
                value={agentTask}
                onChange={(e) => setAgentTask(e.target.value)}
                placeholder="e.g. Study RAG embeddings"
                maxLength={240}
              />
            </label>

            <button
              type="button"
              className="btn btn-neon"
              onClick={() => void runAgentBlueprint()}
              disabled={agentLoading}
              data-testid="agent-run"
            >
              {agentLoading ? "Building blueprint…" : "🤖 Generate Samvaad Blueprint & Session"}
            </button>
          </div>

          {agentError && <p className="labs-error">⚠️ {agentError}</p>}

          {blueprint && session && (
            <div className="labs-output" data-testid="agent-output">
              <div className="labs-meta-row">
                <span>
                  Agent: <b>{blueprint.agent_name}</b>
                </span>
                <span>
                  Speaker: <code>{blueprint.speaker}</code>
                </span>
                <span>
                  Session: <code>{session.session_id}</code>
                </span>
              </div>

              <div className="labs-transcript">
                <div className="labs-sub-label">Simulated Samvaad Call Preview (16 kHz PCM)</div>
                {session.preview_transcript.map((turn, idx) => (
                  <div key={idx} className={`labs-turn turn-${turn.role}`}>
                    <span className="turn-role">{turn.role === "agent" ? "🤖 Agent" : "🧑 You"}</span>
                    <span>{turn.text}</span>
                  </div>
                ))}
              </div>

              <details className="labs-details">
                <summary>View Python SDK Skeleton (sarvam-conv-ai-sdk)</summary>
                <pre className="labs-code">{blueprint.python_sdk_snippet}</pre>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => void copySnippet(blueprint.python_sdk_snippet, "Samvaad Python SDK snippet")}
                >
                  Copy Python SDK Snippet
                </button>
              </details>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
