export const NAME = 'Koh Tom Han';
export const ROLE = 'Security Researcher';

// Newest first. Only list a CVE once its advisory is public.
export const CVES = [
  { id: 'CVE-2026-133403', product: 'Lenovo Smart Connect', what: 'Out-of-bounds read that crashes Windows' },
  { id: 'CVE-2026-89062', product: 'Lenovo Energy Management driver', what: 'Out-of-bounds write that crashes Windows' },
];

// The two glow colours behind each category
export const GLOW: Record<string, [string, string]> = {
  Reverse: ['#7a4f2d', '#3a2618'],
  Crypto: ['#2f5a78', '#1b2f3e'],
  Pwn: ['#84404f', '#40222a'],
  Web: ['#3f6a4c', '#213527'],
  Forensics: ['#5b4a80', '#2c2540'],
  Research: ['#8a5a1f', '#402a12'],
};
