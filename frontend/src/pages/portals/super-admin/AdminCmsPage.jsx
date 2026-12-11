import React, { useState, useEffect, useCallback } from 'react';
import {
  Home,
  Users,
  Phone,
  BookOpen,
  CreditCard,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { PageContainer, SectionStack } from '@/components/ui/layout/LayoutPrimitives';
import cmsService from '@/services/cmsService';
import propertyService from '@/services/propertyService';
import { extractPropertiesList } from '@/components/cms/homepageCmsDefaults';
import CmsDeleteDialog from '@/components/cms/CmsDeleteDialog';
import HomepageSectionEditors from '@/components/cms/HomepageSectionEditors';
import {
  AboutCmsEditor,
  ContactCmsEditor,
  GuidesCmsEditor,
} from '@/components/cms/SecondaryPagesCmsEditors';
import PaymentsCmsEditor from '@/components/cms/PaymentsCmsEditor';

const CMS_TABS = [
  { id: 'home', label: 'Homepage', icon: Home },
  { id: 'about', label: 'About Us', icon: Users },
  { id: 'contact', label: 'Contact', icon: Phone },
  { id: 'guides', label: 'Guides', icon: BookOpen },
  { id: 'payments', label: 'Payments', icon: CreditCard },
];

export default function AdminCmsPage() {
  const [activeTab, setActiveTab] = useState('home');
  const [contents, setContents] = useState([]);
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [allContents, propsResult] = await Promise.all([
        cmsService.listAdminContents(),
        typeof propertyService?.getProperties === 'function'
          ? propertyService.getProperties({ limit: 100 }).catch(() => [])
          : Promise.resolve([]),
      ]);
      setContents(Array.isArray(allContents) ? allContents : []);
      setProperties(extractPropertiesList(propsResult));
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not load CMS content.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSavePageSection = async (slug, data) => {
    setSavingKey(slug);
    setError('');
    setNotice('');
    try {
      const existing = contents.find(
        (item) => item.content_type === 'page' && item.slug === slug
      );
      if (existing?.id) {
        const updated = await cmsService.updateContent(existing.id, {
          ...data,
          status: 'PUBLISHED',
        });
        setContents((prev) =>
          prev.map((item) => (item.id === existing.id ? updated || { ...item, ...data } : item))
        );
      } else {
        const created = await cmsService.createContent({
          content_type: 'page',
          slug,
          ...data,
          status: 'PUBLISHED',
        });
        if (created) {
          setContents((prev) => [...prev, created]);
        }
      }
      setNotice('Saved and published to the live website.');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to save changes.');
    } finally {
      setSavingKey('');
    }
  };

  const handleCreateItem = async (payload) => {
    const key = `create-${payload?.content_type || 'item'}`;
    setSavingKey(key);
    setError('');
    setNotice('');
    try {
      const created = await cmsService.createContent({
        ...payload,
        status: 'PUBLISHED',
      });
      if (created) {
        setContents((prev) => [created, ...prev]);
      }
      setNotice('Item added and published.');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to add item.');
    } finally {
      setSavingKey('');
    }
  };

  const handleUpdateItem = async (id, payload) => {
    setSavingKey(`update-${id}`);
    setError('');
    setNotice('');
    try {
      const updated = await cmsService.updateContent(id, {
        ...payload,
        status: 'PUBLISHED',
      });
      setContents((prev) =>
        prev.map((item) => (item.id === id ? updated || { ...item, ...payload } : item))
      );
      setNotice('Item updated.');
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Failed to update item.');
    } finally {
      setSavingKey('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await cmsService.deleteContent(deleteTarget.id);
      setContents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setNotice('Item deleted.');
    } catch (err) {
      setDeleteError(err?.response?.data?.message || err?.message || 'Failed to delete item.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageContainer>
      <SectionStack>
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" aria-hidden="true" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {notice && !error && (
          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <TabsList className="h-auto p-1 bg-surface-variant border border-outline rounded-lg">
              {CMS_TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="h-11 px-4 gap-2 data-[state=active]:bg-surface data-[state=active]:text-primary"
                  >
                    <Icon className="size-4" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>

            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={loadData}
              className="h-11 px-4 gap-2 border-outline text-on-surface"
            >
              <RefreshCw
                className={`size-4 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          </div>

          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-64 w-full rounded-lg" />
            </div>
          ) : (
            <>
              <TabsContent value="home" className="mt-0">
                <HomepageSectionEditors
                  contents={contents}
                  properties={properties}
                  onSavePageSection={handleSavePageSection}
                  onCreateItem={handleCreateItem}
                  onUpdateItem={handleUpdateItem}
                  onRequestDelete={setDeleteTarget}
                  savingKey={savingKey}
                />
              </TabsContent>

              <TabsContent value="about" className="mt-0">
                <AboutCmsEditor
                  contents={contents}
                  onSavePageSection={handleSavePageSection}
                  onCreateItem={handleCreateItem}
                  onRequestDelete={setDeleteTarget}
                  savingKey={savingKey}
                />
              </TabsContent>

              <TabsContent value="contact" className="mt-0">
                <ContactCmsEditor
                  contents={contents}
                  onSavePageSection={handleSavePageSection}
                  onCreateItem={handleCreateItem}
                  onRequestDelete={setDeleteTarget}
                  savingKey={savingKey}
                />
              </TabsContent>

              <TabsContent value="guides" className="mt-0">
                <GuidesCmsEditor
                  contents={contents}
                  onCreateItem={handleCreateItem}
                  onRequestDelete={setDeleteTarget}
                  savingKey={savingKey}
                />
              </TabsContent>

              <TabsContent value="payments" className="mt-0">
                <PaymentsCmsEditor
                  contents={contents}
                  onSavePageSection={handleSavePageSection}
                  savingKey={savingKey}
                />
              </TabsContent>
            </>
          )}
        </Tabs>

        <CmsDeleteDialog
          item={deleteTarget}
          isDeleting={deleting}
          error={deleteError}
          onClose={() => {
            setDeleteTarget(null);
            setDeleteError('');
          }}
          onConfirm={handleConfirmDelete}
        />
      </SectionStack>
    </PageContainer>
  );
}
