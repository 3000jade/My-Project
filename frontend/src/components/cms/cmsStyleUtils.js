/**
 * Visual style presets and resolver for CMS banners and public page elements.
 * Supports layout, font, color, and shape customization with DESIGN.md defaults.
 */

export const CMS_COLOR_PRESETS = [
  { id: 'teal', label: 'Teal', bg: '#0F766E', text: '#FFFFFF', accent: '#CCFBF1' },
  { id: 'slate', label: 'Slate', bg: '#1E293B', text: '#FFFFFF', accent: '#94A3B8' },
  { id: 'coral', label: 'Coral', bg: '#FF6B6B', text: '#1E293B', accent: '#FFFFFF' },
  { id: 'paper', label: 'Light', bg: '#FFFFFF', text: '#1E293B', accent: '#0F766E' },
  { id: 'mist', label: 'Soft Gray', bg: '#F8FAFC', text: '#1E293B', accent: '#0F766E' },
];

export const CMS_FONT_OPTIONS = [
  { value: 'sans', label: 'Figtree (Default)', fontFamily: "'Figtree Variable', Figtree, sans-serif" },
  { value: 'geist', label: 'Geist (Modern)', fontFamily: "'Geist Variable', Geist, sans-serif" },
  { value: 'serif', label: 'Editorial Serif', fontFamily: 'Georgia, Cambria, serif' },
  { value: 'mono', label: 'Monospace', fontFamily: 'ui-monospace, SFMono-Regular, monospace' },
];

export const CMS_FONT_SIZE_CLASSES = {
  sm: 'text-xs sm:text-sm',
  base: 'text-sm sm:text-base',
  lg: 'text-base sm:text-lg',
  xl: 'text-lg sm:text-xl',
};

export const CMS_RADIUS_CLASSES = {
  sharp: 'rounded-none',
  soft: 'rounded-xl',
  pill: 'rounded-full',
};

export const CMS_PADDING_CLASSES = {
  compact: 'px-4 py-2',
  comfortable: 'px-5 py-3.5',
  spacious: 'px-6 py-5',
};

export const CMS_SHADOW_CLASSES = {
  none: 'shadow-none',
  subtle: 'shadow-xs',
  elevated: 'shadow-lg',
};

export const CMS_ALIGN_CLASSES = {
  left: 'text-left justify-between',
  center: 'text-center justify-center',
  right: 'text-right justify-end',
};

const THEME_FALLBACK_COLORS = {
  teal: { backgroundColor: '#0F766E', textColor: '#FFFFFF', buttonColor: '#FFFFFF' },
  slate: { backgroundColor: '#1E293B', textColor: '#FFFFFF', buttonColor: '#FFFFFF' },
  coral: { backgroundColor: '#FF6B6B', textColor: '#1E293B', buttonColor: '#1E293B' },
};

/**
 * Resolves a CMS item's visual style object into safe inline styles and Tailwind classes.
 */
export function resolveCmsElementStyle(payload = {}) {
  const style = payload?.style && typeof payload.style === 'object' ? payload.style : {};
  const themeKey = payload?.theme || 'teal';
  const fallback = THEME_FALLBACK_COLORS[themeKey] || THEME_FALLBACK_COLORS.teal;

  const fontOption =
    CMS_FONT_OPTIONS.find((f) => f.value === style.fontFamily) || CMS_FONT_OPTIONS[0];

  const backgroundColor = style.backgroundColor || fallback.backgroundColor;
  const textColor = style.textColor || fallback.textColor;
  const buttonColor = style.buttonColor || fallback.buttonColor;

  const fontSizeClass = CMS_FONT_SIZE_CLASSES[style.fontSize] || CMS_FONT_SIZE_CLASSES.sm;
  const radiusClass = CMS_RADIUS_CLASSES[style.borderRadius] || CMS_RADIUS_CLASSES.sharp;
  const paddingClass = CMS_PADDING_CLASSES[style.padding] || CMS_PADDING_CLASSES.comfortable;
  const shadowClass = CMS_SHADOW_CLASSES[style.shadow] || CMS_SHADOW_CLASSES.none;
  const alignClass = CMS_ALIGN_CLASSES[style.alignment] || CMS_ALIGN_CLASSES.left;

  return {
    containerStyle: {
      backgroundColor,
      color: textColor,
      fontFamily: fontOption.fontFamily,
    },
    buttonStyle: {
      color: buttonColor,
      borderColor: buttonColor,
    },
    className: `${fontSizeClass} ${radiusClass} ${paddingClass} ${shadowClass}`.trim(),
    alignClass,
    resolved: {
      backgroundColor,
      textColor,
      buttonColor,
      fontFamily: fontOption.value,
      fontSize: style.fontSize || 'sm',
      borderRadius: style.borderRadius || 'sharp',
      padding: style.padding || 'comfortable',
      shadow: style.shadow || 'none',
      alignment: style.alignment || 'left',
    },
  };
}
