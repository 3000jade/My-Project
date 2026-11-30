/**
 * Same-origin postMessage bridge between the Admin Visual Studio (parent)
 * and the embedded real public page (iframe loaded with ?cms_preview=1).
 */

export const CMS_PREVIEW_QUERY_PARAM = 'cms_preview';

export const CMS_BRIDGE_EVENTS = {
  READY: 'CMS_PREVIEW_READY',
  STATE: 'CMS_PREVIEW_STATE',
  SELECT_ITEM: 'CMS_SELECT_ITEM',
};

export function isCmsPreviewFrame() {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get(CMS_PREVIEW_QUERY_PARAM) === '1';
  } catch {
    return false;
  }
}

export function postToPreviewIframe(iframeEl, payload) {
  if (!iframeEl?.contentWindow || typeof window === 'undefined') return;
  iframeEl.contentWindow.postMessage(payload, window.location.origin);
}

export function postToStudioParent(payload) {
  if (typeof window === 'undefined' || !window.parent || window.parent === window) return;
  window.parent.postMessage(payload, window.location.origin);
}

export function subscribeBridgeMessages(handler) {
  if (typeof window === 'undefined') return () => {};
  const listener = (event) => {
    if (event.origin !== window.location.origin) return;
    if (!event.data || typeof event.data !== 'object') return;
    handler(event.data, event);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
