import { useEffect, useMemo, useRef } from 'react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { useUIStore } from '../store/uiStore';

marked.setOptions({
  breaks: true,
  gfm: true,
});

export function Markdown({ content }: { content: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const addToast = useUIStore((s) => s.addToast);

  const sanitizedHtml = useMemo(() => {
    const rawHtml = marked.parse(content, { async: false }) as string;
    return DOMPurify.sanitize(rawHtml, {
      USE_PROFILES: { html: true },
      FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed'],
      FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick'],
    });
  }, [content]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const pres = root.querySelectorAll('pre');
    pres.forEach((pre) => {
      if (pre.dataset.copyEnhanced === 'true') return;
      pre.dataset.copyEnhanced = 'true';
      pre.classList.add('relative');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Copy';
      btn.className =
        'absolute right-2 top-2 rounded-lg border border-slate-700 bg-[#111C2E] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300 transition';

      btn.addEventListener('click', async () => {
        const codeText = pre.querySelector('code')?.textContent ?? pre.textContent ?? '';
        try {
          await navigator.clipboard.writeText(codeText);
          btn.textContent = 'Copied';
          addToast('Copied code block', 'success');
          window.setTimeout(() => {
            btn.textContent = 'Copy';
          }, 1500);
        } catch {
          addToast('Clipboard copy failed', 'error');
        }
      });

      pre.appendChild(btn);
    });
  }, [sanitizedHtml, addToast]);

  return (
    <div
      ref={containerRef}
      className="mintcore-md text-sm leading-relaxed text-slate-200 break-words"
      dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
    />
  );
}
