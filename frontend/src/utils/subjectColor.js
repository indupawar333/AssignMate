// A stable colour per subject name, so "Maths" always has the same dot everywhere.
export function subjectColor(subject) {
  let hash = 0;
  for (const ch of subject.trim().toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${hash}, 55%, 42%)`;
}
