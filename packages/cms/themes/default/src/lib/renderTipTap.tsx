/**
 * renderTipTap — converts a TipTap JSON document ({ type: 'doc', content: [...] })
 * into a safe HTML string for server-side rendering in themes.
 *
 * Supports the starter-kit node set: doc, paragraph, heading, bulletList,
 * orderedList, listItem, blockquote, codeBlock, hardBreak, text, and the
 * marks bold, italic, underline, strike, code, link, plus image/node.
 *
 * Output is intentionally minimal: no script tags, no event handlers. Unsafe
 * attributes are stripped. The caller is expected to use dangerouslySetInnerHTML
 * (or equivalent) and trust that the TipTap content was authored by editors.
 */

export function renderTipTap(body: unknown): string {
  if (!body || typeof body !== 'object') return '';
  const doc = body as { type?: string; content?: Array<{ type?: string; [key: string]: unknown }> };
  if (doc.type !== 'doc' || !Array.isArray(doc.content)) return '';

  return doc.content.map((node) => renderNode(node)).join('');
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderMarks(
  text: string,
  marks: Array<{ type?: string; attrs?: Record<string, unknown> } | undefined> | undefined,
): string {
  if (!marks || marks.length === 0) return escapeHtml(text);
  let html = escapeHtml(text);
  // Apply marks from outside in so nesting is preserved.
  for (const mark of marks) {
    const type = mark?.type;
    const attrs = mark?.attrs as Record<string, unknown> | undefined;
    switch (type) {
      case 'bold':
        html = `<strong>${html}</strong>`;
        break;
      case 'italic':
        html = `<em>${html}</em>`;
        break;
      case 'underline':
        html = `<u>${html}</u>`;
        break;
      case 'strike':
        html = `<del>${html}</del>`;
        break;
      case 'code':
        html = `<code>${html}</code>`;
        break;
      case 'link': {
        const href = attrs?.href ? String(attrs.href) : '#';
        // Strip javascript: and data: URLs for safety.
        let safeHref = href;
        if (/^(javascript|data|vbscript):/i.test(safeHref)) safeHref = '#';
        html = `<a href="${escapeHtml(safeHref)}">${html}</a>`;
        break;
      }
      default:
        break;
    }
  }
  return html;
}

function renderNode(node: { type?: string; content?: unknown; marks?: unknown; [key: string]: unknown }): string {
  if (!node || typeof node !== 'object') return '';
  const type = node.type as string | undefined;

  // Text node
  if (type === 'text') {
    const text = typeof node.text === 'string' ? node.text : '';
    return renderMarks(text, node.marks as any);
  }

  // Hard break
  if (type === 'hardBreak') return '<br>';

  // Container / block nodes
  const content = Array.isArray(node.content)
    ? node.content.map((c) => renderNode(c as any)).join('')
    : '';

  switch (type) {
    case 'paragraph':
      return `<p>${content}</p>`;
    case 'heading': {
      const level = Math.min(Math.max(Number(node.attrs?.level ?? 1), 1), 6);
      return `<h${level}>${content}</h${level}>`;
    }
    case 'bulletList':
      return `<ul>${content}</ul>`;
    case 'orderedList':
      return `<ol>${content}</ol>`;
    case 'listItem':
      return `<li>${content}</li>`;
    case 'blockquote':
      return `<blockquote>${content}</blockquote>`;
    case 'codeBlock':
      return `<pre><code>${escapeHtml(typeof node.text === 'string' ? node.text : '')}</code></pre>`;
    case 'image': {
      const attrs = node.attrs as Record<string, unknown> | undefined;
      const src = attrs?.src ? String(attrs.src) : '';
      const alt = attrs?.alt ? String(attrs.alt) : '';
      if (!src) return '';
      return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" />`;
    }
    default:
      // Unknown node: render its text content inline (fallback).
      return content;
  }
}
