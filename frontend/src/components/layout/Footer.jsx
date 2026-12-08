import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Clock,
  FileText,
  Globe,
  Home,
  Landmark,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  PlayCircle,
  Shield,
  ShieldCheck,
  Tag,
  UserPlus,
  Users,
} from 'lucide-react';
import cmsService from '@/services/cmsService';
import {
  HOMEPAGE_CMS_SLUGS,
  DEFAULT_FOOTER_SECTION,
  mergeSectionPayload,
  sanitizeExternalUrl,
} from '@/components/cms/homepageCmsDefaults';

const LINK_CLS =
  'inline-flex items-center gap-2 text-white/85 hover:text-white transition-colors underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-sm';

export default function Footer() {
  const [footer, setFooter] = useState(DEFAULT_FOOTER_SECTION);

  useEffect(() => {
    let mounted = true;
    cmsService
      .getPublicContentBySlug('page', HOMEPAGE_CMS_SLUGS.footer)
      .then((item) => {
        if (mounted && item) {
          setFooter(mergeSectionPayload(item, DEFAULT_FOOTER_SECTION));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const telHref = `tel:${String(footer.phone || DEFAULT_FOOTER_SECTION.phone).replace(/[^\d+]/g, '')}`;
  const mailHref = `mailto:${footer.email || DEFAULT_FOOTER_SECTION.email}`;
  const websiteHref = sanitizeExternalUrl(footer.website_url, DEFAULT_FOOTER_SECTION.website_url);
  const joinHref = sanitizeExternalUrl(footer.join_url, DEFAULT_FOOTER_SECTION.join_url);
  const youtubeHref = sanitizeExternalUrl(footer.youtube_url, DEFAULT_FOOTER_SECTION.youtube_url);

  return (
    <footer className="bg-[#115E59] border-t-4 border-[#0F766E] text-white pt-12 pb-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8 max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 w-full">
        {/* Column 1: Brand & Contact */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-bold font-display tracking-tight text-white">
              {footer.company_name}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#CCFBF1]">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              <span>{footer.accreditation}</span>
            </span>
          </div>
          <div className="flex flex-col gap-2 text-sm leading-relaxed font-sans text-white/85">
            <div className="flex items-start gap-2">
              <MapPin className="size-4 text-[#CCFBF1] shrink-0 mt-1" aria-hidden="true" />
              <span>{footer.address}</span>
            </div>
            <a href={telHref} className={LINK_CLS}>
              <Phone className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
              <span>{footer.phone}</span>
            </a>
            <a href={mailHref} className={LINK_CLS}>
              <Mail className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
              <span>{footer.email}</span>
            </a>
          </div>
          <div className="flex flex-wrap gap-4 pt-1 text-xs font-sans">
            <a
              className={LINK_CLS}
              href={websiteHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Globe className="size-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
              <span>Official Website</span>
            </a>
            <a
              className={LINK_CLS}
              href={joinHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <UserPlus className="size-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
              <span>Join Our Team</span>
            </a>
            <a
              className={LINK_CLS}
              href={youtubeHref}
              target="_blank"
              rel="noopener noreferrer"
            >
              <PlayCircle className="size-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
              <span>YouTube</span>
            </a>
          </div>
        </div>

        {/* Column 2: Quick Links */}
        <div className="flex flex-col gap-4">
          <h4 className="text-base font-semibold font-display tracking-tight text-white">
            Quick Links
          </h4>
          <ul className="flex flex-col gap-2 text-sm font-sans">
            <li>
              <Link className={LINK_CLS} to="/">
                <Home className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>Home</span>
              </Link>
            </li>
            <li>
              <Link className={LINK_CLS} to="/properties">
                <Building2 className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>Properties</span>
              </Link>
            </li>
            <li>
              <Link className={LINK_CLS} to="/guides">
                <BookOpen className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>Guides</span>
              </Link>
            </li>
            <li>
              <Link className={LINK_CLS} to="/about">
                <Users className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>About Us</span>
              </Link>
            </li>
            <li>
              <Link className={LINK_CLS} to="/contact">
                <MessageSquare className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>Contact Us</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Properties */}
        <div className="flex flex-col gap-4">
          <h4 className="text-base font-semibold font-display tracking-tight text-white">
            Properties
          </h4>
          <ul className="flex flex-col gap-2 text-sm font-sans">
            <li>
              <Link className={LINK_CLS} to="/properties">
                <Home className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>House &amp; Lot</span>
              </Link>
            </li>
            <li>
              <Link className={LINK_CLS} to="/properties">
                <Landmark className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>Affordable Homes</span>
              </Link>
            </li>
            <li>
              <Link className={LINK_CLS} to="/properties">
                <Tag className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
                <span>Foreclosed Properties</span>
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Branches & Office Hours */}
        <div className="flex flex-col gap-4">
          <h4 className="text-base font-semibold font-display tracking-tight text-white">
            Branches &amp; Hours
          </h4>
          <div className="flex flex-col gap-2 text-sm font-sans text-white/85">
            <div className="flex items-center gap-2">
              <Clock className="size-4 text-[#CCFBF1] shrink-0" aria-hidden="true" />
              <span>{footer.office_hours}</span>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="size-4 text-[#CCFBF1] shrink-0 mt-1" aria-hidden="true" />
              <span>{footer.branches_summary}</span>
            </div>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-[#FF8559] hover:bg-[#F07144] text-white text-sm font-semibold transition-colors self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <span>Contact a Branch</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="mt-12 pt-6 border-t border-white/15 max-w-[1440px] mx-auto px-4 md:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center gap-4 text-xs font-sans text-white/80">
        <p>&copy; {new Date().getFullYear()} {footer.copyright_text}</p>
        <div className="flex flex-wrap gap-6">
          <Link className={LINK_CLS} to="/privacy">
            <Shield className="size-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
            <span>Privacy Policy</span>
          </Link>
          <Link className={LINK_CLS} to="/terms">
            <FileText className="size-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
            <span>Terms of Service</span>
          </Link>
          <Link className={LINK_CLS} to="/contact">
            <Building2 className="size-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
            <span>Branch Directory</span>
          </Link>
          <Link className={LINK_CLS} to="/register/agent">
            <UserPlus className="size-3.5 text-[#CCFBF1] shrink-0" aria-hidden="true" />
            <span>Agent Registration</span>
          </Link>
        </div>
      </div>
    </footer>
  );
}
