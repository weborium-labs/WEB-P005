import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  FormLabel,
  IconButton,
  MenuItem,
  Radio,
  RadioGroup,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Add as AddIcon,
  DeleteOutlined as DeleteOutlineIcon,
  Edit as EditIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";
import { createPage, deletePage, getPages } from "../api/page.api";
import {
  createNavbars,
  createSubNavItems,
  getNavbars,
  type NavbarItem,
} from "../api/navbar.api";
import { isRequestCanceled, normalizeApiError } from "../api/apiClient";
import ConfirmDialog from "../components/ConfirmDialog";
import FeedbackSnackbar, { type Feedback } from "../components/FeedbackSnackbar";
import { publicPathForSlug, publicUrlForSlug } from "../lib/publicUrl";
import {
  classifyPage,
  GLOBAL_CONTENT_DESCRIPTIONS,
} from "../lib/pageKind";
import { slugFieldError } from "../validation/page.validation";
import { useAuth } from "../store/auth.store";
import type { Page, PageStatus } from "../types/page";

type NavLocation = "top" | "sub";

interface CreateFormState {
  title: string;
  slug: string;
  /** Set once the administrator edits the slug, so the auto-fill stops. */
  slugTouched: boolean;
  description: string;
  status: PageStatus;
  addToNav: boolean;
  navLabel: string;
  navLocation: NavLocation;
  navParentId: string;
  navOrder: string;
}

const EMPTY_FORM: CreateFormState = {
  title: "",
  slug: "",
  slugTouched: false,
  description: "",
  status: "draft",
  addToNav: false,
  navLabel: "",
  navLocation: "top",
  navParentId: "",
  navOrder: "0",
};

/** Mirrors the slug rules the backend and the public navbar both use. */
const slugifyTitle = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

const TABS = [
  { key: "website", label: "Website Pages" },
  { key: "custom", label: "Custom Pages" },
  { key: "global", label: "Global Content" },
] as const;

const formatWhen = (value: string) =>
  new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/**
 * Page document index, split into the three kinds of record the CMS actually
 * holds: website pages (documents feeding a hardcoded public route), custom
 * pages (independently created CMS pages) and global content (site-wide
 * configuration with no URL of its own). Editing stays on the dedicated
 * full-document editor so the stable `_id` always carries across navigation.
 */
