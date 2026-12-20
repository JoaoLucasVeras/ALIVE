import { expect, it } from 'vitest';

const packages = {
  '@alive/data': () => import('@alive/data'),
  '@alive/sim': () => import('@alive/sim'),
  '@alive/hex': () => import('@alive/hex'),
  '@alive/mapgen': () => import('@alive/mapgen'),
  '@alive/net': () => import('@alive/net'),
  '@alive/client': () => import('@alive/client'),
  '@alive/server': () => import('@alive/server'),
  '@alive/tools': () => import('@alive/tools'),
};

it.each(Object.entries(packages))('%s can be imported by name', async (_name, load) => {
  await expect(load()).resolves.toBeDefined();
});
