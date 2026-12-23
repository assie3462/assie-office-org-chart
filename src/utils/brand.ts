/**
 * Normalizes brand and assignee text for display/export without mutating stored Firestore records.
 * - Unifies "ASSIE", "Assie", and "assie," variants into "assie ," while preserving URLs,
 *   email addresses, filenames, storage keys, and code identifiers.
 * - Maps legacy "Manus" / "マヌス" display references to "Neon".
 */
export function normalizeBrandText(value: string): string {
  if (!value) return value;
  return value
    .replace(/ASSIE\s+OFFICE/gi, '［ assie ，Productions - Fukuoka ．］')
    .replace(/ASSIE\s+Productions\s*-\s*Fukuoka/gi, '［ assie ，Productions - Fukuoka ．］')
    .replace(/［\s*assie\s*,\s*Productions\s*-\s*Fukuoka\s*\.\s*］/gi, '［ assie ，Productions - Fukuoka ．］')
    .replace(/(?<![A-Za-z0-9@._/-])assie(?:[ \t]*,)?(?![ \t]*，)(?![A-Za-z0-9@._/-])/gi, 'assie ,');
}

export function normalizeAssigneeText(value: string): string {
  if (!value) return value;
  return value
    .replace(/(?<![A-Za-z0-9@._/-])manus(?![A-Za-z0-9@._/-])/gi, 'Neon')
    .replace(/マヌス/g, 'Neon');
}

export function normalizeDisplayText(value: string): string {
  return normalizeAssigneeText(normalizeBrandText(value));
}

import { MANUS_ORG_MEMBER, ORG_MEMBERS } from '../data/orgChartData';

export function normalizeOrgMembersForDisplay<
  T extends {
    id: string;
    name: string;
    title: string;
    modelOrTool: string;
    summary: string;
    details: string[];
  },
>(members: T[]): T[] {
  const mapped = members.map((member) => {
    const canonical = ORG_MEMBERS.find((m) => m.id === member.id);
    if (canonical) {
      member = {
        ...member,
        name: member.name || canonical.name,
        title: member.title || canonical.title,
        modelOrTool:
          member.id === 'neon' || /gemini\s*4\s*neon/i.test(member.modelOrTool || '')
            ? 'GPT プラグイン'
            : (member.modelOrTool || canonical.modelOrTool),
        summary: member.summary || canonical.summary,
      };
    }
    if (member.id === 'neon') {
      const mergedTitle = member.title.includes('実務実行')
        ? member.title
        : `${member.title}／実務実行`;
      const mergedSummary = member.summary.replace(/Gemini\s*4\s*Neon/gi, 'GPT プラグイン');
      return {
        ...member,
        modelOrTool: 'GPT プラグイン',
        title: normalizeAssigneeText(mergedTitle),
        summary: normalizeAssigneeText(mergedSummary),
        details: (member.details || []).map((d) => normalizeAssigneeText(d)),
      };
    }
    if (member.id === 'manus' || /^manus|マヌス$/i.test(member.name.trim())) {
      return {
        ...member,
        name: 'Manus',
      };
    }
    if (member.id === 'ashi-ne') {
      const details = (member.details || []).map((d) => normalizeAssigneeText(d));
      if (!details.some((d) => d.includes('支援：ジェニー'))) {
        details.push('Ashi-ne ，の支援：ジェニー');
      }
      return {
        ...member,
        summary: member.summary.includes('ジェニー')
          ? normalizeAssigneeText(member.summary)
          : `${normalizeAssigneeText(member.summary).replace(/。$/, '')}（Ashi-ne ，の支援：ジェニー）。`,
        details,
      };
    }
    if (member.id === 'reed-mow') {
      const details = (member.details || []).map((d) => normalizeAssigneeText(d));
      if (!details.some((d) => d.includes('支援：さかなクン'))) {
        details.push('Reed_Mow ，の支援：さかなクン');
      }
      return {
        ...member,
        summary: member.summary.includes('さかなクン')
          ? normalizeAssigneeText(member.summary)
          : `${normalizeAssigneeText(member.summary).replace(/。$/, '')}（Reed_Mow ，の支援：さかなクン）。`,
        details,
      };
    }
    return {
      ...member,
      name: normalizeAssigneeText(member.name),
      title: normalizeAssigneeText(member.title),
      modelOrTool:
        member.id === 'neon' || /gemini\s*4\s*neon/i.test(member.modelOrTool || '')
          ? 'GPT プラグイン'
          : member.modelOrTool,
      summary: normalizeAssigneeText(member.summary).replace(/Gemini\s*4\s*Neon/gi, 'GPT プラグイン'),
      details: (member.details || []).map((d) => normalizeAssigneeText(d)),
    };
  });

  const hasManus = mapped.some(
    (m) => m.id === 'manus' || /^manus|マヌス$/i.test(m.name.trim())
  );
  if (!hasManus) {
    const manusDisplay = { ...MANUS_ORG_MEMBER } as unknown as T;
    const rainIdx = mapped.findIndex((m) => m.id === 'rain');
    if (rainIdx >= 0) {
      mapped.splice(rainIdx + 1, 0, manusDisplay);
    } else {
      mapped.push(manusDisplay);
    }
  }

  return mapped;
}