export const PagesPage = () => {
  const navigate = useNavigate();
  const user = useAuth((s) => s.user);

  const [pages, setPages] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | PageStatus>("all");

  const [createForm, setCreateForm] = useState<CreateFormState>(EMPTY_FORM);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  /** Menu records, loaded only when the create dialog needs them. */
  const [navbars, setNavbars] = useState<NavbarItem[]>([]);
  const [navbarsLoaded, setNavbarsLoaded] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Page | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPages(signal);
      if (signal?.aborted) return;
      setPages(data);
    } catch (err) {
      if (isRequestCanceled(err)) return;
      setError(normalizeApiError(err).message);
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

  /** Parent-menu choices for step 2 — fetched the first time they are needed. */
  const ensureNavbars = useCallback(async () => {
    if (navbarsLoaded) return;
    try {
      const items = await getNavbars();
      setNavbars(items);
      setNavbarsLoaded(true);
    } catch {
      // Leaving `navbarsLoaded` false lets the administrator retry by
      // re-opening the choice; the create flow reports the real failure.
    }
  }, [navbarsLoaded]);

  const websitePages = pages.filter((page) => classifyPage(page.slug) === "website");
  const customPages = pages.filter((page) => classifyPage(page.slug) === "custom");
  const globalPages = pages.filter((page) => classifyPage(page.slug) === "global");

  const matchesFilters = (page: Page, withStatus: boolean) => {
    const matchesStatus = !withStatus || statusFilter === "all" || page.status === statusFilter;
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      page.slug.toLowerCase().includes(query) ||
      page.title.toLowerCase().includes(query) ||
      (page.seo?.description ?? "").toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  };

  const visibleWebsite = websitePages.filter((page) => matchesFilters(page, true));
  const visibleCustom = customPages.filter((page) => matchesFilters(page, true));
  const visibleGlobal = globalPages.filter((page) => matchesFilters(page, false));

  const openCreate = () => {
    setCreateForm(EMPTY_FORM);
    setCreateError(null);
    setCreateOpen(true);
  };

  const patchForm = (patch: Partial<CreateFormState>) => {
    setCreateForm((current) => ({ ...current, ...patch }));
    setCreateError(null);
  };

  const createSlugError = createForm.slug.trim()
    ? slugFieldError(createForm.slug, pages.map((page) => page.slug))
    : null;

  const validateCreate = (): string | null => {
    if (!createForm.title.trim()) return "Page title is required.";
    const slugError = slugFieldError(createForm.slug, pages.map((page) => page.slug));
    if (slugError) return slugError;

    if (createForm.addToNav) {
      if (!createForm.navLabel.trim()) return "A navigation label is required.";
      if (createForm.navLocation === "sub" && !createForm.navParentId) {
        return "Choose the menu this item belongs to.";
      }
      if (createForm.navLocation === "sub" && navbars.length === 0) {
        return "No menus are available yet. Add one from Menus & Navigation first.";
      }
      const order = Number(createForm.navOrder);
      if (!Number.isFinite(order) || order < 0) {
        return "Display order must be a non-negative number.";
      }
      if (!user) return "Your session could not be resolved. Please sign in again.";
    }
    return null;
  };

  /**
   * Creates the document first, then — and only when the administrator
   * explicitly asked for it — the matching menu record. The two stay
   * separate operations so a menu is never created behind the user's back and
   * a menu failure never masquerades as a clean success.
   */
  const submitCreate = async () => {
    const problem = validateCreate();
    if (problem) {
      setCreateError(problem);
      return;
    }

    setBusy(true);
    setCreateError(null);

    const slug = createForm.slug.trim();
    let created: Page;
    try {
      created = await createPage({
        slug,
        title: createForm.title.trim(),
        status: createForm.status,
        content: { sections: [] },
        seo: createForm.description.trim()
          ? { description: createForm.description.trim() }
          : {},
      });
    } catch (err) {
      const normalized = normalizeApiError(err);
      setCreateError(normalized.errors[0]?.message ?? normalized.message);
      setBusy(false);
      return;
    }

    let notice =
      "Your page has been created successfully. Add content sections and publish it when you're ready.";
    let severity: "success" | "warning" = "success";

    if (createForm.addToNav) {
      const href = publicPathForSlug(created.slug);
      try {
        if (createForm.navLocation === "top") {
          await createNavbars({
            items: [
              {
                item_name: createForm.navLabel.trim(),
                order: Number(createForm.navOrder),
                href,
              },
            ],
            user_id: user!._id,
          });
        } else {
          await createSubNavItems(createForm.navParentId, {
            sub_items: [
              {
                item_name: createForm.navLabel.trim(),
                page_content: "",
                item_type: "navItem",
                order: Number(createForm.navOrder),
                href,
              },
            ],
          });
        }
        notice += " It was also added to the website navigation.";
      } catch (err) {
        severity = "warning";
        notice = `Your page was created, but it could not be added to the website navigation (${
          normalizeApiError(err).message
        }). Add it yourself from Menus & Navigation.`;
      }
    }

    setPages((current) => [...current, created].sort((a, b) => a.slug.localeCompare(b.slug)));
    setCreateOpen(false);
    setCreateForm(EMPTY_FORM);
    setBusy(false);
    navigate(`/dashboard/pages/${created.slug}`, { state: { notice, severity } });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deletePage(deleteTarget._id);
      setPages((current) => current.filter((page) => page._id !== deleteTarget._id));
      setFeedback({ severity: "success", message: "Page deleted." });
      setDeleteTarget(null);
    } catch (err) {
      setFeedback({ severity: "error", message: normalizeApiError(err).message });
    } finally {
      setBusy(false);
    }
  };

  const openEditor = (page: Page) => navigate(`/dashboard/pages/${page.slug}`);

  const previewButton = (page: Page) => (
    <Tooltip
      title={
        page.status === "published"
          ? "Open the public page"
          : "Publish this page to preview it"
      }
    >
      <span>
        <IconButton
          size="small"
          aria-label={`Preview ${page.title}`}
          disabled={page.status !== "published"}
          onClick={() =>
            window.open(publicUrlForSlug(page.slug), "_blank", "noopener,noreferrer")
          }
        >
          <OpenInNewIcon fontSize="inherit" />
        </IconButton>
      </span>
    </Tooltip>
  );

  const editButton = (page: Page) => (
    <IconButton
      size="small"
      aria-label={`Edit ${page.title}`}
      onClick={() => openEditor(page)}
    >
      <EditIcon fontSize="inherit" />
    </IconButton>
  );

  const deleteButton = (page: Page) => (
    <IconButton
      size="small"
      aria-label={`Delete ${page.title}`}
      color="error"
      onClick={() => setDeleteTarget(page)}
    >
      <DeleteOutlineIcon fontSize="inherit" />
    </IconButton>
  );

  const statusCell = (page: Page) => (
    <Chip
      size="small"
      label={page.status === "published" ? "Published" : "Draft"}
      color={page.status === "published" ? "success" : "default"}
      variant={page.status === "published" ? "filled" : "outlined"}
      title={
        page.status === "published"
          ? "Visible to public visitors"
          : "Hidden from public visitors until published"
      }
    />
  );

  const urlCell = (page: Page) => (
    <Typography variant="body2" sx={{ fontFamily: "monospace", wordBreak: "break-all" }}>
      {publicUrlForSlug(page.slug)}
    </Typography>
  );

  const actionsCell = (page: Page, { preview = true }: { preview?: boolean } = {}) => (
    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
      {preview && previewButton(page)}
      {editButton(page)}
      {deleteButton(page)}
    </TableCell>
  );

  const filters = (
    <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap" }}>
      <TextField
        size="small"
        label="Search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        sx={{ minWidth: 240 }}
      />
      <TextField
        size="small"
        select
        label="Status"
        value={statusFilter}
        onChange={(event) =>
          setStatusFilter(event.target.value as "all" | PageStatus)
        }
        sx={{ minWidth: 160 }}
      >
        <MenuItem value="all">All</MenuItem>
        <MenuItem value="published">Published</MenuItem>
        <MenuItem value="draft">Draft</MenuItem>
      </TextField>
    </Box>
  );

  const emptyFor = (total: number, filtered: number, message: string) =>
    filtered === 0 ? (
      <Alert severity="info">
        {total === 0 ? message : "No pages match your filters."}
      </Alert>
    ) : null;

  const tableHead = (cells: string[]) => (
    <TableHead>
      <TableRow>
        {cells.map((cell, index) => (
          <TableCell key={cell} align={index === cells.length - 1 ? "right" : undefined}>
            {cell}
          </TableCell>
        ))}
      </TableRow>
    </TableHead>
  );

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mb: 2,
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>
            Pages
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Everything that makes up the public website, grouped by what each record actually is.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>
          Create New Page
        </Button>
      </Box>

      <Tabs
        value={tab}
        onChange={(_event, value: number) => setTab(value)}
        aria-label="Page categories"
        sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
      >
        {TABS.map((entry, index) => (
          <Tab
            key={entry.key}
            id={`pages-tab-${entry.key}`}
            aria-controls={`pages-panel-${entry.key}`}
            label={`${entry.label} (${
              index === 0
                ? websitePages.length
                : index === 1
                  ? customPages.length
                  : globalPages.length
            })`}
          />
        ))}
      </Tabs>

      {error && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" onClick={() => load()}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 6 }} role="status">
          <CircularProgress size={28} aria-label="Loading pages…" />
        </Box>
      ) : (
        <>
          {/* ---------------- Website Pages ---------------- */}
          <Box
            role="tabpanel"
            id="pages-panel-website"
            aria-labelledby="pages-tab-website"
            hidden={tab !== 0}
          >
            {tab === 0 && (
              <Card>
                <CardContent>
                  <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                    Existing pages of the public website
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
                    These addresses are built into the website itself. Edit their content here —
                    do not create custom pages with the same address.
                  </Typography>

                  {filters}
                  {emptyFor(
                    websitePages.length,
                    visibleWebsite.length,
                    "No website pages were found.",
                  )}

                  {visibleWebsite.length > 0 && (
                    <TableContainer>
                      <Table size="small">
                        {tableHead([
                          "Page",
                          "Public URL",
                          "Description",
                          "Status",
                          "Actions",
                        ])}
                        <TableBody>
                          {visibleWebsite.map((page) => (
                            <TableRow key={page._id} hover>
                              <TableCell>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {page.title}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ fontFamily: "monospace" }}
                                >
                                  {publicPathForSlug(page.slug)}
                                </Typography>
                              </TableCell>
                              <TableCell>{urlCell(page)}</TableCell>
                              <TableCell sx={{ maxWidth: 260 }}>
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  sx={{
                                    display: "-webkit-box",
                                    WebkitLineClamp: 2,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                  }}
                                >
                                  {page.seo?.description || "—"}
                                </Typography>
                              </TableCell>
                              <TableCell>{statusCell(page)}</TableCell>
                              {actionsCell(page)}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            )}
          </Box>

          {/* ---------------- Custom Pages ---------------- */}
          <Box
            role="tabpanel"
            id="pages-panel-custom"
            aria-labelledby="pages-tab-custom"
            hidden={tab !== 1}
          >
            {tab === 1 && (
              <Card>
                <CardContent>
                  <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                    Independently created pages
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
                    Create additional pages for your website. Published pages are accessible through
                    their unique URLs and can optionally be added to the website navigation.
                  </Typography>

                  {filters}
                  {emptyFor(
                    customPages.length,
                    visibleCustom.length,
                    "No custom pages yet. Use “Create New Page” to add the first one.",
                  )}

                  {visibleCustom.length > 0 && (
                    <TableContainer>
                      <Table size="small">
                        {tableHead([
                          "Page",
                          "Public URL",
                          "Slug",
                          "Status",
                          "Last updated",
                          "Actions",
                        ])}
                        <TableBody>
                          {visibleCustom.map((page) => (
                            <TableRow key={page._id} hover>
                              <TableCell>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {page.title}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{
                                    display: "-webkit-box",
                                    WebkitLineClamp: 1,
                                    WebkitBoxOrient: "vertical",
                                    overflow: "hidden",
                                    maxWidth: 240,
                                  }}
                                >
                                  {page.seo?.description || "No description"}
                                </Typography>
                              </TableCell>
                              <TableCell>{urlCell(page)}</TableCell>
                              <TableCell>
                                <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
                                  {page.slug}
                                </Typography>
                              </TableCell>
                              <TableCell>{statusCell(page)}</TableCell>
                              <TableCell>
                                <Typography variant="body2" color="text.secondary">
                                  {formatWhen(page.updatedAt)}
                                </Typography>
                              </TableCell>
                              {actionsCell(page)}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            )}
          </Box>

          {/* ---------------- Global Content ---------------- */}
          <Box
            role="tabpanel"
            id="pages-panel-global"
            aria-labelledby="pages-tab-global"
            hidden={tab !== 2}
          >
            {tab === 2 && (
              <Card>
                <CardContent>
                  <Alert severity="info" sx={{ mb: 2 }}>
                    These records control shared parts of the website — they are not independently
                    accessible public pages and have no URL of their own.
                  </Alert>

                  <Box sx={{ display: "flex", gap: 2, mb: 2, flexWrap: "wrap" }}>
                    <TextField
                      size="small"
                      label="Search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      sx={{ minWidth: 240 }}
                    />
                  </Box>

                  {emptyFor(
                    globalPages.length,
                    visibleGlobal.length,
                    "No global content records were found.",
                  )}

                  {visibleGlobal.length > 0 && (
                    <TableContainer>
                      <Table size="small">
                        {tableHead(["Record", "What it controls", "Last updated", "Actions"])}
                        <TableBody>
                          {visibleGlobal.map((page) => (
                            <TableRow key={page._id} hover>
                              <TableCell>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                  {page.title}
                                </Typography>
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ fontFamily: "monospace" }}
                                >
                                  {page.slug}
                                </Typography>
                              </TableCell>
                              <TableCell sx={{ maxWidth: 420 }}>
                                <Typography variant="body2" color="text.secondary">
                                  {GLOBAL_CONTENT_DESCRIPTIONS[page.slug] ??
                                    "Shared website content used across multiple pages."}
                                </Typography>
                              </TableCell>
                              <TableCell>
                                <Typography variant="body2" color="text.secondary">
                                  {formatWhen(page.updatedAt)}
                                </Typography>
                              </TableCell>
                              {actionsCell(page, { preview: false })}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </CardContent>
              </Card>
            )}
          </Box>
        </>
      )}

      {/* ---------------- Create page ---------------- */}
      <Dialog
        open={createOpen}
        onClose={() => !busy && setCreateOpen(false)}
        maxWidth="sm"
        fullWidth
        scroll="body"
      >
        <DialogTitle>Create New Page</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
          {createError && <Alert severity="error">{createError}</Alert>}

          <Box sx={{ display: "grid", gap: 2 }}>
            <Box>
              <Typography variant="subtitle2">1 · Basic information</Typography>
              <Divider sx={{ mt: 0.5 }} />
            </Box>

            <TextField
              autoFocus
              label="Page title"
              value={createForm.title}
              onChange={(event) => {
                const title = event.target.value;
                setCreateForm((current) => ({
                  ...current,
                  title,
                  // The slug follows the title until it is edited by hand.
                  slug: current.slugTouched ? current.slug : slugifyTitle(title),
                }));
                setCreateError(null);
              }}
            />
            <TextField
              label="URL slug"
              value={createForm.slug}
              error={Boolean(createSlugError)}
              helperText={
                createSlugError ??
                (createForm.slug.trim()
                  ? `Public address: ${publicUrlForSlug(createForm.slug.trim())}`
                  : `The address visitors use — e.g. ${publicUrlForSlug("about")}`)
              }
              onChange={(event) => {
                setCreateForm((current) => ({
                  ...current,
                  slug: event.target.value,
                  slugTouched: true,
                }));
                setCreateError(null);
              }}
            />
            <TextField
              label="Page description"
              value={createForm.description}
              onChange={(event) => patchForm({ description: event.target.value })}
              multiline
              minRows={2}
              helperText="Optional. Shown in the page list and used as the meta description."
            />
            <TextField
              select
              label="Publication status"
              value={createForm.status}
              onChange={(event) =>
                patchForm({ status: event.target.value as PageStatus })
              }
            >
              <MenuItem value="draft">Draft — hidden from the public site</MenuItem>
              <MenuItem value="published">Published — visible immediately</MenuItem>
            </TextField>
          </Box>

          <Box sx={{ display: "grid", gap: 2 }}>
            <Box>
              <Typography variant="subtitle2">2 · Website navigation</Typography>
              <Divider sx={{ mt: 0.5 }} />
            </Box>

            <Box>
              <FormLabel component="legend" id="create-nav-question">
                Add this page to website navigation?
              </FormLabel>
              <RadioGroup
                aria-labelledby="create-nav-question"
                value={createForm.addToNav ? "yes" : "no"}
                onChange={(event) => {
                  const addToNav = event.target.value === "yes";
                  setCreateForm((current) => ({
                    ...current,
                    addToNav,
                    navLabel:
                      addToNav && !current.navLabel.trim()
                        ? current.title.trim()
                        : current.navLabel,
                  }));
                  setCreateError(null);
                  if (addToNav) void ensureNavbars();
                }}
              >
                <FormControlLabel
                  value="no"
                  control={<Radio size="small" />}
                  label="No — keep it accessible only through its URL"
                />
                <FormControlLabel
                  value="yes"
                  control={<Radio size="small" />}
                  label="Yes — add this page to the website navigation"
                />
              </RadioGroup>
              <Typography variant="caption" color="text.secondary">
                Not every page belongs in the header: privacy policies, terms and special landing
                pages are usually linked from elsewhere.
              </Typography>
            </Box>

            {createForm.addToNav && (
              <Box sx={{ display: "grid", gap: 2, pl: 3, borderLeft: 2, borderColor: "divider" }}>
                <TextField
                  label="Navigation label"
                  value={createForm.navLabel}
                  onChange={(event) => patchForm({ navLabel: event.target.value })}
                  helperText="The text visitors see in the header menu."
                />
                <TextField
                  select
                  label="Navigation location"
                  value={createForm.navLocation}
                  onChange={(event) =>
                    patchForm({ navLocation: event.target.value as NavLocation })
                  }
                  helperText="Where the item sits in the existing header menu."
                >
                  <MenuItem value="top">Top-level menu item</MenuItem>
                  <MenuItem value="sub" disabled={navbars.length === 0}>
                    Sub-item inside an existing menu
                  </MenuItem>
                </TextField>
                {createForm.navLocation === "sub" && (
                  <TextField
                    select
                    label="Parent menu"
                    value={createForm.navParentId}
                    onChange={(event) => patchForm({ navParentId: event.target.value })}
                    error={!createForm.navParentId && Boolean(createError)}
                    helperText={
                      navbars.length === 0
                        ? "No menus exist yet — add one from Menus & Navigation first."
                        : "The dropdown this item appears under."
                    }
                  >
                    {navbars.map((navbar) => (
                      <MenuItem key={navbar._id} value={navbar._id}>
                        {navbar.item_name}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                <TextField
                  label="Display order"
                  type="number"
                  slotProps={{ htmlInput: { min: 0 } }}
                  value={createForm.navOrder}
                  onChange={(event) => patchForm({ navOrder: event.target.value })}
                  helperText="Lower numbers appear first."
                />
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void submitCreate()} disabled={busy}>
            {busy ? "Creating…" : "Create & open"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete page?"
        message={`"${deleteTarget?.title ?? ""}" will be removed permanently. Public visitors will fall back to the built-in static content.`}
        busy={busy}
        onConfirm={confirmDelete}
        onClose={() => setDeleteTarget(null)}
      />

      <FeedbackSnackbar feedback={feedback} onClose={() => setFeedback(null)} />
    </Box>
  );
};

export default PagesPage;
