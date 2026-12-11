import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Trash2, Save, Loader2 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import CmsMediaField from '@/components/cms/CmsMediaField';
import { salesDepartmentPhoto } from '@/mockData/mockAbout';

function findPage(contents, slug) {
  return (contents || []).find(
    (item) => item.content_type === 'page' && item.slug === slug
  ) || null;
}

function slugifyTitle(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function SaveButton({ label, isSaving, onClick }) {
  return (
    <Button
      type="button"
      disabled={isSaving}
      onClick={onClick}
      className="h-11 px-6 gap-2 bg-primary hover:bg-primary-hover text-white"
    >
      {isSaving ? (
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      ) : (
        <Save className="size-4" aria-hidden="true" />
      )}
      <span>{isSaving ? 'Saving...' : label}</span>
    </Button>
  );
}

export function AboutCmsEditor({
  contents = [],
  onSavePageSection,
  onCreateItem,
  onRequestDelete,
  savingKey = '',
}) {
  const aboutPage = useMemo(() => findPage(contents, 'about-us'), [contents]);
  const staffItems = useMemo(
    () => (contents || []).filter((item) => item.content_type === 'staff'),
    [contents]
  );

  const [form, setForm] = useState({
    title: aboutPage?.title || 'Selling Homes, Building Dreams.',
    summary:
      aboutPage?.summary ||
      'Since 1989, Human Shelter has been selling homes and building dreams across the Philippines.',
    body: aboutPage?.body || '',
    media_url: aboutPage?.media_url || salesDepartmentPhoto.image,
    teamHeading: aboutPage?.payload?.teamHeading || 'Human Shelter Realty Team',
    teamIntro:
      aboutPage?.payload?.teamIntro ||
      'Meet the dedicated sales, business development, accounting, marketing, and logistics professionals serving Filipino families across our branches.',
    bannerTitle: aboutPage?.payload?.bannerTitle || salesDepartmentPhoto.title,
    bannerSubtitle: aboutPage?.payload?.bannerSubtitle || salesDepartmentPhoto.subtitle,
  });
  const [newStaff, setNewStaff] = useState({
    title: '',
    role: '',
    department: '',
    media_url: '',
  });

  useEffect(() => {
    if (!aboutPage) return;
    setForm({
      title: aboutPage.title || 'Selling Homes, Building Dreams.',
      summary: aboutPage.summary || '',
      body: aboutPage.body || '',
      media_url: aboutPage.media_url || salesDepartmentPhoto.image,
      teamHeading: aboutPage.payload?.teamHeading || 'Human Shelter Realty Team',
      teamIntro:
        aboutPage.payload?.teamIntro ||
        'Meet the dedicated sales, business development, accounting, marketing, and logistics professionals serving Filipino families across our branches.',
      bannerTitle: aboutPage.payload?.bannerTitle || salesDepartmentPhoto.title,
      bannerSubtitle: aboutPage.payload?.bannerSubtitle || salesDepartmentPhoto.subtitle,
    });
  }, [aboutPage]);

  const handleAddStaff = async () => {
    if (!newStaff.title.trim()) return;
    await onCreateItem?.({
      content_type: 'staff',
      title: newStaff.title.trim(),
      media_url: newStaff.media_url.trim() || null,
      status: 'PUBLISHED',
      payload: {
        role: newStaff.role.trim() || 'Team Member',
        department: newStaff.department.trim() || 'Our Team',
      },
    });
    setNewStaff({ title: '', role: '', department: '', media_url: '' });
  };

  return (
    <div className="space-y-6">
      <Card className="bg-surface border-outline rounded-lg">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-on-surface">
            About Us Page Intro
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="about-headline">About Headline</Label>
            <Input
              id="about-headline"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="h-11 bg-surface border-outline"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="about-summary">Lead Summary</Label>
            <Textarea
              id="about-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              className="bg-surface border-outline"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="about-body">Additional Story (optional)</Label>
            <Textarea
              id="about-body"
              rows={4}
              value={form.body}
              onChange={(e) => setForm((p) => ({ ...p, body: e.target.value }))}
              className="bg-surface border-outline"
            />
          </div>
          <div className="pt-4 border-t border-outline space-y-4">
            <h3 className="text-sm font-semibold text-on-surface">Team Section &amp; Group Banner</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="about-team-heading">Team Section Heading</Label>
                <Input
                  id="about-team-heading"
                  value={form.teamHeading}
                  onChange={(e) => setForm((p) => ({ ...p, teamHeading: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="about-banner-title">Group Banner Title</Label>
                <Input
                  id="about-banner-title"
                  value={form.bannerTitle}
                  onChange={(e) => setForm((p) => ({ ...p, bannerTitle: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="about-team-intro">Team Section Intro</Label>
              <Textarea
                id="about-team-intro"
                rows={2}
                value={form.teamIntro}
                onChange={(e) => setForm((p) => ({ ...p, teamIntro: e.target.value }))}
                className="bg-surface border-outline"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="about-banner-subtitle">Group Banner Subtitle</Label>
              <Input
                id="about-banner-subtitle"
                value={form.bannerSubtitle}
                onChange={(e) => setForm((p) => ({ ...p, bannerSubtitle: e.target.value }))}
                className="h-11 bg-surface border-outline"
              />
            </div>
            <CmsMediaField
              id="about-banner-photo"
              label="Group Banner Photo"
              value={form.media_url}
              onChange={(url) => setForm((p) => ({ ...p, media_url: url }))}
            />
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t border-outline pt-4">
          <SaveButton
            label="Save About Page"
            isSaving={savingKey === 'about-us'}
            onClick={() =>
              onSavePageSection?.('about-us', {
                title: form.title,
                summary: form.summary,
                body: form.body || null,
                media_url: form.media_url?.trim() || null,
                payload: {
                  ...(aboutPage?.payload || {}),
                  teamHeading: form.teamHeading.trim(),
                  teamIntro: form.teamIntro.trim(),
                  bannerTitle: form.bannerTitle.trim(),
                  bannerSubtitle: form.bannerSubtitle.trim(),
                },
              })
            }
          />
        </CardFooter>
      </Card>

      <Card className="bg-surface border-outline rounded-lg">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-on-surface">
            Team Directory ({staffItems.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
            <h3 className="text-base font-semibold text-on-surface">Add Team Member</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="staff-name">Staff Full Name</Label>
                <Input
                  id="staff-name"
                  value={newStaff.title}
                  onChange={(e) => setNewStaff((p) => ({ ...p, title: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-role">Job Title</Label>
                <Input
                  id="staff-role"
                  value={newStaff.role}
                  onChange={(e) => setNewStaff((p) => ({ ...p, role: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-dept">Department</Label>
                <Input
                  id="staff-dept"
                  value={newStaff.department}
                  onChange={(e) => setNewStaff((p) => ({ ...p, department: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
            </div>
            <CmsMediaField
              id="staff-photo"
              label="Photo"
              value={newStaff.media_url}
              onChange={(url) => setNewStaff((p) => ({ ...p, media_url: url }))}
            />
            <Button
              type="button"
              variant="outline"
              disabled={!newStaff.title.trim() || savingKey === 'create-staff'}
              onClick={handleAddStaff}
              className="h-11 px-4 gap-2 border-outline"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Add Team Member</span>
            </Button>
          </div>

          {staffItems.length > 0 && (
            <div className="space-y-2">
              {staffItems.map((person) => (
                <div
                  key={person.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-outline p-4 bg-surface"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-on-surface truncate">{person.title}</p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {[person.payload?.role, person.payload?.department].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Delete ${person.title}`}
                    onClick={() => onRequestDelete?.(person)}
                    className="h-11 w-11 border-outline text-red-600 shrink-0"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function ContactCmsEditor({
  contents = [],
  onSavePageSection,
  onCreateItem,
  onRequestDelete,
  savingKey = '',
}) {
  const contactPage = useMemo(() => findPage(contents, 'contact-us'), [contents]);
  const officeItems = useMemo(
    () => (contents || []).filter((item) => item.content_type === 'office'),
    [contents]
  );

  const [form, setForm] = useState({
    title: contactPage?.title || 'Ready to start the conversation?',
    summary: contactPage?.summary || '',
    contact_phone: contactPage?.payload?.contact_phone || '+63 917 320 6778',
    contact_email: contactPage?.payload?.contact_email || 'support@humanshelter.info',
    response_time: contactPage?.payload?.response_time || 'Typically replies within 2 hours',
    credentials_text: contactPage?.payload?.credentials_text || 'PRC & DHSUD Accredited',
  });
  const [newOffice, setNewOffice] = useState({
    title: '',
    address: '',
    phone: '',
    region: '',
  });

  useEffect(() => {
    if (!contactPage) return;
    setForm({
      title: contactPage.title || 'Ready to start the conversation?',
      summary: contactPage.summary || '',
      contact_phone: contactPage.payload?.contact_phone || '+63 917 320 6778',
      contact_email: contactPage.payload?.contact_email || 'support@humanshelter.info',
      response_time: contactPage.payload?.response_time || '',
      credentials_text: contactPage.payload?.credentials_text || '',
    });
  }, [contactPage]);

  const handleAddOffice = async () => {
    if (!newOffice.title.trim()) return;
    await onCreateItem?.({
      content_type: 'office',
      title: newOffice.title.trim(),
      status: 'PUBLISHED',
      payload: {
        address: newOffice.address.trim(),
        phone: newOffice.phone.trim(),
        region: newOffice.region.trim() || 'Metro Manila',
      },
    });
    setNewOffice({ title: '', address: '', phone: '', region: '' });
  };

  return (
    <div className="space-y-6">
      <Card className="bg-surface border-outline rounded-lg">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-on-surface">
            Contact Page Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="contact-headline">Page Headline</Label>
            <Input
              id="contact-headline"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="h-11 bg-surface border-outline"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="contact-summary">Intro Copy</Label>
            <Textarea
              id="contact-summary"
              rows={2}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              className="bg-surface border-outline"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="contact-phone">Main Phone</Label>
              <Input
                id="contact-phone"
                value={form.contact_phone}
                onChange={(e) => setForm((p) => ({ ...p, contact_phone: e.target.value }))}
                className="h-11 bg-surface border-outline"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-email">Support Email</Label>
              <Input
                id="contact-email"
                value={form.contact_email}
                onChange={(e) => setForm((p) => ({ ...p, contact_email: e.target.value }))}
                className="h-11 bg-surface border-outline"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-response">Response Time Badge</Label>
              <Input
                id="contact-response"
                value={form.response_time}
                onChange={(e) => setForm((p) => ({ ...p, response_time: e.target.value }))}
                className="h-11 bg-surface border-outline"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-creds">Credentials Text</Label>
              <Input
                id="contact-creds"
                value={form.credentials_text}
                onChange={(e) => setForm((p) => ({ ...p, credentials_text: e.target.value }))}
                className="h-11 bg-surface border-outline"
              />
            </div>
          </div>
        </CardContent>
        <CardFooter className="justify-end border-t border-outline pt-4">
          <SaveButton
            label="Save Contact Page"
            isSaving={savingKey === 'contact-us'}
            onClick={() =>
              onSavePageSection?.('contact-us', {
                title: form.title,
                summary: form.summary,
                payload: {
                  contact_phone: form.contact_phone,
                  contact_email: form.contact_email,
                  response_time: form.response_time,
                  credentials_text: form.credentials_text,
                },
              })
            }
          />
        </CardFooter>
      </Card>

      <Card className="bg-surface border-outline rounded-lg">
        <CardHeader>
          <CardTitle className="text-xl font-semibold text-on-surface">
            Branch Offices ({officeItems.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
            <h3 className="text-base font-semibold text-on-surface">Add Branch Office</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="office-name">Branch Name</Label>
                <Input
                  id="office-name"
                  value={newOffice.title}
                  onChange={(e) => setNewOffice((p) => ({ ...p, title: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="office-region">Region</Label>
                <Input
                  id="office-region"
                  value={newOffice.region}
                  onChange={(e) => setNewOffice((p) => ({ ...p, region: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="office-address">Address</Label>
                <Input
                  id="office-address"
                  value={newOffice.address}
                  onChange={(e) => setNewOffice((p) => ({ ...p, address: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="office-phone">Phone</Label>
                <Input
                  id="office-phone"
                  value={newOffice.phone}
                  onChange={(e) => setNewOffice((p) => ({ ...p, phone: e.target.value }))}
                  className="h-11 bg-surface border-outline"
                />
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={!newOffice.title.trim() || savingKey === 'create-office'}
              onClick={handleAddOffice}
              className="h-11 px-4 gap-2 border-outline"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Add Branch Office</span>
            </Button>
          </div>

          {officeItems.length > 0 && (
            <div className="space-y-2">
              {officeItems.map((office) => (
                <div
                  key={office.id}
                  className="flex items-center justify-between gap-4 rounded-lg border border-outline p-4 bg-surface"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-on-surface truncate">{office.title}</p>
                    <p className="text-xs text-on-surface-variant truncate">
                      {office.payload?.address || office.payload?.region || ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Delete ${office.title}`}
                    onClick={() => onRequestDelete?.(office)}
                    className="h-11 w-11 border-outline text-red-600 shrink-0"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function GuidesCmsEditor({
  contents = [],
  onCreateItem,
  onRequestDelete,
  savingKey = '',
}) {
  const articles = useMemo(
    () => (contents || []).filter((item) => item.content_type === 'article'),
    [contents]
  );

  const [newArticle, setNewArticle] = useState({
    title: '',
    slug: '',
    category: 'Buyer Guide',
    summary: '',
    body: '',
    media_url: '',
  });

  const handlePublishGuide = async () => {
    if (!newArticle.title.trim()) return;
    const computedSlug = slugifyTitle(newArticle.slug || newArticle.title) || `guide-${Date.now()}`;
    await onCreateItem?.({
      content_type: 'article',
      title: newArticle.title.trim(),
      slug: computedSlug,
      summary: newArticle.summary.trim() || null,
      body: newArticle.body.trim() || null,
      media_url: newArticle.media_url.trim() || null,
      status: 'PUBLISHED',
      payload: {
        category: newArticle.category.trim() || 'Buyer Guide',
      },
    });
    setNewArticle({
      title: '',
      slug: '',
      category: 'Buyer Guide',
      summary: '',
      body: '',
      media_url: '',
    });
  };

  return (
    <Card className="bg-surface border-outline rounded-lg">
      <CardHeader>
        <CardTitle className="text-xl font-semibold text-on-surface">
          Buyer Guides ({articles.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="rounded-lg border border-outline p-4 space-y-4 bg-surface-variant/40">
          <h3 className="text-base font-semibold text-on-surface">New Guide</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="guide-title">Guide Title</Label>
              <Input
                id="guide-title"
                value={newArticle.title}
                onChange={(e) => setNewArticle((p) => ({ ...p, title: e.target.value }))}
                className="h-11 bg-surface border-outline"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guide-category">Category</Label>
              <Input
                id="guide-category"
                value={newArticle.category}
                onChange={(e) => setNewArticle((p) => ({ ...p, category: e.target.value }))}
                className="h-11 bg-surface border-outline"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="guide-slug">URL Slug (optional — auto-filled from title)</Label>
            <Input
              id="guide-slug"
              value={newArticle.slug}
              onChange={(e) => setNewArticle((p) => ({ ...p, slug: e.target.value }))}
              placeholder="e.g. first-time-homebuyer-checklist"
              className="h-11 bg-surface border-outline"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guide-summary">Short Summary</Label>
            <Textarea
              id="guide-summary"
              rows={2}
              value={newArticle.summary}
              onChange={(e) => setNewArticle((p) => ({ ...p, summary: e.target.value }))}
              className="bg-surface border-outline"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="guide-body">Article Body</Label>
            <Textarea
              id="guide-body"
              rows={5}
              value={newArticle.body}
              onChange={(e) => setNewArticle((p) => ({ ...p, body: e.target.value }))}
              className="bg-surface border-outline"
            />
          </div>
          <CmsMediaField
            id="guide-cover"
            label="Cover Image"
            value={newArticle.media_url}
            onChange={(url) => setNewArticle((p) => ({ ...p, media_url: url }))}
          />
          <Button
            type="button"
            disabled={!newArticle.title.trim() || savingKey === 'create-article'}
            onClick={handlePublishGuide}
            className="h-11 px-6 gap-2 bg-primary hover:bg-primary-hover text-white"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>Publish Guide</span>
          </Button>
        </div>

        {articles.length > 0 && (
          <div className="space-y-2">
            {articles.map((article) => (
              <div
                key={article.id}
                className="flex items-center justify-between gap-4 rounded-lg border border-outline p-4 bg-surface"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-on-surface truncate">{article.title}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="outline" className="text-xs">
                      /guides/{article.slug}
                    </Badge>
                    {article.payload?.category && (
                      <span className="text-xs text-on-surface-variant">{article.payload.category}</span>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label={`Delete ${article.title}`}
                  onClick={() => onRequestDelete?.(article)}
                  className="h-11 w-11 border-outline text-red-600 shrink-0"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
