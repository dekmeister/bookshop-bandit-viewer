/** TabBar (phone) / Rail (900px and up): same markup, styled by layout. */
import { href } from '../lib/router';
import { BooksIcon, InfoIcon, SearchIcon } from './icons';

export type Tab = 'search' | 'browse' | 'about' | null;

export function Nav({ active }: { active: Tab }) {
  const item = (tab: Exclude<Tab, null>, to: string, label: string, Icon: typeof SearchIcon) => (
    <a class="tab" href={to} aria-current={active === tab ? 'page' : undefined}>
      <Icon size={22} width={active === tab ? 2 : 1.8} />
      {label}
    </a>
  );
  return (
    <nav class="tabbar" aria-label="Main">
      {item('search', href.search(), 'Search', SearchIcon)}
      {item('browse', href.browse(), 'Browse', BooksIcon)}
      {item('about', href.about(), 'About', InfoIcon)}
    </nav>
  );
}
