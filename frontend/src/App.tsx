import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import "./App.css";
import { INDUSTRIES, SERVICE_CATEGORIES, TECHNOLOGY_TRENDS } from "./constants/categories";
import type {
  AIOpportunitySuggestion,
  Competitor,
  Opportunity,
  ResearchNote,
} from "./types";
import { apiRequest, errorMessage, fetchList } from "./utils/api";
import {
  countBy,
  dayKey,
  formatDay,
  monthlyActivity,
  safeUrl,
  sameText,
  todayISO,
  uniqueValues,
} from "./utils/format";
import { exportCSV, openPrintReport } from "./utils/reports";
import {
  CheckboxGroup,
  DataState,
  Drawer,
  EmptyState,
  FormattedText,
  Icon,
  PageHeader,
  SelectFilter,
  StatCard,
  Tags,
  type IconName,
} from "./components/ui";
import { BarList, ColumnChart, Donut, Panel } from "./components/charts";

// ================================
// CONSTANTS AND INITIAL FORM DATA
// ================================

type View = "dashboard" | "competitors" | "comparison" | "research" | "opportunities";
type CategoryField = "serviceCategories" | "technologyTrends";
type FieldEvent = ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>;

const NAV_ITEMS: { view: View & IconName; label: string; title: string }[] = [
  { view: "dashboard", label: "Dashboard", title: "Market intelligence" },
  { view: "competitors", label: "Competitors", title: "Competitor management" },
  { view: "comparison", label: "Comparison", title: "Competitor comparison" },
  { view: "research", label: "Research Notes", title: "Research workspace" },
  { view: "opportunities", label: "Opportunities", title: "Opportunity register" },
];

const PRIORITIES = ["High", "Medium", "Low"];
const STATUSES = ["Identified", "Evaluating", "In Progress", "Completed"];
const PRIORITY_COLORS = ["#c2410c", "#d99a06", "#3f8f63"];
const STATUS_COLORS = ["#9bc9c6", "#4ea5a1", "#0e6e6e", "#143f4a"];
const MAX_COMPARE = 4;

const initialFormData = {
  name: "",
  website: "",
  industry: "",
  location: "",
  description: "",
  services: "",
  serviceCategories: [] as string[],
  technologyTrends: [] as string[],
};

const createResearchData = (competitorId = "") => ({
  title: "",
  findings: "",
  sourceUrl: "",
  researchDate: todayISO(),
  competitorId,
  serviceCategories: [] as string[],
  technologyTrends: [] as string[],
});

const initialOpportunityData = {
  title: "",
  marketGap: "",
  description: "",
  potentialService: "",
  industry: "",
  priority: "Medium",
  status: "Identified",
  competitorId: "",
};

const initialCompetitorFilters = {
  search: "",
  industry: "",
  location: "",
  service: "",
  category: "",
  technology: "",
};

const initialResearchFilters = {
  start: "",
  end: "",
  competitorId: "",
  category: "",
  technology: "",
};

const initialOpportunityFilters = { search: "", industry: "", priority: "", status: "" };

const initialLoadState = { loading: true, error: "" };

const toggle = <T,>(list: T[], value: T) =>
  list.includes(value) ? list.filter(item => item !== value) : [...list, value];

const priorityClass = (priority: string) => `badge priority-${(priority || "").toLowerCase()}`;

/** Saved values only, listed in the same order as the constants file. */
const savedOptions = (preferred: string[], saved: string[]) => {
  const present = new Set(saved);
  return [
    ...preferred.filter(item => present.has(item)),
    ...uniqueValues(saved.filter(item => !preferred.includes(item))),
  ];
};

