type GradeLabel = string | null | undefined;

export function prizeDisplayName(name: string, grade: GradeLabel): string {
  if (grade) {
    for (const suffix of [`（${grade}）`, `(${grade})`]) {
      if (name.endsWith(suffix)) return name.slice(0, -suffix.length);
    }
  }
  return name;
}

export function PrizeGradeBadge({ grade }: { readonly grade: GradeLabel }) {
  return grade ? <span className="prize-tier prize-grade-badge">{grade}</span> : null;
}
