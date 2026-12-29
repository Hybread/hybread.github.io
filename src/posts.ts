import { getCollection } from 'astro:content';

/** Published write-ups in player order. Drafts only show while running `npm run dev`. */
export async function getPosts() {
  const posts = await getCollection('writeups', ({ data }) => import.meta.env.DEV || !data.draft);
  return posts.sort((a, b) => a.data.order - b.data.order);
}

export const link = (post: { id: string }) => `/write-ups/${post.id}/`;

/** The picture for a post: its own logo from public/logos/, or the bread. */
export const art = (post: { data: { logo?: string } }) => (post.data.logo ? `/logos/${post.data.logo}` : '/bread.png');

export const day = (date: Date, month: 'short' | 'long' = 'short') =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' });

export function minutes(markdown = '') {
  const words = markdown.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}
