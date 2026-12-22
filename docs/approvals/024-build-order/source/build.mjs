// Puts the build order into one page: node docs/approvals/024-build-order/source/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { compare } from './compare.ts';

const here = (name) => new URL(name, import.meta.url), data = compare();
const page = readFileSync(here('page.html'), 'utf8').replaceAll('\r\n', '\n').replace('/*data*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'));
writeFileSync(here('../play.html'), page);
const count = (key) => data.tasks.filter((t) => t[key]).length;
console.log(JSON.stringify({ tasks: data.tasks.length, fresh: count('fresh'), moved: count('moved'), changed: count('changed'), mockup: count('mockup'), decide: count('decide'), kb: Math.round(page.length / 1024) }));
