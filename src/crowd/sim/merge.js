// Building writes the shells and landings, rooms writes what is in the flats. One list per storey comes out.
import { FLOORS } from '../../layout.js';
export function mergeFloors(...files) {
  return Array.from({ length: FLOORS }, (_, f) => { const all = files.map((d) => d?.floors?.[f] ?? {}); return { solids: all.flatMap((d) => d.solids ?? []), marks: all.flatMap((d) => d.marks ?? []), loose: all.flatMap((d) => d.loose ?? []) }; });
}
