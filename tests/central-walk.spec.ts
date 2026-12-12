import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test.use({
  launchOptions:
    process.platform === 'darwin' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {},
});

test('Central Helsinki reuses the district when walking outside and upstairs', async ({ page }, info) => {
  test.skip(!!process.env.KERROS_E2E_PRODUCTION, 'Uses the development map diagnostics');
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => {
    if (e.type() === 'error' && /THREE\.|WebGL/.test(e.text())) errors.push(e.text());
  });
  await page.route('**/vectortiles/stylejson/**', route =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [{ id: 'bg', type: 'background', paint: { 'background-color': '#ecece5' } }],
      },
    }),
  );
  await page.goto('/app.html');
  await page.getByRole('button', { name: /Central Helsinki.*Multi-Building/ }).click();
  await expect(page.locator('.map-wrap')).toHaveAttribute('data-scene', 'ready');
  await page.waitForFunction(() => (window as any).__kerrosMap.getLayer('kerros-3d').implementation.growth === 1);
  // Follow a real wall on the opposite side of the square through mode and floor changes.
  const neighbor = () =>
    page.evaluate(() => {
      const layer = (window as any).__kerrosMap.getLayer('kerros-3d').implementation;
      const floor = layer.project.floors.find((f: any) => f.name.includes('Theatre · Grand Foyer'));
      const wall = layer.project.barriers.find((b: any) => b.floorId === floor.id);
      const mesh = layer.scene.children.find((o: any) => o.userData.spans?.some((span: any) => span.id === wall.id));
      return { geometry: mesh.geometry.uuid, z: mesh.position.z };
    });
  const original = await neighbor();
  expect(original.z).toBe(0);
  await page.evaluate(() => {
    const layer = (window as any).__kerrosMap.getLayer('kerros-3d').implementation;
    const update = layer.update;
    layer.update = function (...args: unknown[]) {
      const start = performance.now();
      update.apply(this, args);
      if (this.walking) {
        this.entryTime = performance.now() - start;
        this.update = update;
      }
    };
  });
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
  await page.waitForFunction(
    () => (window as any).__kerrosWalk && (window as any).__kerrosMap.getLayer('kerros-3d').implementation.walking,
  );
  expect(await neighbor()).toEqual(original);
  const stats = await page.evaluate(async () => {
    const m = (window as any).__kerrosMap,
      layer = m.getLayer('kerros-3d').implementation;
    const frames = [];
    for (let i = 0; i < 24; i++) {
      (window as any).__kerrosWalk.place([0, 0], i * 15);
      await new Promise(resolve => m.once('render', resolve));
      frames.push(layer.diagnostics);
    }
    return { entryMs: layer.entryTime, frames };
  });
  await writeFile(info.outputPath('walk-profile.json'), JSON.stringify(stats));
  // Count submitted work instead of imposing a refresh rate on software GL runners.
  const calls = stats.frames.map(f => f.drawCalls);
  expect(Math.min(...calls)).toBeGreaterThan(0);
  expect(Math.max(...calls)).toBeLessThan(350);
  expect(new Set(stats.frames.map(f => f.revision)).size).toBe(1);
  await page.screenshot({ path: info.outputPath('walk.png') });
  const changeFloor = async (label: string) => {
    await page.getByRole('button', { name: 'Active floor', exact: true }).click();
    await page.getByRole('option').filter({ hasText: label }).click();
    await page.waitForFunction(label => {
      const layer = (window as any).__kerrosMap.getLayer('kerros-3d').implementation;
      const active = layer.project.floors.find((f: any) => f.id === layer.activeFloor);
      return layer.walking && (active?.name ?? 'Outdoor site').includes(label);
    }, label);
  };
  await changeFloor('Station · Mezzanine');
  expect(await neighbor()).toEqual({ ...original, z: -5.2 });
  const position = await page.evaluate(() => (window as any).__kerrosWalk.position);
  expect(position[0]).toBeLessThan(-72);
  await page.screenshot({ path: info.outputPath('upstairs.png') });
  await changeFloor('Outdoor site');
  expect(await neighbor()).toEqual(original);
  expect(errors).toEqual([]);
});
