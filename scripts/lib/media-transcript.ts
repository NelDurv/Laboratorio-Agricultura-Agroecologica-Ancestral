const TIMESTAMP_RANGE =
  /^\s*((?:\d{2,}:)?\d{2}:\d{2}[.,]\d{1,3})\s+-->\s+((?:\d{2,}:)?\d{2}:\d{2}[.,]\d{1,3})(?:\s+.*)?$/;

interface SubtitleCue {
  start: string;
  end: string;
  lines: string[];
}

function timestampMilliseconds(value: string): number | null {
  const parts = value.replace(',', '.').split(':');
  const seconds = parts.pop();
  const [wholeSeconds, fraction = '0'] = (seconds ?? '').split('.');
  const minutes = Number(parts.pop());
  const hours = Number(parts.pop() ?? '0');
  const secondsValue = Number(wholeSeconds);

  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    !Number.isInteger(secondsValue) ||
    minutes < 0 ||
    minutes > 59 ||
    secondsValue < 0 ||
    secondsValue > 59
  ) return null;

  return ((hours * 60 + minutes) * 60 + secondsValue) * 1000 +
    Number(fraction.padEnd(3, '0'));
}

function cleanCueText(text: string): string {
  return text
    .replace(/<v(?:\.[\w-]+)?\s+([^>]+)>/gi, '$1: ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/(?:&apos;|&#39;)/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function subtitleTranscriptToMarkdown(input: string): string {
  const cues: string[] = [];
  let cue: SubtitleCue | undefined;

  const flush = () => {
    if (!cue) return;
    const text = cleanCueText(cue.lines.join(' '));
    if (text) {
      const start = cue.start.replace(',', '.');
      const end = cue.end.replace(',', '.');
      cues.push(`[${start} - ${end}] ${text}`);
    }
    cue = undefined;
  };

  for (const line of input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')) {
    const match = line.match(TIMESTAMP_RANGE);
    if (match) {
      const start = timestampMilliseconds(match[1]);
      const end = timestampMilliseconds(match[2]);
      if (start === null || end === null || end < start) {
        throw new Error(`Rango de tiempo de subtítulo inválido: ${line.trim()}`);
      }
      flush();
      cue = { start: match[1], end: match[2], lines: [] };
      continue;
    }
    if (line.includes('-->')) {
      throw new Error(`Marca de tiempo de subtítulo inválida: ${line.trim()}`);
    }
    if (cue && line.trim()) cue.lines.push(line.trim());
  }
  flush();

  if (cues.length === 0) {
    throw new Error('No se encontraron subtítulos con marcas de tiempo válidas.');
  }

  return `## Transcripción\n\n${cues.join('\n\n')}`;
}
