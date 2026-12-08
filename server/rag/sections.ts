import { FRONTMATTER, toPlainText } from '../../scripts/lib/markdown-text';

export interface MarkdownSection {
  title: string;
  text: string;
  page?: string;
}

const PAGE_MARKER = /^\s*<!--\s*(?:page|p[aá]gina)\s*:\s*(\d+)\s*-->\s*$/i;
const HEADING = /^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/;

export function extractMarkdownSections(markdown: string): MarkdownSection[] {
  const body = markdown.replace(FRONTMATTER, '');
  const sections: MarkdownSection[] = [];
  const headingStack: string[] = [];
  let title = '';
  let page: string | undefined;
  let lines: string[] = [];

  const flush = () => {
    const text = toPlainText(lines.join('\n'));
    if (text) sections.push({ title, ...(page ? { page } : {}), text });
    lines = [];
  };

  for (const line of body.split(/\r?\n/)) {
    const pageMatch = line.match(PAGE_MARKER);
    if (pageMatch) {
      flush();
      page = pageMatch[1];
      continue;
    }

    const headingMatch = line.match(HEADING);
    if (headingMatch) {
      flush();
      const level = headingMatch[1].length;
      headingStack.length = level - 1;
      headingStack[level - 1] = headingMatch[2].trim();
      title = headingStack.filter(Boolean).join(' > ');
      continue;
    }

    lines.push(line);
  }

  flush();
  return sections;
}
