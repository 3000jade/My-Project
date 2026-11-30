import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Home,
  Building2,
  Users,
  Phone,
  BookOpen,
  Pencil,
  Eye,
  CheckCircle2,
  Loader2,
  AlertCircle,
  RefreshCw,
  Monitor,
  Tablet,
  Smartphone,
  Upload,
  RotateCcw,
  LayoutTemplate,
  List,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog';
import cmsService from '@/services/cmsService';
import { LiveEditProvider } from '@/components/cms/LiveCmsEditor';
import LivePreviewFrame from '@/components/cms/LivePreviewFrame';
import VisualInspectorPanel from '@/components/cms/VisualInspectorPanel';
import {
  CMS_BRIDGE_EVENTS,
  postToPreviewIframe,
  subscribeBridgeMessages,
} from '@/components/cms/livePreviewBridge';
import CmsDeleteDialog from '@/components/cms/CmsDeleteDialog';
import HomeLiveCanvas from '@/components/cms/HomeLiveCanvas';
import AboutLiveCanvas from '@/components/cms/AboutLiveCanvas';
import ContactLiveCanvas from '@/components/cms/ContactLiveCanvas';
import GuidesLiveCanvas from '@/components/cms/GuidesLiveCanvas';

const STUDIO_PAGES = [
  { id: 'home', label: 'Homepage', icon: Home, urlHint: '/' },
  { id: 'properties', label: 'Properties', icon: Building2, urlHint: '/properties' },
  { id: 'about', label: 'About Us', icon: Users, urlHint: '/about' },
  { id: 'contact', label: 'Contact', icon: Phone, urlHint: '/contact' },
  { id: 'guides', label: 'Guides', icon: BookOpen, urlHint: '/guides' },
];

const VIEWPORT_OPTIONS = [
  { id: 'desktop', label: 'Desktop', icon: Monitor },
  { id: 'tablet', label: 'Tablet', icon: Tablet },
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
];

function applyDraftOverlay(item) {
  const rawDraft = item?.payload?.draft;
  if (!rawDraft || typeof rawDraft !== 'object') {
    return item;
  }

  const { draft: _removed, ...basePayload } = item.payload || {};
  const draftPayload =
    rawDraft.payload && typeof rawDraft.payload === 'object' ? rawDraft.payload : {};

  return {
    ...item,
    title: typeof rawDraft.title === 'string' ? rawDraft.title : item.title,
    summary: rawDraft.summary !== undefined ? rawDraft.summary : item.summary,
    body: rawDraft.body !== undefined ? rawDraft.body : item.body,
    media_url: rawDraft.media_url !== undefined ? rawDraft.media_url : item.media_url,
    payload: {
      ...basePayload,
      ...draftPayload,
    },
  };
}

