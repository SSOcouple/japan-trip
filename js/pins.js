import { h } from './dom.js';
import { categoryById, iconFor } from './categories.js';

export function pin(place, onSelect) {
  return h('button', {
    type: 'button', class: 'pin', 'aria-label': place.name, 'data-id': place.id,
    style: { '--c': categoryById(place.category)?.color ?? '#14233b' },
    onclick: e => { e.stopPropagation(); onSelect(place.id); },
  }, h('span', { class: 'pin-icon', 'aria-hidden': 'true' }, iconFor(place.category, place.sub)),
    h('span', { class: 'pin-name' }, place.name));
}