const describeFilters = (entries: [string, string][]) => {
  const active = entries.filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`);
  return active.length ? `Filters – ${active.join("; ")}` : "All saved records";
};

// ================================
// MAIN APP COMPONENT
// ================================

function App() {
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [researchNotes, setResearchNotes] = useState<ResearchNote[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);

  const [competitorLoad, setCompetitorLoad] = useState(initialLoadState);
  const [researchLoad, setResearchLoad] = useState(initialLoadState);
  const [opportunityLoad, setOpportunityLoad] = useState(initialLoadState);

  const [activeView, setActiveView] = useState<View>("competitors");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Competitor form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState(initialFormData);
  const [metadataLoading, setMetadataLoading] = useState(false);
  const [metadataPreview, setMetadataPreview] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const metadataRequest = useRef(0);

  // Research form
  const [showResearchForm, setShowResearchForm] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [researchData, setResearchData] = useState(() => createResearchData());

  // Opportunity form
  const [showOpportunityForm, setShowOpportunityForm] = useState(false);
  const [editingOpportunityId, setEditingOpportunityId] = useState<number | null>(null);
  const [opportunityData, setOpportunityData] = useState(initialOpportunityData);

  // Filters and selections
  const [filters, setFilters] = useState(initialCompetitorFilters);
  const [researchFilters, setResearchFilters] = useState(initialResearchFilters);
  const [opportunityFilters, setOpportunityFilters] = useState(initialOpportunityFilters);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedNoteIds, setSelectedNoteIds] = useState<number[]>([]);

  // AI features
  const [aiSummaryLoadingId, setAiSummaryLoadingId] = useState<number | null>(null);
  const [aiSummary, setAiSummary] = useState<{
    competitorName: string;
    content: string;
  } | null>(null);
  const [aiSummaryError, setAiSummaryError] = useState("");
  const [aiSuggestions, setAiSuggestions] = useState<AIOpportunitySuggestion[]>([]);
  const [aiOpportunityLoading, setAiOpportunityLoading] = useState(false);
  const [savingAISuggestion, setSavingAISuggestion] = useState<number | null>(null);
  const [savedAISuggestions, setSavedAISuggestions] = useState<number[]>([]);
  const [aiOpportunityError, setAiOpportunityError] = useState("");

  const notify = (text: string, tone: "success" | "error" = "success") =>
    setNotice({ text, tone });

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // ================================
  // DATA LOADING
  // ================================

  const fetchCompetitors = useCallback(async () => {
    setCompetitorLoad({ loading: true, error: "" });
    try {
      const data = await fetchList<Competitor>("/api/competitors");
      setCompetitors(
        data.map(item => ({
          ...item,
          services: item.services ?? [],
          serviceCategories: item.serviceCategories ?? [],
          technologyTrends: item.technologyTrends ?? [],
        }))
      );
      setCompetitorLoad({ loading: false, error: "" });
    } catch (err) {
      console.error(err);
      setCompetitorLoad({
        loading: false,
        error: `Could not load competitors. ${errorMessage(err)}`,
      });
    }
  }, []);

  const fetchResearchNotes = useCallback(async () => {
    setResearchLoad({ loading: true, error: "" });
    try {
      const data = await fetchList<ResearchNote>("/api/research-notes");
      setResearchNotes(
        data.map(item => ({
          ...item,
          serviceCategories: item.serviceCategories ?? [],
          technologyTrends: item.technologyTrends ?? [],
        }))
      );
      setResearchLoad({ loading: false, error: "" });
    } catch (err) {
      console.error(err);
      setResearchLoad({
        loading: false,
        error: `Could not load research notes. ${errorMessage(err)}`,
      });
    }
  }, []);

  const fetchOpportunities = useCallback(async () => {
    setOpportunityLoad({ loading: true, error: "" });
    try {
      setOpportunities(await fetchList<Opportunity>("/api/opportunities"));
      setOpportunityLoad({ loading: false, error: "" });
    } catch (err) {
      console.error(err);
      setOpportunityLoad({
        loading: false,
        error: `Could not load opportunities. ${errorMessage(err)}`,
      });
    }
  }, []);

  const refreshAll = useCallback(
    () => Promise.all([fetchCompetitors(), fetchResearchNotes(), fetchOpportunities()]),
    [fetchCompetitors, fetchResearchNotes, fetchOpportunities]
  );

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const competitorName = (note: ResearchNote) =>
    note.competitor?.name ??
    competitors.find(company => company.id === note.competitorId)?.name ??
    "Unknown";

  function navigate(view: View) {
    setActiveView(view);
    setMenuOpen(false);
    setNotice(null);
    window.scrollTo(0, 0);
  }

  // ================================
  // COMPETITOR FORM
  // ================================

  function handleChange(e: FieldEvent) {
    const { name, value } = e.target;
    setFormData(previous => ({ ...previous, [name]: value }));
  }

  function openCompetitorForm(company?: Competitor) {
    metadataRequest.current += 1;
    setMetadataLoading(false);
    setMetadataPreview(null);
    setFormError("");
    setEditingId(company?.id ?? null);
    setFormData(
      company
        ? {
            name: company.name,
            website: company.website ?? "",
            industry: company.industry,
            location: company.location ?? "",
            description: company.description ?? "",
            services: company.services.join(", "),
            serviceCategories: company.serviceCategories,
            technologyTrends: company.technologyTrends,
          }
        : initialFormData
    );
    setShowForm(true);
  }

  function closeCompetitorForm() {
    metadataRequest.current += 1; // ignore any metadata reply still in flight
    setShowForm(false);
    setEditingId(null);
    setFormData(initialFormData);
    setMetadataPreview(null);
  }

  async function handleFetchWebsiteMetadata() {
    const website = formData.website.trim();
    if (!website) {
      setFormError("Enter a website URL first.");
      return;
    }

    const requestId = ++metadataRequest.current;
    setMetadataLoading(true);
    setMetadataPreview(null);
    setFormError("");

    try {
      const result = await apiRequest("/api/website-metadata", "POST", { website });
      if (requestId !== metadataRequest.current) return;

      const data = (result.data ?? {}) as { title?: string; description?: string };
      setMetadataPreview({
        title: data.title || "Title not found",
        description: data.description || "Description not found",
      });

      const description = data.description;
      if (description && description !== "Description not found") {
        setFormData(previous => ({ ...previous, description }));
      }
    } catch (err) {
      console.error("Metadata extraction error:", err);
      if (requestId === metadataRequest.current) {
        setFormError(errorMessage(err, "Unable to fetch website details."));
      }
    } finally {
      if (requestId === metadataRequest.current) setMetadataLoading(false);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFormError("");

    try {
      if (!formData.name.trim()) throw new Error("Company name is required.");

      await apiRequest(
        editingId ? `/api/competitors/${editingId}` : "/api/competitors",
        editingId ? "PUT" : "POST",
        {
          name: formData.name.trim(),
          website: formData.website.trim() || null,
          industry: formData.industry.trim(),
          location: formData.location.trim() || null,
          description: formData.description.trim() || null,
          services: formData.services.split(",").map(item => item.trim()).filter(Boolean),
          serviceCategories: formData.serviceCategories,
          technologyTrends: formData.technologyTrends,
        }
      );

      notify(editingId ? "Competitor updated." : "Competitor added.");
      closeCompetitorForm();
      await refreshAll(); // research notes and opportunities show the competitor name
    } catch (err) {
      setFormError(errorMessage(err, "Failed to save competitor."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Delete this competitor and its research notes?")) return;

    try {
      await apiRequest(`/api/competitors/${id}`, "DELETE");
      setSelectedIds(previous => previous.filter(item => item !== id));
      setResearchFilters(previous =>
        previous.competitorId === String(id) ? { ...previous, competitorId: "" } : previous
      );
      notify("Competitor deleted.");
      await refreshAll();
    } catch (err) {
      notify(errorMessage(err, "Delete failed."), "error");
    }
  }

  async function handleGenerateAISummary(company: Competitor) {
    setAiSummaryLoadingId(company.id);
    setAiSummaryError("");
    setAiSummary(null);

    try {
      const result = await apiRequest("/api/ai/competitor-summary", "POST", {
        name: company.name,
        website: company.website,
        industry: company.industry,
        location: company.location,
        description: company.description,
        services: company.services,
      });

      if (!result.summary) throw new Error("The AI service returned an empty summary.");
      setAiSummary({ competitorName: company.name, content: String(result.summary) });
    } catch (err) {
      console.error("AI summary error:", err);
      setAiSummaryError(errorMessage(err, "Unable to generate the AI summary."));
    } finally {
      setAiSummaryLoadingId(null);
    }
  }

  function toggleSelection(id: number) {
    if (!selectedIds.includes(id) && selectedIds.length >= MAX_COMPARE) {
      notify(`You can compare up to ${MAX_COMPARE} competitors.`, "error");
      return;
    }
    setSelectedIds(previous => toggle(previous, id));
  }

  // ================================
  // RESEARCH WORKSPACE
  // ================================

  function handleResearchChange(e: FieldEvent) {
    const { name, value } = e.target;
    setResearchData(previous => ({ ...previous, [name]: value }));
  }

  function toggleResearchValue(field: CategoryField, value: string) {
    setResearchData(previous => ({ ...previous, [field]: toggle(previous[field], value) }));
  }

  function openResearchForm(note?: ResearchNote) {
    setFormError("");
    setEditingNoteId(note?.id ?? null);
    setResearchData(
      note
        ? {
            title: note.title,
            findings: note.findings,
            sourceUrl: note.sourceUrl ?? "",
            researchDate: dayKey(note.researchDate),
            competitorId: String(note.competitorId),
            serviceCategories: note.serviceCategories,
            technologyTrends: note.technologyTrends,
          }
        : createResearchData(
            researchFilters.competitorId || String(competitors[0]?.id ?? "")
          )
    );
    setShowResearchForm(true);
  }

  function closeResearchForm() {
    setShowResearchForm(false);
    setEditingNoteId(null);
  }

  async function handleResearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFormError("");

    try {
      if (!researchData.title.trim() || !researchData.findings.trim()) {
        throw new Error("Title and findings are required.");
      }

      await apiRequest(
        editingNoteId ? `/api/research-notes/${editingNoteId}` : "/api/research-notes",
        editingNoteId ? "PUT" : "POST",
        {
          title: researchData.title.trim(),
          findings: researchData.findings.trim(),
          sourceUrl: researchData.sourceUrl.trim() || null,
          researchDate: researchData.researchDate,
          competitorId: Number(researchData.competitorId),
          serviceCategories: researchData.serviceCategories,
          technologyTrends: researchData.technologyTrends,
        }
      );

      notify(editingNoteId ? "Research note updated." : "Research note saved.");
      closeResearchForm();
      await fetchResearchNotes();
    } catch (err) {
      setFormError(errorMessage(err, "Failed to save research."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteResearch(id: number) {
    if (!window.confirm("Delete this research note?")) return;

    try {
      await apiRequest(`/api/research-notes/${id}`, "DELETE");
      setSelectedNoteIds(previous => previous.filter(item => item !== id));
      notify("Research note deleted.");
      await fetchResearchNotes();
    } catch (err) {
      notify(errorMessage(err, "Delete failed."), "error");
    }
  }

  // ================================
  // OPPORTUNITY REGISTER
  // ================================

  function handleOpportunityChange(e: FieldEvent) {
    const { name, value } = e.target;
    setOpportunityData(previous => ({ ...previous, [name]: value }));
  }

  function openOpportunityForm(item?: Opportunity) {
    setFormError("");
    setEditingOpportunityId(item?.id ?? null);
    setOpportunityData(
      item
        ? {
            title: item.title,
            marketGap: item.marketGap,
            description: item.description,
            potentialService: item.potentialService,
            industry: item.industry,
            priority: item.priority,
            status: item.status,
            competitorId: item.competitorId ? String(item.competitorId) : "",
          }
        : initialOpportunityData
    );
    setShowOpportunityForm(true);
  }

  function closeOpportunityForm() {
    setShowOpportunityForm(false);
    setEditingOpportunityId(null);
  }

  async function handleOpportunitySubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setFormError("");

    try {
      await apiRequest(
        editingOpportunityId
          ? `/api/opportunities/${editingOpportunityId}`
          : "/api/opportunities",
        editingOpportunityId ? "PUT" : "POST",
        {
          title: opportunityData.title.trim(),
          marketGap: opportunityData.marketGap.trim(),
          description: opportunityData.description.trim(),
          potentialService: opportunityData.potentialService.trim(),
          industry: opportunityData.industry.trim(),
          priority: opportunityData.priority,
          status: opportunityData.status,
          competitorId: opportunityData.competitorId
            ? Number(opportunityData.competitorId)
            : null,
        }
      );

      notify(editingOpportunityId ? "Opportunity updated." : "Opportunity added.");
      closeOpportunityForm();
      await fetchOpportunities();
    } catch (err) {
      setFormError(errorMessage(err, "Failed to save opportunity."));
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteOpportunity(id: number) {
    if (!window.confirm("Delete this opportunity?")) return;

    try {
      await apiRequest(`/api/opportunities/${id}`, "DELETE");
      notify("Opportunity deleted.");
      await fetchOpportunities();
    } catch (err) {
      notify(errorMessage(err, "Delete failed."), "error");
    }
  }

  async function handleGenerateAIOpportunities() {
    setAiOpportunityLoading(true);
    setAiOpportunityError("");
    setAiSuggestions([]);
    setSavedAISuggestions([]);

    try {
      const result = await apiRequest("/api/ai/market-opportunities", "POST");
      if (!Array.isArray(result.data) || result.data.length === 0) {
        throw new Error("Gemini did not return any opportunity suggestions.");
      }

      setAiSuggestions(
        (result.data as Partial<AIOpportunitySuggestion>[]).map(item => ({
          title: item.title ?? "Untitled opportunity",
          marketGap: item.marketGap ?? "",
          description: item.description ?? "",
          potentialService: item.potentialService ?? "",
          industry: item.industry ?? "",
          priority: PRIORITIES.find(p => sameText(item.priority, p)) ?? "Medium",
        }))
      );
    } catch (err) {
      console.error("AI opportunity generation error:", err);
      setAiOpportunityError(errorMessage(err, "Unable to generate opportunities."));
    } finally {
      setAiOpportunityLoading(false);
    }
  }

  async function handleSaveAISuggestion(suggestion: AIOpportunitySuggestion, index: number) {
    setSavingAISuggestion(index);
    setAiOpportunityError("");

    try {
      await apiRequest("/api/opportunities", "POST", {
        ...suggestion,
        status: "Identified",
        competitorId: null,
      });
      setSavedAISuggestions(previous => [...previous, index]);
      notify(`"${suggestion.title}" saved to your opportunities.`);
      await fetchOpportunities();
    } catch (err) {
      console.error("Save AI opportunity error:", err);
      setAiOpportunityError(errorMessage(err, "Unable to save this opportunity."));
    } finally {
      setSavingAISuggestion(null);
    }
  }

  // ================================
  // FILTERING
  // ================================

  const setFilter = (key: keyof typeof filters, value: string) =>
    setFilters(previous => ({ ...previous, [key]: value }));
  const setResearchFilter = (key: keyof typeof researchFilters, value: string) =>
    setResearchFilters(previous => ({ ...previous, [key]: value }));
  const setOpportunityFilter = (key: keyof typeof opportunityFilters, value: string) =>
    setOpportunityFilters(previous => ({ ...previous, [key]: value }));

  const industries = uniqueValues(competitors.map(c => c.industry));
  const locations = uniqueValues(competitors.map(c => c.location));
  const services = uniqueValues(competitors.flatMap(c => c.services));

  const filteredCompetitors = competitors.filter(
    company =>
      company.name.toLowerCase().includes(filters.search.trim().toLowerCase()) &&
      (!filters.industry || sameText(company.industry, filters.industry)) &&
      (!filters.location || sameText(company.location, filters.location)) &&
      (!filters.service || company.services.some(s => sameText(s, filters.service))) &&
      (!filters.category || company.serviceCategories.includes(filters.category)) &&
      (!filters.technology || company.technologyTrends.includes(filters.technology))
  );

  const invalidRange = Boolean(
    researchFilters.start && researchFilters.end && researchFilters.start > researchFilters.end
  );

  // YYYY-MM-DD strings compare correctly, and both ends of the range are inclusive.
  const filteredNotes = researchNotes
    .filter(note => {
      const day = dayKey(note.researchDate);
      return (
        (!researchFilters.start || day >= researchFilters.start) &&
        (!researchFilters.end || day <= researchFilters.end) &&
        (!researchFilters.competitorId ||
          String(note.competitorId) === researchFilters.competitorId) &&
        (!researchFilters.category ||
          note.serviceCategories.includes(researchFilters.category)) &&
        (!researchFilters.technology ||
          note.technologyTrends.includes(researchFilters.technology))
      );
    })
    .sort((a, b) => dayKey(b.researchDate).localeCompare(dayKey(a.researchDate)) || b.id - a.id);

  const selectedNotes = researchNotes.filter(note => selectedNoteIds.includes(note.id));
  const allShownSelected =
    filteredNotes.length > 0 && filteredNotes.every(n => selectedNoteIds.includes(n.id));

  const filteredOpportunities = opportunities.filter(item => {
    const term = opportunityFilters.search.trim().toLowerCase();
    return (
      [item.title, item.marketGap, item.industry, item.potentialService].some(text =>
        (text ?? "").toLowerCase().includes(term)
      ) &&
      (!opportunityFilters.priority || item.priority === opportunityFilters.priority) &&
      (!opportunityFilters.status || item.status === opportunityFilters.status) &&
      (!opportunityFilters.industry || sameText(item.industry, opportunityFilters.industry))
    );
  });

  const selectedCompetitors = competitors.filter(c => selectedIds.includes(c.id));

  // ================================
  // DASHBOARD CALCULATIONS
  // ================================

  const byPriority = PRIORITIES.map((name, i) => ({
    name,
    count: opportunities.filter(o => o.priority === name).length,
    color: PRIORITY_COLORS[i],
  }));
  const byStatus = STATUSES.map((name, i) => ({
    name,
    count: opportunities.filter(o => o.status === name).length,
    color: STATUS_COLORS[i],
  }));
  const highPriorityCount = byPriority[0].count;
  const activity = monthlyActivity(researchNotes.map(n => n.researchDate));
  const recentOpportunities = [...opportunities]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  // ================================
  // REPORTS
  // ================================

  const printReport = (options: Parameters<typeof openPrintReport>[0]) => {
    if (!openPrintReport(options)) {
      notify("Allow pop-ups for this site to export the PDF.", "error");
    }
  };

  const competitorFilterText = describeFilters([
    ["Name", filters.search.trim()],
    ["Industry", filters.industry],
    ["Location", filters.location],
    ["Service", filters.service],
    ["Category", filters.category],
    ["Technology", filters.technology],
  ]);

  function exportCompetitorsCSV() {
    exportCSV(
      `MarketLens_Competitors_${todayISO()}.csv`,
      filteredCompetitors.map(c => ({
        Name: c.name,
        Website: c.website,
        Industry: c.industry,
        Location: c.location,
        Description: c.description,
        Services: c.services.join(", "),
        ServiceCategories: c.serviceCategories.join(", "),
        TechnologyTrends: c.technologyTrends.join(", "),
      }))
    );
  }

  function exportCompetitorsPDF() {
    printReport({
      fileName: `MarketLens_Competitors_${todayISO()}`,
      title: "Competitor Directory",
      subtitle: `${filteredCompetitors.length} competitors · ${competitorFilterText}`,
      sections: [
        {
          type: "table",
          columns: ["Company", "Industry", "Location", "Website", "Services", "Categories", "Technology trends"],
          rows: filteredCompetitors.map(c => [
            c.name,
            c.industry,
            c.location || "—",
            c.website || "—",
            c.services.join(", ") || "—",
            c.serviceCategories.join(", ") || "—",
            c.technologyTrends.join(", ") || "—",
          ]),
        },
      ],
    });
  }

  function exportResearchCSV(notes: ResearchNote[]) {
    exportCSV(
      `MarketLens_Research_${todayISO()}.csv`,
      notes.map(n => ({
        Title: n.title,
        Competitor: competitorName(n),
        ResearchDate: dayKey(n.researchDate),
        Findings: n.findings,
        Source: n.sourceUrl,
        ServiceCategories: n.serviceCategories.join(", "),
        TechnologyTrends: n.technologyTrends.join(", "),
      }))
    );
  }

  function exportResearchPDF(notes: ResearchNote[]) {
    printReport({
      fileName: `MarketLens_Research_${todayISO()}`,
      title: "Research Report",
      subtitle: `${notes.length} research notes`,
      sections: [
        {
          type: "entries",
          entries: notes.map(n => ({
            title: n.title,
            meta: [
              ["Competitor", competitorName(n)],
              ["Research date", formatDay(n.researchDate)],
              ["Service categories", n.serviceCategories.join(", ") || "—"],
              ["Technology trends", n.technologyTrends.join(", ") || "—"],
              ["Source", n.sourceUrl || "—"],
            ],
            body: n.findings,
          })),
        },
      ],
    });
  }

  const shared = (pick: (c: Competitor) => string[]) =>
    selectedCompetitors.length < 2
      ? []
      : uniqueValues(pick(selectedCompetitors[0])).filter(value =>
          selectedCompetitors.every(c => pick(c).some(item => sameText(item, value)))
        );

  const sharedGroups = [
    { label: "Shared services", items: shared(c => c.services) },
    { label: "Shared service categories", items: shared(c => c.serviceCategories) },
    { label: "Shared technology trends", items: shared(c => c.technologyTrends) },
  ];

  const noteCount = (id: number) => researchNotes.filter(n => n.competitorId === id).length;
  const opportunityCount = (id: number) =>
    opportunities.filter(o => o.competitorId === id).length;

  const comparisonRows: { label: string; value: (c: Competitor) => string }[] = [
    { label: "Industry", value: c => c.industry },
    { label: "Location", value: c => c.location || "Not provided" },
    { label: "Website", value: c => c.website || "Not provided" },
    { label: "Description", value: c => c.description || "Not provided" },
    { label: "Services", value: c => c.services.join(", ") || "Not provided" },
    { label: "Service categories", value: c => c.serviceCategories.join(", ") || "Not provided" },
    { label: "Technology trends", value: c => c.technologyTrends.join(", ") || "Not provided" },
    { label: "Research notes", value: c => String(noteCount(c.id)) },
    { label: "Linked opportunities", value: c => String(opportunityCount(c.id)) },
  ];

  function exportComparisonCSV() {
    exportCSV(`MarketLens_Comparison_${todayISO()}.csv`, [
      ...comparisonRows.map(row => ({
        Criteria: row.label,
        ...Object.fromEntries(
          selectedCompetitors.map(c => [`${c.name} (#${c.id})`, row.value(c)])
        ),
      })),
      ...sharedGroups.map(group => ({
        Criteria: group.label,
        ...Object.fromEntries(
          selectedCompetitors.map(c => [`${c.name} (#${c.id})`, group.items.join(", ") || "None"])
        ),
      })),
    ]);
  }

  function exportComparisonPDF() {
    printReport({
      fileName: `MarketLens_Comparison_${todayISO()}`,
      title: "Competitor Comparison Summary",
      subtitle: selectedCompetitors.map(c => c.name).join(" vs "),
      sections: [
        {
          type: "table",
          columns: ["Criteria", ...selectedCompetitors.map(c => c.name)],
          rows: comparisonRows.map(row => [row.label, ...selectedCompetitors.map(row.value)]),
        },
        {
          type: "table",
          heading: "Common ground",
          columns: ["Area", "Shared by all selected"],
          rows: sharedGroups.map(g => [g.label, g.items.join(", ") || "None"]),
        },
      ],
    });
  }

  function exportOpportunities(format: "csv" | "pdf") {
    if (format === "csv") {
      exportCSV(
        `MarketLens_Opportunities_${todayISO()}.csv`,
        filteredOpportunities.map(o => ({
          Title: o.title,
          Industry: o.industry,
          MarketGap: o.marketGap,
          Description: o.description,
          PotentialService: o.potentialService,
          Priority: o.priority,
          Status: o.status,
          Competitor: o.competitor?.name || "Not linked",
        }))
      );
      return;
    }
    printReport({
      fileName: `MarketLens_Opportunities_${todayISO()}`,
      title: "Market Opportunities",
      subtitle: `${filteredOpportunities.length} opportunities`,
      sections: [
        {
          type: "entries",
          entries: filteredOpportunities.map(o => ({
            title: o.title,
            meta: [
              ["Industry", o.industry],
              ["Potential service", o.potentialService],
              ["Priority / status", `${o.priority} / ${o.status}`],
              ["Competitor", o.competitor?.name || "Not linked"],
              ["Market gap", o.marketGap],
            ],
            body: o.description,
          })),
        },
      ],
    });
  }

  // ================================
  // RENDER
  // ================================

  const currentTitle = NAV_ITEMS.find(item => item.view === activeView)!.title;
  const anyLoading =
    competitorLoad.loading || researchLoad.loading || opportunityLoad.loading;
  const loadErrors = [competitorLoad.error, researchLoad.error, opportunityLoad.error]
    .filter(Boolean)
    .join(" ");
  const stat = (state: { error: string; loading: boolean }, count: number, value: number) =>
    count === 0 && (state.loading || state.error) ? "—" : value;

  return (
    <div className="app">
      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <div className="brand">
          <span className="brand-mark" />
          <div>
            <strong>MarketLens</strong>
            <small>Competitor intelligence</small>
          </div>
        </div>
        <nav aria-label="Main">
          {NAV_ITEMS.map(item => (
            <button
              key={item.view}
              type="button"
              className={`nav-item ${activeView === item.view ? "active" : ""}`}
              aria-current={activeView === item.view ? "page" : undefined}
              onClick={() => navigate(item.view)}
            >
              <Icon name={item.view} />
              <span>{item.label}</span>
              {item.view === "comparison" && selectedCompetitors.length > 0 && (
                <em>{selectedCompetitors.length}</em>
              )}
            </button>
          ))}
        </nav>
      </aside>

      {menuOpen && <div className="scrim" onClick={() => setMenuOpen(false)} />}

      <main className="main">
        <div className="topbar">
          <button
            type="button"
            className="icon-button menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <Icon name="menu" />
          </button>
          <span>{currentTitle}</span>
          <button
            type="button"
            className="btn btn-small"
            onClick={() => void refreshAll()}
            disabled={anyLoading}
          >
            <Icon name="refresh" />
            {anyLoading ? "Refreshing…" : "Refresh data"}
          </button>
        </div>

        <div className="content">
          {/* DASHBOARD */}
          {activeView === "dashboard" && (
            <>
              <PageHeader
                title="Market overview"
                text="Live figures from your saved competitors, research and opportunities."
              >
                <button type="button" className="btn" onClick={() => openOpportunityForm()}>
                  Add opportunity
                </button>
                <button type="button" className="btn btn-primary" onClick={() => openCompetitorForm()}>
                  <Icon name="plus" /> Add competitor
                </button>
              </PageHeader>

              {loadErrors && (
                <div className="alert alert-error" role="alert">
                  <span>{loadErrors}</span>
                </div>
              )}

              <div className="stat-grid five">
                <StatCard
                  label="Total competitors"
                  value={stat(competitorLoad, competitors.length, competitors.length)}
                  hint="Companies tracked"
                />
                <StatCard
                  label="Research notes"
                  value={stat(researchLoad, researchNotes.length, researchNotes.length)}
                  hint="Saved records"
                />
                <StatCard
                  label="Identified opportunities"
                  value={stat(opportunityLoad, opportunities.length, opportunities.length)}
                  hint={`${byStatus[0].count} still in “Identified” status`}
                />
                <StatCard
                  label="Industries covered"
                  value={stat(competitorLoad, competitors.length, industries.length)}
                  hint="Across competitors"
                />
                <StatCard
                  label="High priority"
                  value={stat(opportunityLoad, opportunities.length, highPriorityCount)}
                  hint="Opportunities to act on"
                />
              </div>

              <div className="panel-grid">
                <Panel title="Competitors by industry" text="Companies in each industry">
                  <BarList
                    data={countBy(competitors, c => [c.industry])}
                    empty="Add competitors to see this chart."
                  />
                </Panel>
                <Panel title="Competitors by service category" text="One company can appear in several">
                  <BarList
                    data={countBy(competitors, c => c.serviceCategories)}
                    empty="No service categories saved yet."
                  />
                </Panel>
                <Panel title="Technology trends" text="Competitors tagged with each trend">
                  <BarList
                    data={countBy(competitors, c => c.technologyTrends)}
                    empty="No technology trends saved yet."
                  />
                </Panel>
                <Panel title="Research activity" text="Notes per month, last 12 months">
                  <ColumnChart data={activity.buckets} empty="No research in this period." />
                  {activity.earlier > 0 && (
                    <p className="muted">{activity.earlier} older notes are not shown.</p>
                  )}
                </Panel>
                <Panel title="Opportunity priority" text="Share by priority level">
                  <Donut data={byPriority} empty="No opportunities yet." />
                </Panel>
                <Panel title="Opportunity status" text="Progress through the pipeline">
                  <Donut data={byStatus} empty="No opportunities yet." />
                </Panel>
                <Panel title="Recent opportunities" text="Latest five added" wide>
                  {recentOpportunities.length === 0 ? (
                    <p className="chart-empty">No opportunities added yet.</p>
                  ) : (
                    <ul className="recent-list">
                      {recentOpportunities.map(item => (
                        <li key={item.id}>
                          <div>
                            <strong>{item.title}</strong>
                            <span>{item.industry} · {item.potentialService}</span>
                          </div>
                          <span className={priorityClass(item.priority)}>{item.priority}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <button type="button" className="link-button" onClick={() => navigate("opportunities")}>
                    View all opportunities
                  </button>
                </Panel>
              </div>
            </>
          )}

          {/* COMPETITORS */}
          {activeView === "competitors" && (
            <>
              <PageHeader title="Competitors" text="Track, filter and analyse the companies in your market.">
                <button type="button" className="btn btn-primary" onClick={() => openCompetitorForm()}>
                  <Icon name="plus" /> Add competitor
                </button>
              </PageHeader>

              <section className="card filters" aria-label="Competitor filters">
                <label className="field search-field">
                  <span>Company name</span>
                  <input
                    type="search"
                    placeholder="Search by name…"
                    value={filters.search}
                    onChange={e => setFilter("search", e.target.value)}
                  />
                </label>
                <SelectFilter label="Industry" allLabel="All industries" value={filters.industry}
                  options={industries} onChange={v => setFilter("industry", v)} />
                <SelectFilter label="Location" allLabel="All locations" value={filters.location}
                  options={locations} onChange={v => setFilter("location", v)} />
                <SelectFilter label="Service" allLabel="All services" value={filters.service}
                  options={services} onChange={v => setFilter("service", v)} />
                <SelectFilter label="Service category" allLabel="All categories" value={filters.category}
                  options={savedOptions(SERVICE_CATEGORIES, competitors.flatMap(c => c.serviceCategories))}
                  onChange={v => setFilter("category", v)} />
                <SelectFilter label="Technology trend" allLabel="All trends" value={filters.technology}
                  options={savedOptions(TECHNOLOGY_TRENDS, competitors.flatMap(c => c.technologyTrends))}
                  onChange={v => setFilter("technology", v)} />
                <button type="button" className="btn clear-button" onClick={() => setFilters(initialCompetitorFilters)}>
                  Clear filters
                </button>
              </section>

              {aiSummaryError && (
                <div className="alert alert-error" role="alert">
                  <span>AI summary failed: {aiSummaryError}</span>
                  <button type="button" className="btn btn-small" onClick={() => setAiSummaryError("")}>
                    Dismiss
                  </button>
                </div>
              )}

              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Competitor directory</h2>
                    <p className="muted">
                      Showing {filteredCompetitors.length} of {competitors.length} competitors
                    </p>
                  </div>
                  <div className="button-row">
                    <button type="button" className="btn btn-small" onClick={exportCompetitorsCSV}
                      disabled={filteredCompetitors.length === 0}>
                      <Icon name="download" /> CSV
                    </button>
                    <button type="button" className="btn btn-small" onClick={exportCompetitorsPDF}
                      disabled={filteredCompetitors.length === 0}>
                      <Icon name="download" /> PDF
                    </button>
                  </div>
                </div>

                {selectedCompetitors.length > 0 && (
                  <div className="selection-bar">
                    <span>
                      {selectedCompetitors.length} of {MAX_COMPARE} selected
                      {selectedCompetitors.length < 2 && " · select at least 2 to compare"}
                    </span>
                    <div className="button-row">
                      <button type="button" className="btn btn-small" onClick={() => setSelectedIds([])}>
                        Clear selection
                      </button>
                      <button type="button" className="btn btn-small btn-primary"
                        disabled={selectedCompetitors.length < 2} onClick={() => navigate("comparison")}>
                        Compare
                      </button>
                    </div>
                  </div>
                )}

                <DataState {...competitorLoad} hasData={competitors.length > 0} onRetry={() => void fetchCompetitors()}>
                  {filteredCompetitors.length === 0 ? (
                    <EmptyState
                      title={competitors.length ? "No matching competitors" : "No competitors yet"}
                      text={competitors.length ? "Change or clear your filters." : "Add your first competitor to begin."}
                    />
                  ) : (
                    <div className="table-scroll">
                      <table className="directory">
                        <thead>
                          <tr>
                            <th><span className="sr-only">Select</span></th>
                            <th>Company</th>
                            <th>Industry</th>
                            <th>Location</th>
                            <th>Services and tags</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredCompetitors.map(company => (
                            <tr key={company.id}>
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={`Select ${company.name} for comparison`}
                                  checked={selectedIds.includes(company.id)}
                                  onChange={() => toggleSelection(company.id)}
                                />
                              </td>
                              <td className="company-cell">
                                <strong>{company.name}</strong>
                                {safeUrl(company.website) && (
                                  <a href={safeUrl(company.website)!} target="_blank" rel="noreferrer">
                                    Visit website
                                  </a>
                                )}
                              </td>
                              <td>{company.industry}</td>
                              <td>{company.location || "—"}</td>
                              <td className="tag-cell">
                                <Tags items={uniqueValues(company.services)} />
                                <Tags items={company.serviceCategories} tone="teal" />
                                <Tags items={company.technologyTrends} tone="amber" />
                              </td>
                              <td>
                                <div className="row-actions">
                                  <button type="button" className="btn btn-small btn-ai"
                                    onClick={() => void handleGenerateAISummary(company)}
                                    disabled={aiSummaryLoadingId !== null}>
                                    <Icon name="spark" />
                                    {aiSummaryLoadingId === company.id ? "Generating…" : "AI summary"}
                                  </button>
                                  <button type="button" className="btn btn-small" onClick={() => openCompetitorForm(company)}>
                                    Edit
                                  </button>
                                  <button type="button" className="btn btn-small btn-danger" onClick={() => void handleDelete(company.id)}>
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </DataState>
              </section>
            </>
          )}

          {/* COMPARISON */}
          {activeView === "comparison" && (
            <>
              <PageHeader title="Compare competitors" text={`Choose 2 to ${MAX_COMPARE} companies to see them side by side.`}>
                <button type="button" className="btn" onClick={exportComparisonCSV} disabled={selectedCompetitors.length < 2}>
                  <Icon name="download" /> Summary CSV
                </button>
                <button type="button" className="btn" onClick={exportComparisonPDF} disabled={selectedCompetitors.length < 2}>
                  <Icon name="download" /> Summary PDF
                </button>
              </PageHeader>

              <DataState {...competitorLoad} hasData={competitors.length > 0} onRetry={() => void fetchCompetitors()}>
                <section className="card">
                  <div className="card-head">
                    <h2>Select companies ({selectedCompetitors.length}/{MAX_COMPARE})</h2>
                    <button type="button" className="btn btn-small" onClick={() => setSelectedIds([])}
                      disabled={selectedCompetitors.length === 0}>
                      Clear selection
                    </button>
                  </div>
                  <div className="picker">
                    {competitors.map(company => (
                      <label className="check-chip" key={company.id}>
                        <input type="checkbox" checked={selectedIds.includes(company.id)}
                          onChange={() => toggleSelection(company.id)} />
                        <span>{company.name}</span>
                      </label>
                    ))}
                  </div>
                </section>

                {selectedCompetitors.length < 2 ? (
                  <section className="card">
                    <EmptyState title="Select at least two competitors"
                      text={competitors.length < 2 ? "Add more competitors first." : "Tick the companies above."} />
                  </section>
                ) : (
                  <>
                    <section className="card">
                      <div className="table-scroll">
                        <table className="comparison">
                          <thead>
                            <tr>
                              <th>Criteria</th>
                              {selectedCompetitors.map(c => <th key={c.id}>{c.name}</th>)}
                            </tr>
                          </thead>
                          <tbody>
                            {comparisonRows.map(row => (
                              <tr key={row.label}>
                                <th scope="row">{row.label}</th>
                                {selectedCompetitors.map(c => (
                                  <td key={c.id}>
                                    {row.label === "Website" && safeUrl(c.website) ? (
                                      <a href={safeUrl(c.website)!} target="_blank" rel="noreferrer">Visit website</a>
                                    ) : row.value(c)}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </section>
                    <div className="stat-grid">
                      {sharedGroups.map(group => (
                        <section className="card" key={group.label}>
                          <h2>{group.label}</h2>
                          {group.items.length ? <Tags items={group.items} tone="teal" /> : <p className="muted">Nothing in common.</p>}
                        </section>
                      ))}
                    </div>
                  </>
                )}
              </DataState>
            </>
          )}

          {/* RESEARCH */}
          {activeView === "research" && (
            <>
              <PageHeader title="Research workspace" text="Record findings, observations and sources about competitors.">
                <button type="button" className="btn btn-primary" onClick={() => openResearchForm()}
                  disabled={competitors.length === 0}>
                  <Icon name="plus" /> Add research
                </button>
              </PageHeader>

              {!competitorLoad.loading && !competitorLoad.error && competitors.length === 0 && (
                <div className="alert">Add a competitor before creating research notes.</div>
              )}

              <div className="stat-grid">
                <StatCard label="Total research notes" value={stat(researchLoad, researchNotes.length, researchNotes.length)} hint="All saved notes" />
                <StatCard label="Competitors researched" value={stat(researchLoad, researchNotes.length, new Set(researchNotes.map(n => n.competitorId)).size)} hint="With at least one note" />
                <StatCard label="Matching filters" value={stat(researchLoad, researchNotes.length, filteredNotes.length)} hint="Shown below" />
              </div>

              <section className="card filters" aria-label="Research filters">
                <label className="field">
                  <span>Start date</span>
                  <input type="date" value={researchFilters.start} max={researchFilters.end || undefined}
                    onChange={e => setResearchFilter("start", e.target.value)} />
                </label>
                <label className="field">
                  <span>End date</span>
                  <input type="date" value={researchFilters.end} min={researchFilters.start || undefined}
                    onChange={e => setResearchFilter("end", e.target.value)} />
                </label>
                <SelectFilter label="Competitor" allLabel="All competitors" value={researchFilters.competitorId}
                  options={competitors.map(c => ({ value: String(c.id), label: c.name }))}
                  onChange={v => setResearchFilter("competitorId", v)} />
                <SelectFilter label="Service category" allLabel="All categories" value={researchFilters.category}
                  options={savedOptions(SERVICE_CATEGORIES, researchNotes.flatMap(n => n.serviceCategories))}
                  onChange={v => setResearchFilter("category", v)} />
                <SelectFilter label="Technology trend" allLabel="All trends" value={researchFilters.technology}
                  options={savedOptions(TECHNOLOGY_TRENDS, researchNotes.flatMap(n => n.technologyTrends))}
                  onChange={v => setResearchFilter("technology", v)} />
                <button type="button" className="btn clear-button" onClick={() => setResearchFilters(initialResearchFilters)}>
                  Clear filters
                </button>
              </section>

              {invalidRange && (
                <div className="alert alert-error" role="alert">The start date is after the end date.</div>
              )}

              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Saved research</h2>
                    <p className="muted">Showing {filteredNotes.length} of {researchNotes.length} notes</p>
                  </div>
                  <div className="button-row">
                    <button type="button" className="btn btn-small" onClick={() => exportResearchCSV(filteredNotes)}
                      disabled={filteredNotes.length === 0}>
                      <Icon name="download" /> CSV ({filteredNotes.length} shown)
                    </button>
                    <button type="button" className="btn btn-small btn-primary" onClick={() => exportResearchPDF(selectedNotes)}
                      disabled={selectedNotes.length === 0}>
                      <Icon name="download" /> PDF ({selectedNotes.length} selected)
                    </button>
                  </div>
                </div>

                <DataState {...researchLoad} hasData={researchNotes.length > 0} onRetry={() => void fetchResearchNotes()}>
                  {filteredNotes.length === 0 ? (
                    <EmptyState
                      title={researchNotes.length ? "No research notes match these filters" : "No research notes yet"}
                      text={researchNotes.length ? "Widen the date range or clear the filters." : "Use Add research to record your first finding."}
                    />
                  ) : (
                    <>
                      <label className="select-all">
                        <input type="checkbox" checked={allShownSelected}
                          onChange={() =>
                            setSelectedNoteIds(previous =>
                              allShownSelected
                                ? previous.filter(id => !filteredNotes.some(n => n.id === id))
                                : [...new Set([...previous, ...filteredNotes.map(n => n.id)])]
                            )
                          } />
                        Select all shown for PDF
                      </label>
                      <div className="record-list">
                        {filteredNotes.map(note => (
                          <article className="record" key={note.id}>
                            <div className="record-head">
                              <input type="checkbox" aria-label={`Select ${note.title}`}
                                checked={selectedNoteIds.includes(note.id)}
                                onChange={() => setSelectedNoteIds(previous => toggle(previous, note.id))} />
                              <div>
                                <h3>{note.title}</h3>
                                <p className="muted">{competitorName(note)} · {formatDay(note.researchDate)}</p>
                              </div>
                              <div className="row-actions">
                                <button type="button" className="btn btn-small" onClick={() => openResearchForm(note)}>Edit</button>
                                <button type="button" className="btn btn-small btn-danger" onClick={() => void handleDeleteResearch(note.id)}>Delete</button>
                              </div>
                            </div>
                            <p className="record-text">{note.findings}</p>
                            <Tags items={note.serviceCategories} tone="teal" />
                            <Tags items={note.technologyTrends} tone="amber" />
                            {safeUrl(note.sourceUrl) && (
                              <a href={safeUrl(note.sourceUrl)!} target="_blank" rel="noreferrer">Visit source</a>
                            )}
                          </article>
                        ))}
                      </div>
                    </>
                  )}
                </DataState>
              </section>
            </>
          )}

          {/* OPPORTUNITIES */}
          {activeView === "opportunities" && (
            <>
              <PageHeader title="Opportunity register" text="Identify market gaps and record potential services to explore.">
                <button type="button" className="btn btn-primary" onClick={() => openOpportunityForm()}>
                  <Icon name="plus" /> Add opportunity
                </button>
              </PageHeader>

              <section className="card ai-card">
                <div className="card-head">
                  <div>
                    <h2>Discover market opportunities</h2>
                    <p className="muted">Gemini analyses your saved competitors to suggest gaps worth exploring.</p>
                  </div>
                  <button type="button" className="btn btn-primary" onClick={() => void handleGenerateAIOpportunities()}
                    disabled={aiOpportunityLoading || competitors.length < 2}>
                    <Icon name="spark" />
                    {aiOpportunityLoading ? "Analysing competitors…" : "Generate AI suggestions"}
                  </button>
                </div>
                {competitors.length < 2 && <p className="muted">Add at least two competitors first.</p>}
                {aiOpportunityError && <div className="alert alert-error" role="alert">{aiOpportunityError}</div>}
                {aiOpportunityLoading && (
                  <div className="loading" role="status"><span className="spinner" /> This may take a few moments…</div>
                )}
                {aiSuggestions.length > 0 && (
                  <>
                    <div className="suggestion-grid">
                      {aiSuggestions.map((suggestion, index) => (
                        <article className="record" key={`${suggestion.title}-${index}`}>
                          <span className={priorityClass(suggestion.priority)}>{suggestion.priority} priority</span>
                          <h3>{suggestion.title}</h3>
                          <p className="muted">{suggestion.industry} · {suggestion.potentialService}</p>
                          <h4>Market gap</h4>
                          <p className="record-text">{suggestion.marketGap}</p>
                          <h4>Description</h4>
                          <p className="record-text">{suggestion.description}</p>
                          <button type="button" className="btn btn-small"
                            onClick={() => void handleSaveAISuggestion(suggestion, index)}
                            disabled={savedAISuggestions.includes(index) || savingAISuggestion !== null}>
                            {savedAISuggestions.includes(index)
                              ? "✓ Saved to opportunities"
                              : savingAISuggestion === index ? "Saving…" : "Save opportunity"}
                          </button>
                        </article>
                      ))}
                    </div>
                    <p className="muted">
                      AI-generated hypotheses, not verified market facts. Validate them before making decisions.
                    </p>
                  </>
                )}
              </section>

              <div className="stat-grid four">
                <StatCard label="Total" value={stat(opportunityLoad, opportunities.length, opportunities.length)} hint="Opportunities" />
                <StatCard label="High priority" value={stat(opportunityLoad, opportunities.length, highPriorityCount)} hint="Act first" />
                <StatCard label="In progress" value={stat(opportunityLoad, opportunities.length, byStatus[2].count)} hint="Being worked on" />
                <StatCard label="Completed" value={stat(opportunityLoad, opportunities.length, byStatus[3].count)} hint="Delivered" />
              </div>

              <section className="card filters" aria-label="Opportunity filters">
                <label className="field search-field">
                  <span>Search</span>
                  <input type="search" placeholder="Title, market gap, service…" value={opportunityFilters.search}
                    onChange={e => setOpportunityFilter("search", e.target.value)} />
                </label>
                <SelectFilter label="Industry" allLabel="All industries" value={opportunityFilters.industry}
                  options={uniqueValues(opportunities.map(o => o.industry))}
                  onChange={v => setOpportunityFilter("industry", v)} />
                <SelectFilter label="Priority" allLabel="All priorities" value={opportunityFilters.priority}
                  options={PRIORITIES} onChange={v => setOpportunityFilter("priority", v)} />
                <SelectFilter label="Status" allLabel="All statuses" value={opportunityFilters.status}
                  options={STATUSES} onChange={v => setOpportunityFilter("status", v)} />
                <button type="button" className="btn clear-button" onClick={() => setOpportunityFilters(initialOpportunityFilters)}>
                  Clear filters
                </button>
              </section>

              <section className="card">
                <div className="card-head">
                  <div>
                    <h2>Market opportunities</h2>
                    <p className="muted">Showing {filteredOpportunities.length} of {opportunities.length}</p>
                  </div>
                  <div className="button-row">
                    <button type="button" className="btn btn-small" onClick={() => exportOpportunities("csv")}
                      disabled={filteredOpportunities.length === 0}>
                      <Icon name="download" /> CSV
                    </button>
                    <button type="button" className="btn btn-small" onClick={() => exportOpportunities("pdf")}
                      disabled={filteredOpportunities.length === 0}>
                      <Icon name="download" /> PDF
                    </button>
                  </div>
                </div>

                <DataState {...opportunityLoad} hasData={opportunities.length > 0} onRetry={() => void fetchOpportunities()}>
                  {filteredOpportunities.length === 0 ? (
                    <EmptyState
                      title={opportunities.length ? "No matching opportunities" : "No opportunities yet"}
                      text={opportunities.length ? "Change or clear your filters." : "Add your first market opportunity."}
                    />
                  ) : (
                    <div className="record-list">
                      {filteredOpportunities.map(item => (
                        <article className="record" key={item.id}>
                          <div className="record-head">
                            <div>
                              <h3>{item.title}</h3>
                              <p className="muted">{item.industry} · {item.potentialService}</p>
                            </div>
                            <div className="row-actions">
                              <button type="button" className="btn btn-small" onClick={() => openOpportunityForm(item)}>Edit</button>
                              <button type="button" className="btn btn-small btn-danger" onClick={() => void handleDeleteOpportunity(item.id)}>Delete</button>
                            </div>
                          </div>
                          <div className="tags">
                            <span className={priorityClass(item.priority)}>{item.priority} priority</span>
                            <span className="badge">{item.status}</span>
                          </div>
                          <h4>Market gap</h4>
                          <p className="record-text">{item.marketGap}</p>
                          <h4>Description</h4>
                          <p className="record-text">{item.description}</p>
                          <p className="muted">
                            Related competitor: {item.competitor?.name || "Not linked"} · Added {new Date(item.createdAt).toLocaleDateString()}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </DataState>
              </section>
            </>
          )}
        </div>
      </main>

      {/* COMPETITOR FORM */}
      {showForm && (
        <Drawer title={editingId ? "Edit competitor" : "Add competitor"} onClose={closeCompetitorForm}>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <label className="field full">
                <span>Company name *</span>
                <input name="name" value={formData.name} onChange={handleChange} required />
              </label>
              <div className="field full">
                <label htmlFor="website">Website</label>
                <div className="input-action">
                  <input id="website" name="website" type="url" value={formData.website}
                    onChange={handleChange} placeholder="https://example.com" />
                  <button type="button" className="btn" onClick={() => void handleFetchWebsiteMetadata()}
                    disabled={metadataLoading || !formData.website.trim()}>
                    {metadataLoading ? "Fetching…" : "Fetch details"}
                  </button>
                </div>
              </div>
              {metadataPreview && (
                <div className="alert full metadata">
                  <p><strong>Website title:</strong> {metadataPreview.title}</p>
                  <p><strong>Website description:</strong> {metadataPreview.description}</p>
                </div>
              )}
              <label className="field">
                <span>Industry *</span>
                <select name="industry" value={formData.industry} onChange={handleChange} required>
                  <option value="">Select an industry</option>
                  {[...new Set([...INDUSTRIES, formData.industry].filter(Boolean))].map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Location</span>
                <input name="location" value={formData.location} onChange={handleChange} />
              </label>
              <label className="field full">
                <span>Description</span>
                <textarea name="description" value={formData.description} onChange={handleChange} rows={3} />
              </label>
              <label className="field full">
                <span>Services (comma separated)</span>
                <input name="services" value={formData.services} onChange={handleChange} placeholder="CRM, Cloud, AI" />
              </label>
              <CheckboxGroup legend="Service categories" options={SERVICE_CATEGORIES} selected={formData.serviceCategories}
                onToggle={v => setFormData(p => ({ ...p, serviceCategories: toggle(p.serviceCategories, v) }))} />
              <CheckboxGroup legend="Technology trends" options={TECHNOLOGY_TRENDS} selected={formData.technologyTrends}
                onToggle={v => setFormData(p => ({ ...p, technologyTrends: toggle(p.technologyTrends, v) }))} />
            </div>
            <FormFooter error={formError} saving={saving} onCancel={closeCompetitorForm}
              submitLabel={editingId ? "Update competitor" : "Save competitor"} />
          </form>
        </Drawer>
      )}

      {/* RESEARCH FORM */}
      {showResearchForm && (
        <Drawer title={editingNoteId ? "Edit research note" : "Add research note"} onClose={closeResearchForm}>
          <form onSubmit={handleResearchSubmit}>
            <div className="form-grid">
              <label className="field full">
                <span>Competitor *</span>
                <select name="competitorId" value={researchData.competitorId} onChange={handleResearchChange} required>
                  <option value="">Choose a competitor</option>
                  {competitors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="field full">
                <span>Research title *</span>
                <input name="title" value={researchData.title} onChange={handleResearchChange}
                  placeholder="e.g. Competitor pricing analysis" required />
              </label>
              <label className="field full">
                <span>Findings and observations *</span>
                <textarea name="findings" value={researchData.findings} onChange={handleResearchChange} rows={6} required />
              </label>
              <label className="field">
                <span>Source URL</span>
                <input type="url" name="sourceUrl" value={researchData.sourceUrl} onChange={handleResearchChange}
                  placeholder="https://example.com/article" />
              </label>
              <label className="field">
                <span>Research date *</span>
                <input type="date" name="researchDate" value={researchData.researchDate} onChange={handleResearchChange} required />
              </label>
              <CheckboxGroup legend="Service categories" options={SERVICE_CATEGORIES} selected={researchData.serviceCategories}
                onToggle={v => toggleResearchValue("serviceCategories", v)} />
              <CheckboxGroup legend="Technology trends" options={TECHNOLOGY_TRENDS} selected={researchData.technologyTrends}
                onToggle={v => toggleResearchValue("technologyTrends", v)} />
            </div>
            <FormFooter error={formError} saving={saving} onCancel={closeResearchForm}
              submitLabel={editingNoteId ? "Update research" : "Save research"} />
          </form>
        </Drawer>
      )}

      {/* OPPORTUNITY FORM */}
      {showOpportunityForm && (
        <Drawer title={editingOpportunityId ? "Edit opportunity" : "Add opportunity"} onClose={closeOpportunityForm}>
          <form onSubmit={handleOpportunitySubmit}>
            <div className="form-grid">
              <label className="field full">
                <span>Opportunity title *</span>
                <input name="title" value={opportunityData.title} onChange={handleOpportunityChange} required />
              </label>
              <label className="field">
                <span>Industry *</span>
                <input name="industry" list="industry-options" value={opportunityData.industry}
                  onChange={handleOpportunityChange} required />
                <datalist id="industry-options">
                  {INDUSTRIES.map(item => <option key={item} value={item} />)}
                </datalist>
              </label>
              <label className="field">
                <span>Potential service *</span>
                <input name="potentialService" value={opportunityData.potentialService}
                  onChange={handleOpportunityChange} placeholder="e.g. UI/UX redesign" required />
              </label>
              <label className="field full">
                <span>Market gap *</span>
                <textarea name="marketGap" value={opportunityData.marketGap} onChange={handleOpportunityChange} rows={3} required />
              </label>
              <label className="field full">
                <span>Description *</span>
                <textarea name="description" value={opportunityData.description} onChange={handleOpportunityChange} rows={3} required />
              </label>
              <label className="field">
                <span>Priority</span>
                <select name="priority" value={opportunityData.priority} onChange={handleOpportunityChange}>
                  {PRIORITIES.map(p => <option key={p}>{p}</option>)}
                </select>
              </label>
              <label className="field">
                <span>Status</span>
                <select name="status" value={opportunityData.status} onChange={handleOpportunityChange}>
                  {STATUSES.map(s => <option key={s}>{s}</option>)}
                </select>
              </label>
              <label className="field full">
                <span>Related competitor (optional)</span>
                <select name="competitorId" value={opportunityData.competitorId} onChange={handleOpportunityChange}>
                  <option value="">No competitor linked</option>
                  {competitors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
            </div>
            <FormFooter error={formError} saving={saving} onCancel={closeOpportunityForm}
              submitLabel={editingOpportunityId ? "Update opportunity" : "Save opportunity"} />
          </form>
        </Drawer>
      )}

      {/* AI SUMMARY */}
      {aiSummary && (
        <Drawer title={`${aiSummary.competitorName} – AI summary`} onClose={() => setAiSummary(null)}>
          <FormattedText text={aiSummary.content} />
          <p className="muted">
            AI-generated from the information saved in MarketLens. Verify important findings.
          </p>
        </Drawer>
      )}

      {notice && (
        <div className={`toast toast-${notice.tone}`} role="status">
          <span>{notice.text}</span>
          <button type="button" className="icon-button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <Icon name="close" />
          </button>
        </div>
      )}
    </div>
  );
}

function FormFooter(props: {
  error: string;
  saving: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="form-footer">
      {props.error && <div className="alert alert-error" role="alert">{props.error}</div>}
      <div className="button-row">
        <button type="button" className="btn" onClick={props.onCancel} disabled={props.saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={props.saving}>
          {props.saving ? "Saving…" : props.submitLabel}
        </button>
      </div>
    </div>
  );
}

export default App;
