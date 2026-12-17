import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  ArrowDownward as ArrowDownwardIcon,
  ArrowUpward as ArrowUpwardIcon,
  DeleteOutlined as DeleteOutlineIcon,
} from "@mui/icons-material";
import { getPage, replacePage } from "../api/page.api";
import { isRequestCanceled, normalizeApiError } from "../api/apiClient";
import ConfirmDialog from "../components/ConfirmDialog";
import FeedbackSnackbar, { type Feedback } from "../components/FeedbackSnackbar";
import type { Page } from "../types/page";

/**
 * Single shared timeline: this screen edits the home document's `milestones`
 * section, which every page renders. Keep in sync with `TIMELINE_SOURCE_SLUG`
 * in `frontend/src/components/Journey.tsx`.
 */
const TIMELINE_SLUG = "home";

/** One timeline row: `label` = year, `title` = role, `subtitle` = institution. */
interface TimelineEntry {
  label: string;
  title: string;
  subtitle: string;
}

type EntryErrors = Partial<Record<keyof TimelineEntry, string>>;

const EMPTY_ENTRY: TimelineEntry = { label: "", title: "", subtitle: "" };

const toEntries = (page: Page): TimelineEntry[] =>
  (page.content.sections.find((section) => section.type === "milestones")?.items ?? []).map(
    (item) => ({
      label: item.label ?? "",
      title: item.title ?? "",
      subtitle: item.subtitle ?? "",
    }),
  );

const snapshot = (entries: TimelineEntry[]) => JSON.stringify(entries);

/**
 * The one place timeline entries are managed. Saves go through the regular
 * whole-document PUT (with `expectedVersion`), so this screen and the full
 * page editor can never disagree about the document.
 */
