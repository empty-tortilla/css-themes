// A theme's credit ("A government's design system for public services") reads as the end of a
// sentence wherever the site shows it: "After a government's design system for public
// services." Its first letter comes down unless it opens a proper name ("Art Deco").
export function afterCredit(credit: string): string {
  const [first = '', second = ''] = credit.split(' ');
  const article = /^(A|An|The|Two)$/.test(first);
  if (!/^[A-Z][a-z-]*$/.test(first) || (!article && /^[A-Z]/.test(second))) return credit;
  return credit[0].toLowerCase() + credit.slice(1);
}
