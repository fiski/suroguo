export interface Run { redacted: boolean; text: string }

const BLOCKS = /█+/g;

export function splitRedactions(text: string): Run[] {
  const runs: Run[] = [];
  let last = 0;
  for (const m of text.matchAll(BLOCKS)) {
    if (m.index > last) runs.push({ redacted: false, text: text.slice(last, m.index) });
    runs.push({ redacted: true, text: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length || runs.length === 0) runs.push({ redacted: false, text: text.slice(last) });
  return runs;
}

interface HastNode { type: string; value?: string; children?: HastNode[]; tagName?: string; properties?: Record<string, unknown> }

/** Rehype plugin: wraps runs of █ in <span class="redacted"> so they render as solid bars. */
export function rehypeRedact() {
  const walk = (node: HastNode) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child) => {
      if (child.type === 'text' && child.value?.includes('█')) {
        return splitRedactions(child.value).map((r) =>
          r.redacted
            ? { type: 'element', tagName: 'span', properties: { className: ['redacted'], ariaLabel: 'redacted' }, children: [{ type: 'text', value: r.text }] }
            : { type: 'text', value: r.text },
        );
      }
      walk(child);
      return [child];
    });
  };
  return (tree: HastNode) => walk(tree);
}