export const TimelinePage = () => {
  const [page, setPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [entries, setEntries] = useState<TimelineEntry[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState<string>("[]");
  const [fieldErrors, setFieldErrors] = useState<Record<number, EntryErrors>>({});
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);

  const dirty = snapshot(entries) !== savedSnapshot;
  const timelineSection = page?.content.sections.find((section) => section.type === "milestones");

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPage(TIMELINE_SLUG, signal);
      if (signal?.aborted) return;
      setPage(data);
      const next = toEntries(data);
      setEntries(next);
      setSavedSnapshot(snapshot(next));
      setFieldErrors({});
    } catch (err) {
      if (isRequestCanceled(err)) return;
      const normalized = normalizeApiError(err);
      setError(normalized.status === 404 ? "The home page was not found." : normalized.message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // Deferred so no state update happens synchronously in the effect body.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  const updateEntry = (index: number, field: keyof TimelineEntry, value: string) => {
    setEntries((current) =>
      current.map((entry, i) => (i === index ? { ...entry, [field]: value } : entry)),
    );
    // The edited row is being corrected — drop its stale error.
    setFieldErrors((current) => {
      if (!current[index]) return current;
      const next = { ...current };
      delete next[index];
      return next;
    });
  };

  const moveEntry = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= entries.length) return;
    setEntries((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    // Row indices changed, so previously mapped errors no longer apply.
    setFieldErrors({});
  };

  const confirmRemove = () => {
    if (deleteIndex === null) return;
    setEntries((current) => current.filter((_, i) => i !== deleteIndex));
    setFieldErrors({});
    setDeleteIndex(null);
  };

  const save = async () => {
    if (!page || !timelineSection) return;

    // Trimmed rows are what gets persisted; fully blank rows are discarded so
    // an abandoned "Add milestone" click never blocks the save.
    const rows = entries
      .map((entry) => ({
        label: entry.label.trim(),
        title: entry.title.trim(),
        subtitle: entry.subtitle.trim(),
      }))
      .filter((entry) => entry.label || entry.title || entry.subtitle);
    if (rows.length !== entries.length) setEntries(rows);

    const errors: Record<number, EntryErrors> = {};
    rows.forEach((entry, index) => {
      const row: EntryErrors = {};
      if (!entry.label) row.label = "Year is required.";
      if (!entry.title) row.title = "Role is required.";
      if (row.label || row.title) errors[index] = row;
    });
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFeedback({ severity: "error", message: "Fix the highlighted fields before saving." });
      return;
    }
    setFieldErrors({});

    setBusy(true);
    try {
      const updated = await replacePage(page._id, {
        slug: page.slug,
        title: page.title,
        status: page.status,
        content: {
          sections: page.content.sections.map((section) =>
            section.key === timelineSection.key ? { ...section, items: rows } : section,
          ),
        },
        seo: page.seo,
        expectedVersion: page.version,
      });
      setPage(updated);
      setEntries(rows);
      setSavedSnapshot(snapshot(rows));
      setFeedback({ severity: "success", message: "Professional Journey saved — Home and About updated." });
    } catch (err) {
      const normalized = normalizeApiError(err);
      if (normalized.status === 409) {
        setFeedback({
          severity: "error",
          message: "This page changed in another session — reload to pick up the latest version.",
        });
      } else {
        setFeedback({ severity: "error", message: normalized.errors[0]?.message ?? normalized.message });
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "grid", placeItems: "center", py: 10 }}>
        <CircularProgress size={28} aria-label="Loading professional journey…" />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 3, gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Professional Journey
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Career milestones shown as a scrolling timeline.
          </Typography>
          <Chip
            size="small"
            variant="outlined"
            color="info"
            label="Shared across Home and About pages"
            sx={{ mt: 1 }}
          />
        </Box>
        <Button variant="contained" onClick={() => void save()} disabled={!page || !dirty || busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" onClick={() => void load()}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {!page || !timelineSection ? (
        <Alert severity="info">
          The home page has no Timeline section yet. Open Pages → home → add a “Timeline” section
          first — this screen edits that shared section.
        </Alert>
      ) : (
        <Card>
          <CardContent>
            <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap", alignItems: "center" }}>
              {dirty && <Chip size="small" color="warning" variant="outlined" label="Unsaved changes" />}
              {page.status === "draft" && (
                <Chip size="small" variant="outlined" label="Home page is a draft" />
              )}
              {!timelineSection.visible && (
                <Chip size="small" color="warning" variant="outlined" label="Section hidden on site" />
              )}
            </Box>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ width: 170 }}>Year</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Institution</TableCell>
                    <TableCell align="right" sx={{ width: 150 }}>
                      Actions
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {entries.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4}>
                        <Typography variant="body2" color="text.secondary">
                          No entries yet — add the first milestone below.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                  {entries.map((entry, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <TextField
                          size="small"
                          label="Year"
                          value={entry.label}
                          slotProps={{ htmlInput: { maxLength: 300 } }}
                          error={Boolean(fieldErrors[index]?.label)}
                          helperText={fieldErrors[index]?.label}
                          onChange={(event) => updateEntry(index, "label", event.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          label="Role"
                          value={entry.title}
                          slotProps={{ htmlInput: { maxLength: 600 } }}
                          error={Boolean(fieldErrors[index]?.title)}
                          helperText={fieldErrors[index]?.title}
                          onChange={(event) => updateEntry(index, "title", event.target.value)}
                        />
                      </TableCell>
                      <TableCell>
                        <TextField
                          size="small"
                          label="Institution"
                          value={entry.subtitle}
                          slotProps={{ htmlInput: { maxLength: 600 } }}
                          onChange={(event) => updateEntry(index, "subtitle", event.target.value)}
                        />
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        <IconButton
                          size="small"
                          aria-label={`Move entry ${index + 1} up`}
                          disabled={index === 0}
                          onClick={() => moveEntry(index, -1)}
                        >
                          <ArrowUpwardIcon fontSize="inherit" />
                        </IconButton>
                        <IconButton
                          size="small"
                          aria-label={`Move entry ${index + 1} down`}
                          disabled={index === entries.length - 1}
                          onClick={() => moveEntry(index, 1)}
                        >
                          <ArrowDownwardIcon fontSize="inherit" />
                        </IconButton>
                        <IconButton
                          size="small"
                          aria-label={`Delete entry ${index + 1}`}
                          color="error"
                          onClick={() => setDeleteIndex(index)}
                        >
                          <DeleteOutlineIcon fontSize="inherit" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Button
              sx={{ mt: 2 }}
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={() => setEntries((current) => [...current, { ...EMPTY_ENTRY }])}
            >
              Add milestone
            </Button>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={deleteIndex !== null}
        title="Delete entry?"
        message="This milestone will be removed from the Professional Journey. Remember to save your changes."
        busy={busy}
        onConfirm={confirmRemove}
        onClose={() => setDeleteIndex(null)}
      />

      <FeedbackSnackbar feedback={feedback} onClose={() => setFeedback(null)} />
    </Box>
  );
};

export default TimelinePage;