export default function AdminCmsPage() {
  const [activePage, setActivePage] = useState('home');
  const [studioMode, setStudioMode] = useState('visual');
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [isEditMode, setIsEditMode] = useState(true);
  const [previewMode, setPreviewMode] = useState('draft');
  const [viewport, setViewport] = useState('desktop');
  const [contents, setContents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const iframeRef = useRef(null);

  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const allContents = await cmsService.listAdminContents();
      setContents(Array.isArray(allContents) ? allContents : []);
    } catch (err) {
      setError(err?.message || err?.data?.error || 'Failed to load website content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const draftItems = useMemo(
    () => contents.filter((item) => Boolean(item?.payload?.draft) || item.status === 'DRAFT'),
    [contents]
  );

  const stagedDraftItems = useMemo(
    () => contents.filter((item) => Boolean(item?.payload?.draft)),
    [contents]
  );

  const previewContents = useMemo(
    () =>
      previewMode === 'draft'
        ? contents.map(applyDraftOverlay)
        : contents.filter((item) => item.status === 'PUBLISHED'),
    [contents, previewMode]
  );

  const handleCreate = async (payload) => {
    setSaving(true);
    setError('');
    try {
      const created = await cmsService.createContent(payload);
      if (created) {
        setContents((prev) => [created, ...prev]);
      } else {
        await loadData();
      }
      return created;
    } catch (err) {
      const msg = err?.message || err?.data?.error || 'Failed to add item.';
      setError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (id, patch) => {
    setSaving(true);
    setError('');
    try {
      let apiPatch = patch;
      const isStatusOnly =
        Object.keys(patch || {}).length === 1 && Object.prototype.hasOwnProperty.call(patch, 'status');

      if (previewMode === 'draft' && !isStatusOnly) {
        const existing = contents.find((item) => item.id === id);
        const existingPayload = existing?.payload || {};
        const existingDraft =
          existingPayload.draft && typeof existingPayload.draft === 'object'
            ? existingPayload.draft
            : {};

        const { draft: _ignoreDraft, ...cleanPatchPayload } = patch?.payload || {};
        const nextDraft = {
          ...existingDraft,
          ...patch,
          ...(patch?.payload
            ? {
                payload: {
                  ...(existingDraft.payload || {}),
                  ...cleanPatchPayload,
                },
              }
            : {}),
        };

        apiPatch = {
          payload: {
            ...existingPayload,
            draft: nextDraft,
          },
        };
      }

      const updated = await cmsService.updateContent(id, apiPatch);
      if (updated) {
        setContents((prev) => prev.map((item) => (item.id === id ? updated : item)));
      } else {
        await loadData();
      }
      return updated;
    } catch (err) {
      const msg = err?.message || err?.data?.error || 'Failed to save change.';
      setError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item) => {
    const nextStatus = item.status === 'PUBLISHED' ? 'DRAFT' : 'PUBLISHED';
    await handleUpdate(item.id, { status: nextStatus });
  };

  const handlePublishDrafts = async () => {
    if (draftItems.length === 0) return;
    setSaving(true);
    setError('');
    try {
      await Promise.all(draftItems.map((item) => cmsService.publishContent(item.id)));
      await loadData();
    } catch (err) {
      setError(err?.message || err?.data?.error || 'Failed to publish drafts.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDiscardDrafts = async () => {
    if (stagedDraftItems.length === 0) {
      setDiscardDialogOpen(false);
      return;
    }
    setDiscarding(true);
    setError('');
    try {
      await Promise.all(stagedDraftItems.map((item) => cmsService.discardDraft(item.id)));
      await loadData();
      setDiscardDialogOpen(false);
    } catch (err) {
      setError(err?.message || err?.data?.error || 'Failed to discard drafts.');
    } finally {
      setDiscarding(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await cmsService.deleteContent(deleteTarget.id);
      setContents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || err?.data?.error || 'Failed to delete item.');
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    if (studioMode !== 'visual') return undefined;
    const syncToFrame = () => {
      postToPreviewIframe(iframeRef.current, {
        type: CMS_BRIDGE_EVENTS.STATE,
        items: previewContents,
        selectedId: selectedItemId,
        previewMode,
      });
    };

    syncToFrame();

    const unsubscribe = subscribeBridgeMessages((data) => {
      if (data.type === CMS_BRIDGE_EVENTS.READY) {
        syncToFrame();
      } else if (data.type === CMS_BRIDGE_EVENTS.SELECT_ITEM && data.itemId) {
        setSelectedItemId(data.itemId);
      }
    });

    return unsubscribe;
  }, [studioMode, previewContents, selectedItemId, previewMode, activePage]);

  const activePageMeta = STUDIO_PAGES.find((p) => p.id === activePage) || STUDIO_PAGES[0];

  const canvasProps = {
    items: previewContents,
    onCreate: handleCreate,
    onUpdate: handleUpdate,
    onTogglePublish: handleTogglePublish,
    onRequestDelete: (item) => {
      setDeleteError('');
      setDeleteTarget(item);
    },
  };

  return (
    <div className="flex flex-col gap-6 font-sans w-full min-w-0 max-w-full p-4 md:p-6 lg:p-8 bg-[#F8FAFC] min-h-screen">
      {/* Top Live Studio Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-4 shadow-xs">
        <Tabs value={activePage} onValueChange={setActivePage} className="w-full xl:w-auto">
          <TabsList className="bg-[#F1F5F9] border border-[#E2E8F0] p-1 flex-wrap h-auto">
            {STUDIO_PAGES.map((page) => {
              const Icon = page.icon;
              return (
                <TabsTrigger key={page.id} value={page.id} className="gap-2 h-9 px-3">
                  <Icon className="size-4 shrink-0" />
                  <span>{page.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
            {saving ? (
              <>
                <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none text-[#0F766E]" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-3.5 text-emerald-600" />
                <span>All changes saved</span>
              </>
            )}
          </div>

          {/* Visual Page vs Content List Switcher */}
          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1">
            <Button
              type="button"
              size="sm"
              variant={studioMode === 'visual' ? 'default' : 'ghost'}
              onClick={() => setStudioMode('visual')}
              className={
                studioMode === 'visual'
                  ? 'h-8 px-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white gap-1.5 text-xs'
                  : 'h-8 px-2.5 text-[#64748B] hover:text-[#1E293B] gap-1.5 text-xs'
              }
            >
              <LayoutTemplate className="size-3.5" />
              <span>Visual Page</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={studioMode === 'list' ? 'default' : 'ghost'}
              onClick={() => setStudioMode('list')}
              className={
                studioMode === 'list'
                  ? 'h-8 px-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white gap-1.5 text-xs'
                  : 'h-8 px-2.5 text-[#64748B] hover:text-[#1E293B] gap-1.5 text-xs'
              }
            >
              <List className="size-3.5" />
              <span>Content List</span>
            </Button>
          </div>

          {/* Viewport Switcher */}
          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1">
            {VIEWPORT_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isActive = viewport === option.id;
              return (
                <Button
                  key={option.id}
                  type="button"
                  size="sm"
                  variant={isActive ? 'default' : 'ghost'}
                  aria-label={option.label}
                  aria-pressed={isActive}
                  onClick={() => setViewport(option.id)}
                  className={
                    isActive
                      ? 'h-8 px-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white gap-1.5 text-xs'
                      : 'h-8 px-2.5 text-[#64748B] hover:text-[#1E293B] gap-1.5 text-xs'
                  }
                >
                  <Icon className="size-3.5" />
                  <span className="hidden sm:inline">{option.label}</span>
                </Button>
              );
            })}
          </div>

          {/* Draft Preview / Live View Toggle */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-pressed={previewMode === 'draft'}
            onClick={() =>
              setPreviewMode((prev) => (prev === 'draft' ? 'published' : 'draft'))
            }
            className="h-9 px-3 border-[#E2E8F0] text-[#1E293B] hover:bg-[#F8FAFC] gap-1.5 text-xs"
          >
            <Eye className="size-3.5 text-[#0F766E]" />
            <span>{previewMode === 'draft' ? 'Draft Preview' : 'Live View'}</span>
          </Button>

          {/* Edit / Visitor Mode Toggle */}
          <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-1">
            <Button
              type="button"
              size="sm"
              variant={isEditMode ? 'default' : 'ghost'}
              onClick={() => setIsEditMode(true)}
              className={
                isEditMode
                  ? 'h-8 px-3 bg-[#0F766E] hover:bg-[#115E59] text-white gap-1.5 text-xs'
                  : 'h-8 px-3 text-[#64748B] hover:text-[#1E293B] gap-1.5 text-xs'
              }
            >
              <Pencil className="size-3.5" />
              <span>Edit Mode</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={!isEditMode ? 'default' : 'ghost'}
              onClick={() => setIsEditMode(false)}
              className={
                !isEditMode
                  ? 'h-8 px-3 bg-[#1E293B] hover:bg-[#334155] text-white gap-1.5 text-xs'
                  : 'h-8 px-3 text-[#64748B] hover:text-[#1E293B] gap-1.5 text-xs'
              }
            >
              <Eye className="size-3.5" />
              <span>Preview as Visitor</span>
            </Button>
          </div>

          {/* Draft Publish / Discard Actions */}
          <div className="inline-flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={stagedDraftItems.length === 0 || saving || discarding}
              onClick={() => setDiscardDialogOpen(true)}
              className="h-9 px-3 border-[#E2E8F0] text-[#1E293B] hover:bg-[#F8FAFC] gap-1.5 text-xs"
            >
              <RotateCcw className="size-3.5" />
              <span>Discard Drafts</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={draftItems.length === 0 || saving || discarding}
              onClick={handlePublishDrafts}
              className="h-9 px-3 bg-[#0F766E] hover:bg-[#115E59] text-white gap-1.5 text-xs"
            >
              <Upload className="size-3.5" />
              <span>
                Publish Drafts{draftItems.length > 0 ? ` (${draftItems.length})` : ''}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="size-4 shrink-0" />
            <AlertDescription>{error}</AlertDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={loadData}
            className="h-9 px-3 shrink-0 gap-1.5 text-xs"
          >
            <RefreshCw className="size-3.5" />
            <span>Retry</span>
          </Button>
        </Alert>
      )}

      {/* Framed Live Website Preview Canvas */}
      {studioMode === 'visual' ? (
        <div className="flex flex-col xl:flex-row gap-4 items-stretch w-full min-w-0">
          {isEditMode && (
            <VisualInspectorPanel
              items={previewContents}
              activePage={activePage}
              selectedItemId={selectedItemId}
              onSelectItem={setSelectedItemId}
              onCreateBanner={async (payload) => {
                const created = await handleCreate(payload);
                if (created?.id) setSelectedItemId(created.id);
              }}
              onUpdateItem={handleUpdate}
              onTogglePublish={handleTogglePublish}
              onRequestDelete={(item) => {
                setDeleteError('');
                setDeleteTarget(item);
              }}
            />
          )}

          <div className="flex-1 min-w-0">
            <LivePreviewFrame
              viewport={viewport}
              urlHint={activePageMeta.urlHint}
              previewMode={previewMode}
            >
              <iframe
                ref={iframeRef}
                key={activePageMeta.urlHint}
                title={`${activePageMeta.label} Live Visual Preview`}
                src={`${activePageMeta.urlHint}?cms_preview=1`}
                onLoad={() => {
                  postToPreviewIframe(iframeRef.current, {
                    type: CMS_BRIDGE_EVENTS.STATE,
                    items: previewContents,
                    selectedId: selectedItemId,
                    previewMode,
                  });
                }}
                className="w-full h-screen min-h-160 border-0 bg-white block"
              />
            </LivePreviewFrame>
          </div>
        </div>
      ) : (
        <LivePreviewFrame
          viewport={viewport}
          urlHint={activePageMeta.urlHint}
          previewMode={previewMode}
        >
          {loading ? (
            <div className="p-8 space-y-6">
              <Skeleton className="h-14 w-full rounded-xl" />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Skeleton className="h-40 w-full rounded-xl" />
                <Skeleton className="h-40 w-full rounded-xl" />
                <Skeleton className="h-40 w-full rounded-xl" />
              </div>
            </div>
          ) : (
            <LiveEditProvider
              forceAdmin
              editing={isEditMode}
              onEditingChange={setIsEditMode}
              previewMode={previewMode}
              onPreviewModeChange={setPreviewMode}
              viewport={viewport}
              onViewportChange={setViewport}
            >
              {activePage === 'home' && <HomeLiveCanvas {...canvasProps} />}
              {activePage === 'properties' && <HomeLiveCanvas {...canvasProps} />}
              {activePage === 'about' && <AboutLiveCanvas {...canvasProps} />}
              {activePage === 'contact' && <ContactLiveCanvas {...canvasProps} />}
              {activePage === 'guides' && <GuidesLiveCanvas {...canvasProps} />}
            </LiveEditProvider>
          )}
        </LivePreviewFrame>
      )}

      {/* Discard Drafts Confirmation Dialog */}
      <AlertDialog
        open={discardDialogOpen}
        onOpenChange={(open) => {
          if (!discarding) {
            setDiscardDialogOpen(open);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard staged drafts?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {stagedDraftItems.length} staged draft{' '}
              {stagedDraftItems.length === 1 ? 'change' : 'changes'} and restore the currently
              published content. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={discarding}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={discarding}
              onClick={(event) => {
                event.preventDefault();
                if (!discarding) {
                  handleConfirmDiscardDrafts();
                }
              }}
            >
              {discarding && (
                <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              )}
              <span>Discard Drafts</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CmsDeleteDialog
        item={deleteTarget}
        isDeleting={deleting}
        error={deleteError}
        onClose={() => {
          setDeleteError('');
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
