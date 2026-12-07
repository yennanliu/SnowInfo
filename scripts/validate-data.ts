import { validateRows } from '../src/data/resortList';
import { loadResortList, RESORT_LIST_PATH } from './loadResortList';

const path = process.argv[2] ?? RESORT_LIST_PATH;
const { header, rows } = loadResortList(path);
const errors = validateRows(rows, header);
if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\n${errors.length} problem(s) in ${path}`);
  process.exit(1);
}
console.log(`OK: ${rows.length} resorts in ${path}`);
