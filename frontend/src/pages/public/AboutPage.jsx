import React, { useState, useEffect, useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Users } from 'lucide-react';
import { salesDepartmentPhoto, staffDepartments } from '../../mockData/mockAbout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import cmsService from '../../services/cmsService';

function groupStaffByDepartment(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const groups = [];
  const byLabel = new Map();
  const usedIds = new Set();

  for (const item of items) {
    const label = item?.payload?.department?.trim() || 'Our Team';
    let group = byLabel.get(label);
    if (!group) {
      const baseId =
        label
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'department';
      let id = baseId;
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      usedIds.add(id);
      group = { id, label, members: [] };
      byLabel.set(label, group);
      groups.push(group);
    }
    group.members.push({
      id: item.id,
      name: item.title || '',
      role: item?.payload?.role || '',
      image: item?.media_url || '',
    });
  }

  return groups;
}

export default function AboutPage() {
  const prefersReducedMotion = useReducedMotion();
  const [cmsAbout, setCmsAbout] = useState(null);
  const [cmsStaff, setCmsStaff] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState('ALL');

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContentBySlug('page', 'about-us')
      .then((item) => {
        if (mounted && item) setCmsAbout(item);
      })
      .catch(() => {});

    cmsService
      .getPublicContents('staff')
      .then((items) => {
        if (mounted && Array.isArray(items)) setCmsStaff(items);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const cmsDepartments = useMemo(() => groupStaffByDepartment(cmsStaff), [cmsStaff]);
  const activeDepartments = cmsDepartments.length > 0 ? cmsDepartments : staffDepartments;
  const totalMembers = useMemo(
    () => activeDepartments.reduce((sum, d) => sum + d.members.length, 0),
    [activeDepartments]
  );

  const visibleDepartments = useMemo(() => {
    if (selectedDeptId === 'ALL') return activeDepartments;
    return activeDepartments.filter((d) => d.id === selectedDeptId);
  }, [activeDepartments, selectedDeptId]);

  const teamHeading = cmsAbout?.payload?.teamHeading || 'Human Shelter Realty Team';
  const teamIntro =
    cmsAbout?.payload?.teamIntro ||
    'Meet the dedicated sales, business development, accounting, marketing, and logistics professionals serving Filipino families across our branches.';
  const bannerImage = cmsAbout?.media_url || salesDepartmentPhoto.image;
  const bannerTitle = cmsAbout?.payload?.bannerTitle || salesDepartmentPhoto.title;
  const bannerSubtitle = cmsAbout?.payload?.bannerSubtitle || salesDepartmentPhoto.subtitle;

  const revealProps = prefersReducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 24 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-60px' },
        transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
      };

  return (
    <div
      className="text-on-surface bg-background font-sans min-h-screen"
      style={{
        backgroundImage: "url('/images/topographic-bg.svg')",
        backgroundRepeat: 'repeat',
        backgroundSize: '600px 600px',
      }}
    >
      <main>
        {/* Hero Section */}
        <section className="pt-32 lg:pt-40 pb-12 max-w-7xl mx-auto px-5 md:px-10 lg:px-12">
          <motion.div className="max-w-3xl flex flex-col gap-6" {...revealProps}>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl text-primary leading-tight font-extrabold tracking-tight">
              {cmsAbout?.title || (
                <>
                  Selling Homes,{' '}
                  <span className="text-accent italic font-sans block">Building Dreams.</span>
                </>
              )}
            </h1>
            <p className="text-lg sm:text-xl text-on-surface-variant max-w-2xl leading-relaxed">
              {cmsAbout?.summary ||
                'Since 1989, Human Shelter has been selling homes and building dreams, helping Filipino families find the perfect home for their needs and empowering real estate agents to discover their purpose.'}
            </p>
            {cmsAbout?.body && (
              <p className="text-base text-on-surface-variant max-w-2xl leading-relaxed whitespace-pre-line">
                {cmsAbout.body}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Badge
                variant="outline"
                className="bg-surface border-outline text-on-surface text-xs font-medium px-3 py-1 normal-case tracking-normal tabular-nums"
              >
                Established 1989 · 37 Years
              </Badge>
              <Badge
                variant="outline"
                className="bg-surface border-outline text-primary text-xs font-medium px-3 py-1 normal-case tracking-normal tabular-nums gap-1.5"
              >
                <Users className="size-3.5" aria-hidden="true" />
                <span>{totalMembers} Team Members</span>
              </Badge>
            </div>
          </motion.div>
        </section>

        {/* Sales Department Group Photo Banner */}
        <section className="pb-16 max-w-7xl mx-auto px-5 md:px-10 lg:px-12">
          <motion.figure
            className="rounded-2xl overflow-hidden border border-outline bg-surface"
            {...revealProps}
          >
            <div className="relative w-full aspect-video sm:aspect-21/9 bg-surface-variant overflow-hidden">
              <img
                src={bannerImage}
                alt={bannerTitle || 'Human Shelter Realty Corp. Sales Department group photograph'}
                className="w-full h-full object-cover object-center"
              />
            </div>
            <figcaption className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-surface border-t border-outline">
              <div>
                <h2 className="font-display text-lg font-bold text-on-surface">{bannerTitle}</h2>
                <p className="text-sm text-on-surface-variant">{bannerSubtitle}</p>
              </div>
              <Badge variant="default" className="w-fit shrink-0">
                Human Shelter Realty Corp.
              </Badge>
            </figcaption>
          </motion.figure>
        </section>

        {/* Human Shelter Realty Staff Directory */}
        <section id="our-team" className="pb-24 max-w-7xl mx-auto px-5 md:px-10 lg:px-12 w-full">
          <motion.div className="max-w-3xl mb-8 flex flex-col gap-3" {...revealProps}>
            <h2 className="font-display text-primary text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
              {teamHeading}
            </h2>
            <p className="text-on-surface-variant text-base sm:text-lg leading-relaxed">
              {teamIntro}
            </p>
          </motion.div>

          {/* Department Filter Bar */}
          <div
            role="group"
            aria-label="Filter team by department"
            className="flex flex-wrap items-center gap-2 mb-12"
          >
            <Button
              type="button"
              variant={selectedDeptId === 'ALL' ? 'default' : 'outline'}
              aria-pressed={selectedDeptId === 'ALL'}
              onClick={() => setSelectedDeptId('ALL')}
              className="min-h-11 rounded-full px-4 text-xs font-semibold tabular-nums"
            >
              All Departments ({totalMembers})
            </Button>
            {activeDepartments.map((dept) => {
              const isSelected = selectedDeptId === dept.id;
              return (
                <Button
                  key={dept.id}
                  type="button"
                  variant={isSelected ? 'default' : 'outline'}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDeptId(dept.id)}
                  className="min-h-11 rounded-full px-4 text-xs font-semibold tabular-nums"
                >
                  {dept.label} ({dept.members.length})
                </Button>
              );
            })}
          </div>

          {/* Department Sections */}
          <div className="space-y-14">
            {visibleDepartments.map((dept) => (
              <div key={dept.id} id={dept.id} className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-outline">
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-on-surface tracking-tight">
                    {dept.label}
                  </h3>
                  <Badge variant="outline" className="text-xs font-medium tabular-nums">
                    {dept.members.length} {dept.members.length === 1 ? 'Member' : 'Members'}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {dept.members.map((member) => {
                    const initials = (member.name || '')
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean)
                      .map((part) => part[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <article
                        key={member.id}
                        className="group rounded-xl overflow-hidden bg-surface border border-outline transition-colors hover:border-primary/40"
                      >
                        <div className="aspect-square w-full bg-surface-variant overflow-hidden relative">
                          {member.image ? (
                            <img
                              src={member.image}
                              alt={`${member.name} — ${member.role}`}
                              loading="lazy"
                              className="w-full h-full object-cover object-top motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-surface-variant text-primary gap-2">
                              <span className="size-16 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-display font-bold text-xl">
                                {initials}
                              </span>
                              <span className="text-xs text-on-surface-variant">
                                Photo coming soon
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-4 flex flex-col gap-1">
                          <h4 className="font-display text-base font-bold text-on-surface leading-snug">
                            {member.name}
                          </h4>
                          <p className="text-xs font-semibold text-primary tracking-wide">
                            {member.role}
                          </p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
