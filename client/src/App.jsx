import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine, ArrowRight, BadgeCheck, BriefcaseBusiness, Check, CheckCircle2,
  FilePlus2, FileText, FileUp, GraduationCap, LayoutDashboard, LoaderCircle, Menu, PencilLine,
  Plus, Printer, Rocket, Search, ShieldCheck, Sparkles, Target, Trash2, UserRound, X, Zap
} from "lucide-react";
import { api, newResume } from "./api.js";
import { extractResumeDetails } from "./resumeImport.js";

const EMPTY_EXPERIENCE = () => ({ role: "", company: "", dates: "", location: "", description: "" });
const EMPTY_EDUCATION = () => ({ degree: "", school: "", dates: "", location: "" });

function getStrength(resume) {
  if (!resume) return 0;
  const checks = [
    Boolean(resume.profile.name.trim()),
    Boolean(resume.profile.title.trim()),
    Boolean(resume.profile.email.trim()),
    Boolean(resume.profile.summary.trim()),
    resume.experience.some((item) => item.role.trim() || item.description.trim()),
    resume.education.some((item) => item.degree.trim() || item.school.trim()),
    resume.skills.length >= 3
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

function getStrengthLabel(score) {
  if (score >= 85) return "Excellent";
  if (score >= 58) return "Looking good";
  if (score >= 28) return "Taking shape";
  return "Just getting started";
}

function SectionHeading({ icon: Icon, title, description, count }) {
  return (
    <div className="section-heading">
      <span className="section-icon"><Icon size={17} strokeWidth={1.8} /></span>
      <div className="section-heading-copy"><h2>{title}</h2><p>{description}</p></div>
      {count != null && <span className="section-count">{count}</span>}
    </div>
  );
}

function Field({ label, id, value, onChange, placeholder, type = "text", hint, rows, maxLength, className = "" }) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {rows
        ? <textarea id={id} value={value || ""} onChange={onChange} placeholder={placeholder} rows={rows} maxLength={maxLength} />
        : <input id={id} type={type} value={value || ""} onChange={onChange} placeholder={placeholder} maxLength={maxLength} />}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

function ResumeEntry({ index, type, value, onChange, onRemove }) {
  const isExperience = type === "experience";
  const idPrefix = `${type}-${index}`;
  return (
    <article className="entry-card">
      <div className="entry-card-heading">
        <span>{isExperience ? "Experience" : "Education"} <span className="muted-index">{String(index + 1).padStart(2, "0")}</span></span>
        <button className="icon-button remove-button" type="button" onClick={onRemove} aria-label={`Remove ${isExperience ? "experience" : "education"} ${index + 1}`}><Trash2 size={15} /></button>
      </div>
      <div className="form-grid">
        <Field id={`${idPrefix}-title`} label={isExperience ? "Job title" : "Degree / qualification"} value={isExperience ? value.role : value.degree} onChange={(event) => onChange(isExperience ? "role" : "degree", event.target.value)} placeholder={isExperience ? "e.g. Product Designer" : "e.g. B.S. Computer Science"} />
        <Field id={`${idPrefix}-org`} label={isExperience ? "Company" : "School"} value={isExperience ? value.company : value.school} onChange={(event) => onChange(isExperience ? "company" : "school", event.target.value)} placeholder={isExperience ? "e.g. Northstar Studio" : "e.g. State University"} />
        <Field id={`${idPrefix}-dates`} label="Dates" value={value.dates} onChange={(event) => onChange("dates", event.target.value)} placeholder="e.g. 2022 – Present" />
        <Field id={`${idPrefix}-location`} label="Location" value={value.location} onChange={(event) => onChange("location", event.target.value)} placeholder="City or Remote" />
        {isExperience && <Field className="field-wide" id={`${idPrefix}-impact`} label="Highlights & impact" value={value.description} onChange={(event) => onChange("description", event.target.value)} placeholder="What changed because of your work? Add outcomes, impact, or metrics." rows={3} maxLength={2500} />}
      </div>
    </article>
  );
}

function MatchScore({ result, loading, error }) {
  if (loading) return <div className="match-loading"><LoaderCircle className="spin" size={18} /><span>Comparing your profile with this role…</span></div>;
  if (error) return <div className="match-error">{error}</div>;
  if (!result) return <div className="match-empty"><Target size={19} /><span>Add a job description to see relevant keywords and suggestions.</span></div>;

  const label = result.score >= 75 ? "Strong alignment" : result.score >= 45 ? "A good foundation" : "Room to tailor";
  return (
    <div className="match-result">
      <div className="match-score-row">
        <div className="score-gauge" aria-label={`${result.score}% keyword match`}>
          <svg viewBox="0 0 42 42" aria-hidden="true">
            <circle className="score-track" cx="21" cy="21" r="17" />
            <circle className="score-value" cx="21" cy="21" r="17" strokeDasharray={`${result.score} 100`} />
          </svg>
          <span>{result.score}<small>%</small></span>
        </div>
        <div className="score-description"><strong>{label}</strong><span>{result.matchedCount} of {result.totalCount} key terms appear in your resume.</span></div>
        <BadgeCheck className="score-badge" size={20} />
      </div>
      <div className="match-keywords">
        {result.keywords.map((item) => <span className={`match-keyword ${item.matched ? "matched" : "missing"}`} key={item.word}>{item.matched ? <Check size={11} /> : <Plus size={11} />}{item.word}</span>)}
      </div>
      {result.suggestions.length > 0
        ? <p className="match-advice">If these reflect your real experience, consider including: <strong>{result.suggestions.join(", ")}</strong>.</p>
        : <p className="match-advice">Great coverage. Keep the examples specific and make sure your experience supports each skill.</p>}
      <p className="match-disclaimer">A local keyword guide—not an AI review or a guarantee of hiring outcomes.</p>
    </div>
  );
}

function ResumePreview({ resume }) {
  const { profile, experience, education, skills, template } = resume;
  const contact = [profile.email, profile.phone, profile.location, profile.website].filter(Boolean);
  const populatedExperience = experience.filter((item) => Object.values(item).some((value) => value.trim()));
  const populatedEducation = education.filter((item) => Object.values(item).some((value) => value.trim()));
  const summary = profile.summary.trim();

  return (
    <article className={`resume-paper ${template}`} aria-label="Live resume preview">
      <header className="resume-document-header">
        <h2 className={!profile.name ? "resume-placeholder-text" : ""}>{profile.name || "Your Name"}</h2>
        {!profile.title
          ? <p className="resume-document-role resume-placeholder-text">Your professional title</p>
          : <p className="resume-document-role">{profile.title}</p>}
        {contact.length > 0 && <div className="resume-contact">{contact.map((item, index) => <span key={`${item}-${index}`}>{item}</span>)}</div>}
      </header>
      {summary && <section className="resume-document-section"><h3>Profile</h3><p className="resume-summary">{summary}</p></section>}
      {populatedExperience.length > 0 && <section className="resume-document-section"><h3>Experience</h3>
        {populatedExperience.map((item, index) => <div className="resume-document-entry" key={`${item.company}-${item.role}-${index}`}>
          <div className="resume-entry-top"><strong>{item.role}</strong><span>{item.dates}</span></div>
          {(item.company || item.location) && <p className="resume-entry-subtitle">{[item.company, item.location].filter(Boolean).join(" · ")}</p>}
          {item.description && <p className="resume-entry-description">{item.description}</p>}
        </div>)}
      </section>}
      {populatedEducation.length > 0 && <section className="resume-document-section"><h3>Education</h3>
        {populatedEducation.map((item, index) => <div className="resume-document-entry" key={`${item.school}-${item.degree}-${index}`}>
          <div className="resume-entry-top"><strong>{item.degree}</strong><span>{item.dates}</span></div>
          {(item.school || item.location) && <p className="resume-entry-subtitle">{[item.school, item.location].filter(Boolean).join(" · ")}</p>}
        </div>)}
      </section>}
      {skills.length > 0 && <section className="resume-document-section"><h3>Skills</h3><div className="resume-document-skills">{skills.map((skill) => <span key={skill}>{skill}</span>)}</div></section>}
      {!profile.name && !profile.title && !summary && !populatedExperience.length && !populatedEducation.length && !skills.length && <div className="resume-blank-hint"><Sparkles size={16} /> Your resume will take shape as you add your details.</div>}
    </article>
  );
}

export default function App() {
  const [resumes, setResumes] = useState([]);
  const [draft, setDraft] = useState(null);
  const [booting, setBooting] = useState(true);
  const [saveStatus, setSaveStatus] = useState("saved");
  const [match, setMatch] = useState(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState("");
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const draftRef = useRef(null);
  const activeIdRef = useRef(null);
  const importInputRef = useRef(null);
  const revisionRef = useRef(0);
  const saveQueuedRef = useRef(false);
  const savePromiseRef = useRef(null);
  const toastTimer = useRef(null);

  const notify = useCallback((message) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  useEffect(() => {
    let active = true;
    api("/api/resumes")
      .then(({ resumes: savedResumes }) => {
        if (active) setResumes(savedResumes);
      })
      .catch(() => {
        if (active) notify("The app API is unavailable. Start the server and make sure MongoDB is connected.");
      })
      .finally(() => { if (active) setBooting(false); });
    return () => { active = false; };
  }, [notify]);

  const openResume = useCallback((resume) => {
    const next = structuredClone(resume);
    if (!Array.isArray(next.experience) || next.experience.length === 0) next.experience = [EMPTY_EXPERIENCE()];
    if (!Array.isArray(next.education) || next.education.length === 0) next.education = [EMPTY_EDUCATION()];
    draftRef.current = next;
    activeIdRef.current = next.id;
    revisionRef.current += 1;
    setDraft(next);
    setMatch(null);
    setMatchError("");
    setSaveStatus("saved");
    setMobileNavOpen(false);
  }, []);

  useEffect(() => {
    if (!draft && resumes.length > 0) openResume(resumes[0]);
  }, [draft, openResume, resumes]);

  const saveDraft = useCallback(() => {
    if (savePromiseRef.current) {
      saveQueuedRef.current = true;
      return savePromiseRef.current;
    }

    const task = (async () => {
      let success = true;
      do {
        saveQueuedRef.current = false;
        const snapshot = draftRef.current;
        if (!snapshot?.id) break;
        const revision = revisionRef.current;
        setSaveStatus("saving");
        try {
          const { resume: saved } = await api(`/api/resumes/${snapshot.id}`, {
            method: "PUT",
            body: JSON.stringify(snapshot)
          });
          setResumes((current) => current.map((item) => item.id === saved.id ? saved : item));
          if (activeIdRef.current === snapshot.id && revisionRef.current === revision) {
            draftRef.current = saved;
            setDraft(saved);
            setSaveStatus("saved");
            saveQueuedRef.current = false;
          } else if (activeIdRef.current === snapshot.id) {
            setSaveStatus("pending");
            saveQueuedRef.current = true;
          }
        } catch (error) {
          success = false;
          setSaveStatus("error");
          notify(error.message || "Resume could not be saved.");
          saveQueuedRef.current = false;
        }
      } while (saveQueuedRef.current && success);
      return success;
    })();

    savePromiseRef.current = task.finally(() => {
      savePromiseRef.current = null;
    });
    return savePromiseRef.current;
  }, [notify]);

  const createResume = useCallback(async () => {
    if (draftRef.current && saveStatus !== "saved" && !(await saveDraft())) return;
    try {
      const { resume } = await api("/api/resumes", {
        method: "POST",
        body: JSON.stringify(newResume())
      });
      setResumes((current) => [resume, ...current]);
      openResume(resume);
      notify("Your new resume is ready.");
    } catch (error) {
      notify(error.message);
    }
  }, [notify, openResume, saveDraft, saveStatus]);

  const selectResume = useCallback(async (resume) => {
    if (activeIdRef.current !== resume.id && draftRef.current && saveStatus !== "saved" && !(await saveDraft())) return;
    openResume(resume);
  }, [openResume, saveDraft, saveStatus]);

  const removeResume = useCallback(async (resume) => {
    const label = resume.profile?.name || "this resume";
    if (!window.confirm(`Delete "${label}"? This can't be undone.`)) return;
    try {
      await api(`/api/resumes/${resume.id}`, { method: "DELETE" });
      setResumes((current) => current.filter((item) => item.id !== resume.id));
      if (activeIdRef.current === resume.id) {
        activeIdRef.current = null;
        draftRef.current = null;
        setDraft(null);
      }
      notify("Resume deleted.");
    } catch (error) {
      notify(error.message);
    }
  }, [notify]);

  useEffect(() => {
    if (!draft?.id || saveStatus !== "pending") return undefined;
    const timer = window.setTimeout(() => { void saveDraft(); }, 650);
    return () => window.clearTimeout(timer);
  }, [draft, saveDraft, saveStatus]);

  useEffect(() => {
    if (!draft?.jobDescription.trim()) {
      setMatch(null);
      setMatchError("");
      setMatchLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setMatchLoading(true);
    setMatchError("");
    const timer = window.setTimeout(async () => {
      try {
        const { match: result } = await api("/api/match", {
          method: "POST",
          body: JSON.stringify({ jobDescription: draft.jobDescription, resume: draft }),
          signal: controller.signal
        });
        setMatch(result);
      } catch (error) {
        if (error.name !== "AbortError") setMatchError(error.message);
      } finally {
        if (!controller.signal.aborted) setMatchLoading(false);
      }
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [draft?.id, draft?.jobDescription, draft?.profile, draft?.experience, draft?.education, draft?.skills]);

  const updateDraft = useCallback((updater) => {
    const current = draftRef.current;
    if (!current) return;
    const next = updater(current);
    draftRef.current = next;
    revisionRef.current += 1;
    setDraft(next);
    setSaveStatus("pending");
  }, []);

  const exportJson = useCallback(() => {
    if (!draft) return;
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const filename = (draft.profile.name || "my-resume").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "my-resume";
    link.href = url;
    link.download = `${filename}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Resume data exported.");
  }, [draft, notify]);

  const importPdf = useCallback(async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const importRevision = revisionRef.current;
    setImporting(true);
    try {
      const details = await extractResumeDetails(file);
      const hasUnsavedChanges = saveStatus !== "saved" || revisionRef.current !== importRevision;
      if (draftRef.current && hasUnsavedChanges && !(await saveDraft())) return;
      const payload = {
        ...newResume(),
        ...details,
        profile: { ...newResume().profile, ...details.profile }
      };
      const { resume } = await api("/api/resumes", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setResumes((current) => [resume, ...current]);
      openResume(resume);
      notify("PDF details imported. Review the extracted fields before using your resume.");
    } catch (error) {
      notify(error.message || "PDF resume could not be imported.");
    } finally {
      setImporting(false);
    }
  }, [notify, openResume, saveDraft, saveStatus]);

  const exportPdf = useCallback(() => {
    if (draft) window.print();
  }, [draft]);

  const strength = useMemo(() => getStrength(draft), [draft]);
  const filteredResumes = resumes.filter((resume) => (resume.profile?.name || "Untitled resume").toLowerCase().includes(search.toLowerCase()));

  if (booting) return <div className="app-loading"><span className="loading-mark"><PencilLine size={20} /></span><LoaderCircle className="spin" size={20} /></div>;

  return (
    <div className="app-shell">
      <input ref={importInputRef} className="sr-only" type="file" accept="application/pdf,.pdf" aria-label="Import a PDF resume" onChange={(event) => void importPdf(event)} />
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <a className="brand" href="#" aria-label="Forma home"><span className="brand-mark"><PencilLine size={18} strokeWidth={2.2} /></span><span>forma<span className="brand-period">.</span></span></a>
        <div className="sidebar-workspace"><span className="workspace-label">WORKSPACE</span><span className="workspace-pill"><span className="workspace-avatar">F</span><span className="workspace-email">Shared workspace</span></span></div>
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <a className="nav-item active" href="#overview" onClick={() => setMobileNavOpen(false)}><LayoutDashboard size={17} />Overview</a>
          <a className="nav-item" href="#resume-editor" onClick={() => setMobileNavOpen(false)}><FileText size={17} />Resume studio<span className="nav-count">{resumes.length}</span></a>
          <a className="nav-item" href="#job-match" onClick={() => setMobileNavOpen(false)}><Target size={17} />Job match</a>
        </nav>
        <div className="resume-list-heading"><span>YOUR RESUMES</span><button className="icon-button small-add" type="button" onClick={createResume} aria-label="Create a resume"><Plus size={15} /></button></div>
        <div className="sidebar-search"><Search size={14} /><input aria-label="Search resumes" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a resume" /></div>
        <div className="sidebar-resume-list">
          {filteredResumes.length === 0
            ? <p className="sidebar-empty">{search ? "No matching resumes." : "Your resume list is ready for its first story."}</p>
            : filteredResumes.map((resume) => <div className={`resume-list-item ${draft?.id === resume.id ? "selected" : ""}`} key={resume.id}>
              <button className="resume-list-select" type="button" onClick={() => void selectResume(resume)} aria-current={draft?.id === resume.id ? "page" : undefined}>
                <span className="resume-list-icon"><FileText size={15} /></span>
                <span className="resume-list-copy"><strong>{resume.profile?.name || "Untitled resume"}</strong><small>{resume.profile?.title || "Add a professional title"}</small></span>
                {draft?.id === resume.id && <span className="list-active-dot" />}
              </button>
              <button className="resume-delete" type="button" aria-label={`Delete ${resume.profile?.name || "resume"}`} onClick={() => void removeResume(resume)}><Trash2 size={13} /></button>
            </div>)}
        </div>
        <div className="sidebar-bottom">
          <div className="privacy-card"><span className="privacy-card-icon"><ShieldCheck size={17} /></span><strong>Shared workspace</strong><p>Anyone with access to this app can view and edit saved resumes.</p></div>
          <div className="sidebar-version"><span>FORMA STUDIO</span><span>·</span><span>NO ACCOUNT REQUIRED</span></div>
        </div>
      </aside>
      {mobileNavOpen && <button className="mobile-backdrop" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" />}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" type="button" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={19} /></button><div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><strong>{draft ? "Resume studio" : "Overview"}</strong></div></div>
          <div className="topbar-right">
            <span className={`save-indicator ${saveStatus}`}><span className="save-indicator-dot" />{saveStatus === "saved" ? "All changes saved" : saveStatus === "saving" || saveStatus === "pending" ? "Saving changes…" : "Save failed"}{saveStatus === "error" && <button type="button" onClick={() => void saveDraft()}>Retry</button>}</span>
          </div>
        </header>

        <div className="page-content" id="overview">
          <section className="welcome-row">
            <div><p className="eyebrow"><Sparkles size={13} /> YOUR NEXT CHAPTER STARTS HERE</p><h1>{draft ? "Resume studio" : "A little space for what’s next."}</h1><p className="page-subtitle">{draft ? "Shape your story, tailor it to the role, and make it yours." : "Your experience has a story. Let’s make it easy to see."}</p></div>
            <div className="welcome-actions">
              <button className="button button-secondary" type="button" onClick={() => importInputRef.current?.click()} disabled={importing}><FileUp size={16} />{importing ? "Importing…" : "Import PDF"}</button>
              {draft && <button className="button button-secondary" type="button" onClick={exportJson}><ArrowDownToLine size={16} />Export data</button>}
              {draft && <button className="button button-secondary" type="button" onClick={exportPdf}><Printer size={16} />Save as PDF</button>}
              <button className="button button-dark" type="button" onClick={() => void createResume()}><Plus size={17} />New resume</button>
            </div>
          </section>

          <section className="stat-grid" aria-label="Resume overview">
            <article className="stat-card">
              <span className="stat-icon lavender"><FileText size={18} /></span>
              <div><span className="stat-label">Your resumes</span><strong className="stat-value">{resumes.length}<small> / 50</small></strong></div>
              <span className="stat-trailing">{resumes.length === 1 ? "One story at a time" : "Your stories, together"}</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon mint"><Zap size={18} /></span>
              <div><span className="stat-label">Profile strength</span><strong className="stat-value">{draft ? getStrengthLabel(strength) : "Ready when you are"}</strong></div>
              <span className="stat-trailing">{draft ? `${strength}% complete` : "Start with a resume"}</span>
            </article>
            <article className="stat-card">
              <span className="stat-icon peach"><Target size={18} /></span>
              <div><span className="stat-label">Job match</span><strong className="stat-value">{match ? `${match.score}% match` : "Find your fit"}</strong></div>
              <span className="stat-trailing">{match ? `${match.matchedCount} terms matched` : "Add a target role"}</span>
            </article>
          </section>

          {!draft && <section className="empty-dashboard">
            <div className="empty-visual">
              <div className="empty-document">
                <span className="empty-doc-label">YOUR NEXT CHAPTER</span><span className="empty-doc-title" /><span className="empty-doc-line wide" /><span className="empty-doc-line" /><span className="empty-doc-block"><span /><span /><span /></span><span className="empty-doc-heading" /><span className="empty-doc-line wide" /><span className="empty-doc-line short" />
              </div>
              <span className="floating-sparkle sparkle-a"><Sparkles size={19} /></span><span className="floating-sparkle sparkle-b"><CheckCircle2 size={20} /></span><span className="floating-sparkle sparkle-c"><FileText size={18} /></span>
            </div>
            <div className="empty-copy"><span className="empty-kicker"><Rocket size={14} /> YOUR CAREER, YOUR CANVAS</span><h2>Start with your story.<br />We’ll help with the rest.</h2><p>Create your first resume, see how it aligns with a job, and keep tailored versions together in this workspace.</p><button className="button button-dark" type="button" onClick={() => void createResume()}><FilePlus2 size={17} />Create your first resume<ArrowRight size={15} /></button><span className="empty-privacy"><ShieldCheck size={14} />No account required.</span></div>
          </section>}

          {draft && <section className="editor-layout" id="resume-editor">
            <div className="editor-column">
              <section className="editor-card">
                <SectionHeading icon={UserRound} title="Personal details" description="The essentials recruiters need to reach you." />
                <div className="form-grid editor-card-content">
                  <Field id="profile-name" label="Full name" value={draft.profile.name} onChange={(event) => updateDraft((current) => ({ ...current, profile: { ...current.profile, name: event.target.value } }))} placeholder="e.g. Alex Morgan" maxLength={100} />
                  <Field id="profile-title" label="Professional title" value={draft.profile.title} onChange={(event) => updateDraft((current) => ({ ...current, profile: { ...current.profile, title: event.target.value } }))} placeholder="e.g. Product Designer" maxLength={120} />
                  <Field id="profile-email" label="Email address" type="email" value={draft.profile.email} onChange={(event) => updateDraft((current) => ({ ...current, profile: { ...current.profile, email: event.target.value } }))} placeholder="alex@email.com" maxLength={254} />
                  <Field id="profile-phone" label="Phone" type="tel" value={draft.profile.phone} onChange={(event) => updateDraft((current) => ({ ...current, profile: { ...current.profile, phone: event.target.value } }))} placeholder="+1 (555) 000-0000" maxLength={40} />
                  <Field id="profile-location" label="Location" value={draft.profile.location} onChange={(event) => updateDraft((current) => ({ ...current, profile: { ...current.profile, location: event.target.value } }))} placeholder="City, Country" maxLength={120} />
                  <Field id="profile-website" label="LinkedIn / portfolio" value={draft.profile.website} onChange={(event) => updateDraft((current) => ({ ...current, profile: { ...current.profile, website: event.target.value } }))} placeholder="linkedin.com/in/you" maxLength={400} />
                  <Field className="field-wide" id="profile-summary" label="Professional summary" value={draft.profile.summary} onChange={(event) => updateDraft((current) => ({ ...current, profile: { ...current.profile, summary: event.target.value } }))} placeholder="In a few sentences, share what you do, what you're great at, and the impact you make." rows={4} maxLength={2500} hint="A specific, results-focused summary makes a stronger first impression." />
                </div>
              </section>

              <section className="editor-card job-card" id="job-match">
                <SectionHeading icon={Target} title="Match a job description" description="Compare your profile with the role you want." />
                <div className="editor-card-content">
                  <Field id="job-description" label="Job description" value={draft.jobDescription} onChange={(event) => updateDraft((current) => ({ ...current, jobDescription: event.target.value }))} placeholder="Paste the role requirements and responsibilities here…" rows={5} maxLength={20000} hint={`${draft.jobDescription.length.toLocaleString()} / 20,000 characters · Analyzed by your app server.`} />
                  <MatchScore result={match} loading={matchLoading} error={matchError} />
                </div>
              </section>

              <section className="editor-card">
                <SectionHeading icon={BriefcaseBusiness} title="Work experience" description="Show your impact, not just your responsibilities." count={draft.experience.length} />
                <div className="editor-card-content repeat-content">
                  {draft.experience.map((item, index) => <ResumeEntry key={`experience-${index}`} type="experience" index={index} value={item} onChange={(key, value) => updateDraft((current) => ({ ...current, experience: current.experience.map((entry, entryIndex) => entryIndex === index ? { ...entry, [key]: value } : entry) }))} onRemove={() => updateDraft((current) => ({ ...current, experience: current.experience.filter((_, entryIndex) => entryIndex !== index) }))} />)}
                  <button className="add-entry-button" type="button" onClick={() => updateDraft((current) => current.experience.length < 20 ? ({ ...current, experience: [...current.experience, EMPTY_EXPERIENCE()] }) : current)} disabled={draft.experience.length >= 20}><Plus size={15} />Add experience</button>
                </div>
              </section>

              <section className="editor-card">
                <SectionHeading icon={GraduationCap} title="Education" description="Add your academic background and credentials." count={draft.education.length} />
                <div className="editor-card-content repeat-content">
                  {draft.education.map((item, index) => <ResumeEntry key={`education-${index}`} type="education" index={index} value={item} onChange={(key, value) => updateDraft((current) => ({ ...current, education: current.education.map((entry, entryIndex) => entryIndex === index ? { ...entry, [key]: value } : entry) }))} onRemove={() => updateDraft((current) => ({ ...current, education: current.education.filter((_, entryIndex) => entryIndex !== index) }))} />)}
                  <button className="add-entry-button" type="button" onClick={() => updateDraft((current) => current.education.length < 20 ? ({ ...current, education: [...current.education, EMPTY_EDUCATION()] }) : current)} disabled={draft.education.length >= 20}><Plus size={15} />Add education</button>
                </div>
              </section>

              <section className="editor-card">
                <SectionHeading icon={Sparkles} title="Skills" description="Choose the strengths that fit your next move." count={draft.skills.length} />
                <div className="editor-card-content">
                  <div className="skill-chips">
                    {draft.skills.map((skill, index) => <span className="skill-chip" key={`${skill}-${index}`}>{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => updateDraft((current) => ({ ...current, skills: current.skills.filter((_, skillIndex) => skillIndex !== index) }))}><X size={12} /></button></span>)}
                    <input aria-label="Add a skill" placeholder={draft.skills.length ? "Add another…" : "Type a skill and press Enter"} maxLength={60} onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== ",") return;
                      event.preventDefault();
                      const skill = event.currentTarget.value.replace(/,/g, "").trim();
                      if (skill && draft.skills.length < 50 && !draft.skills.some((item) => item.toLowerCase() === skill.toLowerCase())) updateDraft((current) => ({ ...current, skills: [...current.skills, skill] }));
                      event.currentTarget.value = "";
                    }} onBlur={(event) => {
                      const skill = event.currentTarget.value.trim().replace(/,+$/, "");
                      if (skill && draft.skills.length < 50 && !draft.skills.some((item) => item.toLowerCase() === skill.toLowerCase())) updateDraft((current) => ({ ...current, skills: [...current.skills, skill] }));
                      event.currentTarget.value = "";
                    }} />
                  </div>
                  <p className="field-hint">Press Enter or comma to add each skill. Only list strengths you can support with examples.</p>
                </div>
              </section>
            </div>

            <aside className="preview-column">
              <div className="preview-toolbar">
                <div className="preview-label"><span className="live-indicator" />Live preview</div>
                <div className="preview-controls">
                  <label className="sr-only" htmlFor="resume-template">Resume template</label>
                  <select id="resume-template" value={draft.template} onChange={(event) => updateDraft((current) => ({ ...current, template: event.target.value }))}>
                    <option value="modern">Modern</option><option value="classic">Classic</option><option value="minimal">Minimal</option>
                  </select>
                  <button className="icon-button preview-print" type="button" title="Print or save as PDF" aria-label="Print or save as PDF" onClick={exportPdf}><Printer size={16} /></button>
                </div>
              </div>
              <div className="preview-paper-wrap"><ResumePreview resume={draft} /></div>
              <div className="preview-footer"><span><ShieldCheck size={13} />Saved in shared workspace</span><span>Updated just now</span></div>
              <div className="strength-card">
                <div className="strength-header"><div><span className="strength-kicker">PROFILE CHECK</span><strong>{getStrengthLabel(strength)}</strong></div><span className="strength-score">{strength}<small>%</small></span></div>
                <progress className="strength-progress" value={strength} max="100" aria-label="Profile strength" />
                <p>{strength < 100 ? "Add a little more detail to strengthen your profile." : "Your key resume sections are in great shape."}</p>
              </div>
            </aside>
          </section>}

          <footer className="app-footer"><span>Designed for your next chapter.</span><span><ShieldCheck size={12} />Saved to the shared workspace.</span></footer>
        </div>
      </main>
      {toast && <div className="toast-message" role="status"><CheckCircle2 size={16} />{toast}</div>}
    </div>
  );
}
