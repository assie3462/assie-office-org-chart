/**
 * Normalizes brand and assignee text for display/export without mutating stored Firestore records.
 * - Unifies "ASSIE", "Assie", and "assie," variants into "assie ," while preserving URLs,
 *   email addresses, filenames, storage keys, and code identifiers.
 * - Maps legacy "Manus" / "マヌス" display references to "Neon".
 */
export function normalizeBrandText(value: string): string {
  if (!value) return value;
  return value.replace(/(?<![A-Za-z0-9@._/-])assie(?:[ \t]*,)?(?![A-Za-z0-9@._/-])/gi, 'assie ,');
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
  const hasNeon = members.some((m) => m.id === 'neon');
  return members
    .filter((m) => !(hasNeon && m.id === 'manus'))
    .map((member) => {
      if (member.id === 'neon') {
        const mergedTitle = member.title.includes('実務実行')
          ? member.title
          : `${member.title}／実務実行`;
        const mergedSummary = member.summary.includes('実務タスク')
          ? member.summary
          : `${member.summary.replace(/。$/, '')}に加え、事前承認された運用範囲内で日々の定型実務タスクとオペレーションを実行します。`;
        return {
          ...member,
          title: normalizeAssigneeText(mergedTitle),
          summary: normalizeAssigneeText(mergedSummary),
          details: (member.details || []).map((d) => normalizeAssigneeText(d)),
        };
      }
      if (
        member.id === 'manus' ||
        /manus|マヌス/i.test(member.name) ||
        /manus|マヌス/i.test(member.summary)
      ) {
        return {
          ...member,
          name: 'Neon',
          title:
            member.title === '実務実行'
              ? '内部監査／実務実行'
              : normalizeAssigneeText(member.title),
          summary: normalizeAssigneeText(member.summary),
          details: (member.details || []).map((d) => normalizeAssigneeText(d)),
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
        summary: normalizeAssigneeText(member.summary),
        details: (member.details || []).map((d) => normalizeAssigneeText(d)),
      };
    });
}
