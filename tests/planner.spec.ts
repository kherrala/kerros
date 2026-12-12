import { expect, test, type Page } from '@playwright/test';
import type { ProjectDocument } from '../src/model/types';
import { newProject } from '../src/model/testFixtures';
import { barrierEnds, distance, toLngLat } from '../src/model/geometry';
import { validateProject } from '../src/model/validate';

test.beforeEach(async ({ page }) => {
  await page.route('**/vectortiles/stylejson/**', route =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [{ id: 'test-background', type: 'background', paint: { 'background-color': '#e6e8e4' } }],
      },
    }),
  );
});

async function floorPixels(page: Page): Promise<number> {
  const screenshot = await page.getByTestId('map-canvas').screenshot();
  return page.evaluate(async data => {
    const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let count = 0;
    // The plan fill is a saturated pastel (cool campus rooms or warm Stockmann cream/brick) — count
    // any pixel whose channels are clearly non-grey, so the check is independent of the palette hue.
    for (let i = 0; i < pixels.length; i += 4) {
      const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
      if (Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b)) > 12) count++;
    }
    return count;
  }, screenshot.toString('base64'));
}

async function canvasPoint(page: Page, x: number, y: number) {
  const box = await page.getByTestId('map-canvas').boundingBox();
  if (!box) throw new Error('Map has no bounds');
  return { x: box.x + box.width * x, y: box.y + box.height * y };
}

async function clickAt(page: Page, point: { x: number; y: number }) {
  await page.mouse.click(point.x, point.y);
}

async function importFile(page: Page, name: string, mimeType: string, buffer: Buffer, tab?: string) {
  // Reference imports live under Structure; a previous footprint import selects Objects.
  await page.locator('.sidebar').getByRole('button', { name: 'Structure', exact: true }).click();
  await page.getByRole('button', { name: 'Import reference drawing', exact: true }).click();
  const dialog = page.getByRole('dialog');
  if (tab) await dialog.getByRole('button', { name: tab, exact: true }).click();
  await dialog.locator('input[type=file]').setInputFiles({ name, mimeType, buffer });
  await dialog.getByRole('button', { name: tab ? 'Import' : 'Align drawing', exact: true }).click();
}

async function rename(page: Page, name: string) {
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByRole('textbox', { name: 'Name', exact: true }).press('Enter');
}

// Wait until the camera is fully idle: a reference element's screen position stops moving.
async function cameraSettled(page: Page, name: string) {
  let previous = '';
  for (let i = 0; i < 30; i++) {
    const box = await page.getByRole('button', { name }).boundingBox();
    const current = box ? `${Math.round(box.x)},${Math.round(box.y)}` : '';
    if (current && current === previous) return;
    previous = current;
    await page.waitForTimeout(300);
  }
  throw new Error(`Camera never settled while watching “${name}”`);
}

async function ready(page: Page) {
  await expect(page.locator('.map-loading')).toHaveCount(0);
  await expect(page.locator('.map-wrap')).toHaveAttribute('data-frame', 'ready');
  // Projects land in Plan viewer by default; these suites exercise the editor.
  await page.getByRole('button', { name: 'Plan editor', exact: true }).click();
}

/** Wait until the plan is flat and still.
 *
 *  Geometry assertions convert screen pixels to metres, and that conversion is only isotropic when
 *  the camera is unpitched: at 16 degrees a vertical pixel is worth ten times a horizontal one, so a
 *  wall aimed "six pixels off level" is really aimed seven metres off. The landing view eases out of
 *  3D, and how far that ease has got by the time a test clicks depends on frame rate — which is to
 *  say, on whether the run has a GPU. Make the precondition explicit rather than lucky. */
async function flatCamera(page: Page) {
  await page.waitForFunction(
    () => {
      const map = (window as unknown as { __kerrosMap?: { getPitch(): number; isMoving(): boolean } }).__kerrosMap;
      return !!map && !map.isMoving() && map.getPitch() < 0.01;
    },
    undefined,
    { timeout: 15000 },
  );
}

async function pickFloor(page: Page, name: string | RegExp, exclude?: string) {
  await page.getByRole('button', { name: 'Active floor' }).click();
  let options = page.locator('.place-option').filter({ hasText: name });
  if (exclude) options = options.filter({ hasNotText: exclude });
  await options.first().click();
}

async function savedProject(page: Page): Promise<ProjectDocument> {
  // A just-committed change flips the header to "Saving…" only on the next render; wait out the
  // debounce so "All changes saved" can never be the PREVIOUS save observed too early.
  await page.waitForTimeout(600);
  await expect(page.locator('.save-status')).toContainText('All changes saved');
  // The style can paint before MapLibre's load event publishes the first view link.
  await expect(page).toHaveURL(/#p=[^&]+/, { timeout: 30_000 });
  return page.evaluate(
    () =>
      new Promise<ProjectDocument>((resolve, reject) => {
        const open = indexedDB.open('kerros-projects', 1);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const id = new URLSearchParams(location.hash.slice(1)).get('p');
          if (!id) {
            db.close();
            reject(new Error('The active project has no view-link ID.'));
            return;
          }
          const req = db.transaction('projects').objectStore('projects').get(id);
          req.onsuccess = () => {
            db.close();
            resolve(req.result);
          };
          req.onerror = () => {
            db.close();
            reject(req.error);
          };
        };
      }),
  );
}

// Use the same hardware-backed WebGL path as the renderer specs for the full
// Stockmann model. Leave isolated editor fixtures on the default browser.
const stockmannTest = test.extend({
  launchOptions:
    process.platform === 'darwin' ? { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } : {},
});

stockmannTest(
  'both populated sites render, switch floors, and open 3D without runtime errors',
  async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/app.html');
    await page.getByRole('button', { name: /Stockmann Helsinki.*Open/ }).click();
    await ready(page);
    // The document names its own opening floor (initialFloorId), so the demo lands on the offices
    // rather than the street — a 17-storey building should not open buried under its ground floor.
    const activeFloor = page.getByRole('button', { name: 'Active floor' });
    await expect(activeFloor).toHaveAttribute('data-value', 'floor-08');
    await expect(activeFloor).toContainText('Heritage offices');
    expect((await savedProject(page)).floors.length).toBeGreaterThanOrEqual(8);
    await page.screenshot({ path: testInfo.outputPath('campus-2d.png') });
    await page.getByRole('button', { name: '3D', exact: true }).click();
    await expect(page.locator('.map-wrap')).toHaveClass(/perspective/);
    await page.getByRole('button', { name: 'Cutaway', exact: true }).click();
    await expect(page.getByRole('button', { name: 'All floors', exact: true })).toBeVisible();
    await page.waitForTimeout(800); // Wait for the intentional camera/building entrance animation.
    await page.screenshot({ path: testInfo.outputPath('campus-stack.png') });
    await page.getByRole('button', { name: 'All floors', exact: true }).click();
    await pickFloor(page, 'Food Market Herkku');
    await page.waitForTimeout(800);
    await page.screenshot({ path: testInfo.outputPath('basement.png') });
    await page.getByRole('button', { name: 'All spaces', exact: true }).click();
    expect(errors).toEqual([]);
  },
);

test('import, align, trace, attach, save, export and reopen a complete site', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);

  const origin = newProject().origin;
  const footprint = {
    type: 'Feature',
    properties: { name: 'Test building' },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [-20, -15],
          [20, -15],
          [20, 15],
          [-20, 15],
          [-20, -15],
        ].map(p => toLngLat(p as [number, number], origin)),
      ],
    },
  };
  await importFile(
    page,
    'footprint.geojson',
    'application/geo+json',
    Buffer.from(JSON.stringify(footprint)),
    'GeoJSON',
  );
  await expect(page.getByRole('heading', { name: 'Test building' })).toBeVisible();
  await page.getByRole('button', { name: 'Create floor walls' }).click();
  expect((await savedProject(page)).barriers).toHaveLength(4);
  await page.getByRole('button', { name: 'Fit floor', exact: true }).click();
  await cameraSettled(page, 'Move vertex 1');
  const vertex = async (index: number) => {
    const b = await page.getByRole('button', { name: `Move vertex ${index}` }).boundingBox();
    if (!b) throw new Error('Missing footprint vertex');
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const [sw, se, ne, nw] = await Promise.all([1, 2, 3, 4].map(vertex));
  // Split the footprint with a wall across the middle, west edge → east edge. (Horizontal, not
  // top→bottom: the drawing instruction bar overlays the bottom strip of the map, so a bottom-edge
  // click would land on the bar rather than the canvas.)
  const left = { x: (sw.x + nw.x) / 2, y: (sw.y + nw.y) / 2 },
    right = { x: (se.x + ne.x) / 2, y: (se.y + ne.y) / 2 };
  await page.getByRole('button', { name: 'Wall tool', exact: true }).click();
  // The map reads the active tool from props: wait until the tool instruction proves the wall
  // tool reached the canvas, or a fast follow-up click still lands as a select-tool click.
  await expect(page.locator('.tool-instruction')).toContainText('Click on the map to start');
  // The test key cannot load MML sources, so the "Basemap unavailable" banner may sit over a
  // facade; dismiss it before drawing across the plan.
  if (await page.locator('.map-error').count()) await page.locator('.map-error').click();
  await clickAt(page, left);
  await clickAt(page, right);
  await page.keyboard.press('Enter');
  expect((await savedProject(page)).barriers).toHaveLength(7);
  await page.getByRole('button', { name: 'Door tool', exact: true }).click();
  await expect(page.locator('.tool-instruction')).toContainText('Click a supporting wall');
  await clickAt(page, { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 });
  await page.getByRole('button', { name: 'Select tool', exact: true }).click();
  await rename(page, 'Lobby door');
  const withDoor = await savedProject(page);
  const door = withDoor.objects.find(o => o.name === 'Lobby door')!;
  expect(door.barrierId).toBeTruthy();
  expect(door.feedId).toBeTruthy();

  // Generate a modest drawing fixture in the browser; no image or network dependency.
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 800;
    c.height = 600;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 800, 600);
    ctx.strokeStyle = '#606060';
    ctx.lineWidth = 5;
    ctx.strokeRect(80, 60, 640, 480);
    ctx.beginPath();
    ctx.moveTo(400, 60);
    ctx.lineTo(400, 540);
    ctx.stroke();
    return c.toDataURL('image/png').split(',')[1];
  });
  await importFile(page, 'architect.png', 'image/png', Buffer.from(data, 'base64'));
  const image = page.getByAltText('Architectural drawing to align');
  await expect(image).toBeVisible();
  const imageBox = await image.boundingBox();
  await image.click({ position: { x: imageBox!.width * 0.1, y: imageBox!.height * 0.1 } });
  await image.click({ position: { x: imageBox!.width * 0.9, y: imageBox!.height * 0.1 } });
  await clickAt(page, nw);
  await clickAt(page, ne);
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm alignment', exact: true }).click();
  let saved = await savedProject(page);
  expect(saved.drawings).toHaveLength(1);
  expect(saved.drawings[0].scale).toBeCloseTo(40 / 640, 2);
  await page.getByRole('switch', { name: 'Visible', exact: true }).click();
  await page.getByRole('button', { name: 'Close properties' }).click();

  await page.getByRole('button', { name: 'Structure', exact: true }).click();
  await page.getByRole('button', { name: 'Duplicate current floor' }).click();
  saved = await savedProject(page);
  expect(saved.floors).toHaveLength(2);
  const copiedFloorId = (await page.getByRole('button', { name: 'Active floor' }).getAttribute('data-value'))!;
  expect(saved.objects.filter(o => o.floorId === copiedFloorId).every(o => !o.feedId)).toBe(true);
  await pickFloor(page, 'Ground floor', 'copy');
  await page.getByRole('button', { name: /Objects\d*/ }).click();
  await page.getByRole('button', { name: /Lobby door.*door/ }).click();
  expect((await savedProject(page)).objects).toEqual(saved.objects);
  // The reference app supplies no StatusFeed, so the editor offers no monitoring surface at all.
  await expect(page.getByRole('button', { name: 'Live view', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Plan viewer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Move selected object' })).toHaveCount(0);
  // Entering a non-edit mode folds both side panels for a full-bleed map.
  await expect(page.locator('.sidebar')).toHaveCount(0);
  await expect(page.locator('.inspector')).toHaveCount(0);
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await page.screenshot({ path: testInfo.outputPath('imported-site.png') });

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export project' }).click(),
  ]);
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const exported = JSON.parse(Buffer.concat(chunks).toString());
  expect(Object.keys(exported.embeddedAssets)).toHaveLength(1);
  expect(exported).not.toHaveProperty('statuses');
  await page.getByRole('button', { name: 'Show side panel' }).click();
  await page.getByRole('button', { name: 'All spaces', exact: true }).click();
  await page.reload();
  await page.locator('.home-row-main').first().click();
  await ready(page);
  expect((await savedProject(page)).drawings).toHaveLength(2);
  await page.getByRole('button', { name: 'All spaces', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'portable.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await ready(page);
  await expect(page.locator('.drawing-item')).toContainText('architect.png');
  expect(errors).toEqual([]);
});

test('drawing zones with holes, nested areas, fences and gates supports undo', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await pickFloor(page, 'Outdoor site');
  const polygon = async (points: number[][]) => {
    await page.getByRole('button', { name: 'Zone polygon tool' }).click();
    for (const [x, y] of points) await clickAt(page, await canvasPoint(page, x, y));
    await page.keyboard.press('Enter');
  };
  await polygon([
    [0.15, 0.25],
    [0.85, 0.25],
    [0.85, 0.65],
    [0.15, 0.65],
  ]);
  await rename(page, 'Site perimeter');
  const parentId = (await savedProject(page)).objects[0].id;
  await page.getByRole('button', { name: 'All drawing tools' }).click();
  await page.getByRole('button', { name: 'Cut a hole', exact: true }).click();
  for (const [x, y] of [
    [0.2, 0.3],
    [0.3, 0.3],
    [0.3, 0.4],
    [0.2, 0.4],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await page.keyboard.press('Enter');
  expect((await savedProject(page)).objects[0].rings).toHaveLength(2);
  await polygon([
    [0.55, 0.4],
    [0.75, 0.4],
    [0.75, 0.6],
    [0.55, 0.6],
  ]);
  await rename(page, 'Equipment storage');
  await page.getByLabel('Parent zone').selectOption(parentId);
  expect((await savedProject(page)).objects[1].parentId).toBe(parentId);
  await page.getByRole('button', { name: 'All drawing tools' }).click();
  await page.getByRole('button', { name: 'Fence', exact: true }).click();
  await clickAt(page, await canvasPoint(page, 0.15, 0.7));
  await clickAt(page, await canvasPoint(page, 0.85, 0.7));
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'All drawing tools' }).click();
  await page.getByRole('button', { name: 'Gate', exact: true }).click();
  await clickAt(page, await canvasPoint(page, 0.5, 0.7));
  expect((await savedProject(page)).objects.find(o => o.kind === 'gate')?.barrierId).toBeTruthy();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect((await savedProject(page)).objects.some(o => o.kind === 'gate')).toBe(false);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  expect((await savedProject(page)).objects.some(o => o.kind === 'gate')).toBe(true);
});

test('save errors retain work and invalid imports do not replace the current project', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  const before = await savedProject(page);
  await importFile(page, 'invalid.json', 'application/json', Buffer.from('{"schemaVersion":999}'), 'Project');
  await expect(page.getByRole('alert')).toContainText('unsupported schema');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect((await savedProject(page)).id).toBe(before.id);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    };
  });
  await page.getByRole('button', { name: 'Show properties panel', exact: true }).click();
  await page.getByRole('textbox', { name: 'Floor name', exact: true }).fill('Unsaved floor');
  await page.getByRole('textbox', { name: 'Floor name', exact: true }).press('Enter');
  await expect(page.locator('.save-status')).toContainText('Not saved');
  await page.getByRole('button', { name: 'All spaces', exact: true }).click();
  await expect(page.getByLabel('Active floor')).toBeVisible();
  await expect(page.getByLabel('Active floor')).toContainText('Unsaved floor');
  await expect(page.getByRole('button', { name: 'Export project' })).toBeEnabled();
});

test('floor geometry renders while the MML style and tiles are still pending', async ({ page }) => {
  let releaseStyle!: () => void;
  const pending = new Promise<void>(resolve => {
    releaseStyle = resolve;
  });
  await page.route('**/vectortiles/stylejson/**', async route => {
    await pending;
    await route.fulfill({
      json: {
        version: 8,
        sources: {
          pending: { type: 'raster', tiles: ['https://mml-test.invalid/pending-tiles/{z}/{x}/{y}.png'], tileSize: 256 },
        },
        layers: [{ id: 'pending-map', type: 'raster', source: 'pending' }],
      },
    });
  });
  await page.route('**/pending-tiles/**', () => {
    /* Deliberately leave external tiles pending. */
  });
  await page.goto('/app.html');
  await page.getByRole('button', { name: /Stockmann Helsinki.*Open/ }).click();
  await ready(page);
  await expect.poll(() => floorPixels(page)).toBeGreaterThan(1000);
  releaseStyle();
  await expect.poll(() => floorPixels(page)).toBeGreaterThan(1000);
  await page.getByRole('button', { name: 'Map settings' }).click();
  // The host supplies the MML basemap via adapters.basemap, so it selects as the 'host' option (labelled MML).
  await expect(page.getByLabel('Basemap')).toHaveValue('host');
  await page.getByLabel('Basemap').selectOption('plan');
  await expect.poll(() => floorPixels(page)).toBeGreaterThan(1000);
});

test('an unavailable MML style leaves the local floor model visible', async ({ page }) => {
  await page.route('**/vectortiles/stylejson/**', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  await page.goto('/app.html');
  await page.getByRole('button', { name: /Stockmann Helsinki.*Open/ }).click();
  await ready(page);
  await expect(page.locator('.map-error')).toContainText('Basemap unavailable');
  await expect.poll(() => floorPixels(page)).toBeGreaterThan(1000);
});

test('indoor navigation: authored route, cross-floor directions and journey playback', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/app.html');
  await page.getByRole('button', { name: /Stockmann Helsinki.*Open/ }).click();
  await ready(page); // enters Plan editor

  // Route authoring: the Route tool chains nav nodes onto the current floor via map clicks.
  const before = (await savedProject(page)).navNodes?.length ?? 0;
  await page.getByRole('button', { name: 'Route path tool' }).click();
  await expect(page.locator('.tool-instruction')).toContainText('route node');
  // Draw away from Stockmann's dense generated graph so the points cannot weld onto existing nodes.
  await clickAt(page, await canvasPoint(page, 0.82, 0.25));
  await clickAt(page, await canvasPoint(page, 0.88, 0.32));
  await expect.poll(async () => (await savedProject(page)).navNodes?.length ?? 0).toBeGreaterThan(before);
  await page.keyboard.press('Escape');

  // Navigate panel: a cross-floor A→B route produces a multi-step, multi-floor direction list.
  await page.getByRole('button', { name: 'Show navigation panel' }).click();
  await page.getByRole('textbox', { name: 'From' }).fill('Main entrance');
  await page.locator('.place-option').first().click();
  await page.getByRole('textbox', { name: 'To' }).fill('buying & admin');
  await page.locator('.place-option').first().click();
  await expect(page.locator('.nav-step').first()).toBeVisible();
  const stepCount = await page.locator('.nav-step').count();
  expect(stepCount).toBeGreaterThan(2);
  // The route crosses floors, so at least one step names a lift or stairs ride.
  await expect(page.locator('.nav-steps')).toContainText(/Lift|stair|escalator/i);

  // Journey playback advances the active step and cancels cleanly without runtime errors.
  await page.getByRole('button', { name: /Play/ }).click();
  await page.waitForTimeout(2500);
  await expect(page.locator('.nav-step.active')).toBeVisible();
  await page.mouse.click((await canvasPoint(page, 0.5, 0.5)).x, (await canvasPoint(page, 0.5, 0.5)).y); // user gesture cancels
  await page.waitForTimeout(400);
  expect(errors).toEqual([]);
});

test('a floor can be deleted, taking its contents and leaving a loadable document', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);

  // Two floors, so one can go: duplicate the starting floor.
  await page.getByRole('button', { name: 'Structure', exact: true }).click();
  await page.getByRole('button', { name: 'Duplicate current floor' }).click();
  await expect(page.locator('.floor-item:not(.outdoor)')).toHaveCount(2);
  const doomed = (await page.getByRole('button', { name: 'Active floor' }).getAttribute('data-value'))!;

  await page.getByRole('button', { name: 'Show properties panel' }).click();
  await page.getByRole('button', { name: 'Delete this floor' }).click();
  await page.getByRole('button', { name: 'Delete floor', exact: true }).click();

  await expect(page.locator('.floor-item:not(.outdoor)')).toHaveCount(1);
  const after = await savedProject(page);
  expect(after.floors.some(f => f.id === doomed)).toBe(false);
  // Nothing may still point at the floor that went.
  for (const list of [after.objects, after.barriers, after.junctions, after.drawings])
    expect((list as { floorId: string | null }[]).some(x => x.floorId === doomed)).toBe(false);
  expect(errors).toEqual([]);
});

test('walls hold to the building axis, and the partition tool offers the wall a space is missing', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  // A space wider than it is deep. Its long edges define the building's main axis; the wall it is
  // missing is the one that runs the short way across.
  await page.getByRole('button', { name: 'Zone polygon tool' }).click();
  for (const [x, y] of [
    [0.2, 0.3],
    [0.8, 0.3],
    [0.8, 0.6],
    [0.2, 0.6],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await page.keyboard.press('Enter');

  const ends = (project: ProjectDocument, index: number) => {
    const wall = project.barriers[index];
    return [wall.startId, wall.endId].map(id => project.junctions.find(j => j.id === id)!.position);
  };
  // Selecting the new zone opens the inspector and resizes the map. Measure only after
  // that layout settles, otherwise the 600 px pointer move can land outside the canvas.
  await cameraSettled(page, 'Move vertex 1');
  // Aimed 6 px off level over a 600 px run — about half a degree, which nobody means.
  const start = await canvasPoint(page, 0.3, 0.4);
  await page.getByRole('button', { name: 'Wall tool' }).click();
  await clickAt(page, start);
  await expect(page.locator('.tool-instruction')).toContainText('1 point');
  await page.mouse.move(start.x + 600, start.y + 6);
  await expect(page.locator('.tool-instruction')).toContainText('Parallel to floor axis');
  await clickAt(page, { x: start.x + 600, y: start.y + 6 });
  await page.keyboard.press('Enter');
  const [held, heldTo] = ends(await savedProject(page), 0);
  expect(held[1], 'the drawn wall is exactly level, not half a degree off').toBe(heldTo[1]);

  // Aimed 90 px off over the same run — about 8.5°, which somebody does mean.
  const askew = await canvasPoint(page, 0.3, 0.5);
  await page.getByRole('button', { name: 'Wall tool' }).click();
  await clickAt(page, askew);
  await clickAt(page, { x: askew.x + 600, y: askew.y + 90 });
  await page.keyboard.press('Enter');
  const [free, freeTo] = ends(await savedProject(page), 1);
  expect(Math.abs(free[1] - freeTo[1]), 'a deliberate angle is left alone').toBeGreaterThan(1);

  await page.getByRole('button', { name: 'Partition tool' }).click();
  const inside = await canvasPoint(page, 0.6, 0.45);
  await page.mouse.move(inside.x, inside.y);
  await expect(page.locator('.tool-instruction')).toContainText('Click to build the wall shown');
  await clickAt(page, inside);
  const saved = await savedProject(page);
  const [a, b] = ends(saved, saved.barriers.length - 1);
  expect(Math.abs(a[0] - b[0]), 'the offered wall runs square across the space').toBeLessThan(0.02);
  expect(Math.abs(a[1] - b[1]), 'and spans it, rather than stopping at the pointer').toBeGreaterThan(1);
});

// The scoped reset (.kerros-root button { padding: 0 }) must not outrank the component rules layered
// over it. Written without :where() it scores (0,1,1) and beats every single-class rule, silently
// flattening cards and rows to bare text. Cheap to assert, and invisible until someone looks.
test('the scoped reset does not flatten padded buttons', async ({ page }) => {
  await page.goto('/app.html');
  const padded = async (selector: string) => {
    await expect(page.locator(selector).first()).toBeVisible();
    return page
      .locator(selector)
      .first()
      .evaluate(el => {
        const { paddingTop, paddingLeft } = getComputedStyle(el);
        return `${el.tagName} ${paddingTop} ${paddingLeft}`;
      });
  };
  expect(await padded('.home-card'), 'project cards keep their padding').not.toContain('0px 0px');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  expect(await padded('.back-link'), 'the back link keeps its padding').not.toContain('0px 0px');
});

// The structure panel is the only view of the parts of the model that have no shape — a zone
// spanning eleven floors cannot be checked by looking at the plan.
stockmannTest('the structure panel browses zones, their spaces and the doors that bound them', async ({ page }) => {
  await page.goto('/app.html');
  await page
    .getByRole('button', { name: /Stockmann Helsinki.*Open/ })
    .first()
    .click();
  await ready(page);
  await page.getByRole('button', { name: /structure panel/ }).click();
  const panel = page.locator('.structure-panel');
  await panel.getByRole('tab', { name: 'Zones', exact: true }).click();
  await expect(panel).toBeVisible();
  // The demo's zones are derived, not authored: every lift and stair core becomes one circulation
  // zone over the landings that share a shaft.
  await expect(panel.locator('.structure-group h3').first()).toHaveText(/circulation/i);
  await expect(panel.getByRole('button', { name: /^Lift A/ })).toBeVisible();

  await panel
    .getByRole('button', { name: /^Lift A/ })
    .first()
    .click();
  const detail = panel.locator('.structure-detail');
  // A shaft whose landings swallowed their own lobbies would show no ways in at all — the zone
  // would be sealed by its own definition. This is the assertion that catches that.
  await expect(detail.locator('h4').first()).toContainText(/ways in/i);
  const ways = await detail.locator('h4').first().locator('xpath=following-sibling::ul[1]/li').count();
  expect(ways, 'the lift is entered from a lobby on each floor it serves').toBeGreaterThan(5);

  // Picking a space follows the plan to the floor it is on.
  await detail.getByRole('button', { name: 'Find Lift A on map', exact: true }).first().click();
  await expect(page.locator('.floor-item.active:not(.outdoor)')).toBeVisible();
});

// Zones are the part of the ontology a person has to author — portals are read off the plan, but
// what counts as "Finance" is a decision. This goes through the same commit path as the map tools,
// so it has to land in the document and in history like anything else.
test('zones can be authored from the structure panel, and undone', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await page.getByRole('button', { name: 'Zone polygon tool' }).click();
  for (const [x, y] of [
    [0.25, 0.3],
    [0.75, 0.3],
    [0.75, 0.65],
    [0.25, 0.65],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await page.keyboard.press('Enter');
  await rename(page, 'Server room');

  await page.getByRole('button', { name: /structure panel/ }).click();
  const panel = page.locator('.structure-panel');
  await panel.getByRole('tab', { name: 'Zones', exact: true }).click();
  await expect(panel.locator('.structure-empty'), 'a fresh plan has no ontology yet').toBeVisible();

  // The selected area becomes a zone.
  await panel.getByRole('button', { name: /New zone/ }).click();
  const saved = await savedProject(page);
  expect(saved.zones?.[0]?.name).toBe('Server room zone');
  expect(saved.zones?.[0]?.spaceIds).toEqual([saved.objects[0].id]);

  // Renaming writes through, and `connects` is a real schema value rather than a label.
  await panel.getByRole('button', { name: /^Server room zone/ }).click();
  await panel.getByLabel('Zone name').fill('Finance');
  await panel.getByLabel('Connects').selectOption('adjacent');
  const edited = await savedProject(page);
  expect(edited.zones?.[0].name).toBe('Finance');
  expect(edited.zones?.[0].connects).toBe('adjacent');

  // And it is ordinary history, not a side channel.
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect((await savedProject(page)).zones?.[0].connects).toBeUndefined();
});

// Deleting an object that the ontology references used to produce an invalid document, so commit
// refused the whole change and the object stayed on the plan with no error shown — the worst way
// for a bug to present. The demo ships portals and zones, so this exercises the real cascade.
stockmannTest('deleting a door that a portal points at actually deletes it', async ({ page }) => {
  await page.goto('/app.html');
  await page
    .getByRole('button', { name: /Stockmann Helsinki.*Open/ })
    .first()
    .click();
  await ready(page);
  await pickFloor(page, /Heritage offices & design studio/);

  const before = await savedProject(page);
  // A door whose name is unique in the document: core doors repeat their name on every floor they
  // serve, so picking one by name in the object list would select an arbitrary other instance.
  const named = new Map<string, number>();
  for (const o of before.objects) named.set(o.name, (named.get(o.name) ?? 0) + 1);
  const door = before.objects.find(
    o => o.kind === 'door' && named.get(o.name) === 1 && (before.portals ?? []).some(x => x.openingId === o.id),
  )!;
  expect(door, 'the demo has a uniquely named door with a portal on it').toBeTruthy();

  await page.getByRole('button', { name: 'Objects' }).first().click();
  await page.getByRole('textbox', { name: /Search/ }).fill(door.name);
  await page.locator('.object-row').filter({ hasText: door.name }).first().click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete object', exact: true }).click();

  const after = await savedProject(page);
  expect(
    after.objects.some(o => o.id === door.id),
    'the door is gone',
  ).toBe(false);
  expect(
    (after.portals ?? []).some(x => x.openingId === door.id),
    'and so is its portal',
  ).toBe(false);
});

// Placing an opening used to be blind: you clicked at a wall you could only guess the edge of, and
// either it took or you got an error afterwards. The preview and the click now share one rule.
test('an opening previews on the wall it will land on', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  await page.getByRole('button', { name: 'Wall tool' }).click();
  const a = await canvasPoint(page, 0.3, 0.45);
  const b = await canvasPoint(page, 0.7, 0.45);
  await clickAt(page, a);
  await clickAt(page, b);
  await page.keyboard.press('Enter');

  await page.getByRole('button', { name: 'Door tool' }).click();
  const guides = () =>
    page.evaluate(() => {
      const m = (window as unknown as { __kerrosMap?: { querySourceFeatures(id: string): unknown[] } }).__kerrosMap;
      return m ? m.querySourceFeatures('kerros-guide').length : -1;
    });
  // Well away from any wall: nothing to promise, so nothing is drawn.
  await page.mouse.move(a.x, a.y - 220);
  await expect.poll(guides, { message: 'no preview far from a wall' }).toBe(0);

  // Near the wall: the leaf appears on it before any click.
  await page.mouse.move((a.x + b.x) / 2, a.y - 10);
  await expect.poll(guides, { message: 'the leaf previews on the wall' }).toBeGreaterThan(0);

  // And the click lands where the preview said, rather than erroring.
  await clickAt(page, { x: (a.x + b.x) / 2, y: a.y - 10 });
  const saved = await savedProject(page);
  const door = saved.objects.find(o => o.kind === 'door');
  expect(door?.barrierId, 'the door attached to the wall it previewed on').toBe(saved.barriers[0].id);
});

// A wall across a space really divides it, and removing that wall has to ask what to do rather than
// silently leaving two rooms where there is now one, or silently destroying one of their identities.
test('a wall divides a space, and removing it asks how to rejoin', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  await page.getByRole('button', { name: 'Zone polygon tool' }).click();
  for (const [x, y] of [
    [0.2, 0.3],
    [0.8, 0.3],
    [0.8, 0.7],
    [0.2, 0.7],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await page.keyboard.press('Enter');
  await rename(page, 'Hall');
  expect(
    (await savedProject(page)).objects.filter(o => o.rings),
    'one space to begin with',
  ).toHaveLength(1);

  // A wall straight across it, overshooting both sides.
  await page.getByRole('button', { name: 'Wall tool' }).click();
  await clickAt(page, await canvasPoint(page, 0.5, 0.22));
  await clickAt(page, await canvasPoint(page, 0.5, 0.78));
  await page.keyboard.press('Enter');
  const split = await savedProject(page);
  expect(
    split.objects.filter(o => o.rings),
    'the wall divided the hall',
  ).toHaveLength(2);
  expect(split.barriers, 'and drew exactly one wall, not two').toHaveLength(1);

  // Removing that wall must ask, not decide.
  await page.getByRole('button', { name: 'Select tool' }).click();
  await clickAt(page, await canvasPoint(page, 0.5, 0.5));
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('button', { name: 'Delete object', exact: true }).click();
  await expect(page.getByText('This wall was dividing two spaces')).toBeVisible();

  // Choosing to keep both leaves two spaces and no wall.
  await page.getByRole('button', { name: 'Keep both spaces' }).click();
  const kept = await savedProject(page);
  expect(kept.barriers).toHaveLength(0);
  expect(
    kept.objects.filter(o => o.rings),
    'both spaces survive',
  ).toHaveLength(2);
});

test('a bad polygon click leaves an editable draft with undo point', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  await page.getByRole('button', { name: 'Zone polygon tool' }).click();
  for (const [x, y] of [
    [0.3, 0.35],
    [0.7, 0.35],
    [0.7, 0.65],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await clickAt(page, await canvasPoint(page, 0.5, 0.25)); // crosses the first edge
  await expect(page.getByText(/That edge crosses the outline/)).toBeVisible();
  await expect(page.locator('.tool-instruction')).toContainText('3 points');
  await page.getByRole('button', { name: 'Undo last point' }).click();
  await expect(page.locator('.tool-instruction')).toContainText('2 points');
  await page.keyboard.press('Backspace');
  await expect(page.locator('.tool-instruction')).toContainText('1 point');
  for (const [x, y] of [
    [0.7, 0.35],
    [0.7, 0.65],
    [0.3, 0.65],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await page.keyboard.press('Enter');
  const saved = await savedProject(page);
  expect(saved.objects).toHaveLength(1);
  expect(() => validateProject(saved)).not.toThrow();
});

test('an invalid endpoint drop restores the original wall and the next drag still works', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  await page.getByRole('button', { name: 'Wall tool' }).click();
  await clickAt(page, await canvasPoint(page, 0.3, 0.5));
  await clickAt(page, await canvasPoint(page, 0.7, 0.5));
  await page.keyboard.press('Enter');
  await clickAt(page, await canvasPoint(page, 0.5, 0.5));
  const start = page.getByRole('button', { name: 'Move wall endpoint 1' });
  const end = page.getByRole('button', { name: 'Move wall endpoint 2' });
  await expect(end).toBeVisible();
  const original = await savedProject(page);
  const target = await start.boundingBox();
  const source = await end.boundingBox();
  await page.mouse.move(source!.x + source!.width / 2, source!.y + source!.height / 2);
  await page.mouse.down();
  await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 5 });
  // Even an invalid location remains a responsive preview; persistence is untouched until release.
  const destination = barrierEnds(original, original.barriers[0])[0];
  await expect
    .poll(async () =>
      distance([Number(await end.getAttribute('data-wx')), Number(await end.getAttribute('data-wy'))], destination),
    )
    .toBeLessThan(0.001);
  expect((await savedProject(page)).junctions).toEqual(original.junctions);
  await page.mouse.up();
  const limited = await savedProject(page);
  expect(limited.barriers).toEqual(original.barriers);
  expect(limited.junctions).toEqual(original.junctions);
  expect(() => validateProject(limited)).not.toThrow();
  const limitedHandle = await end.boundingBox();
  await page.mouse.move(limitedHandle!.x + limitedHandle!.width / 2, limitedHandle!.y + limitedHandle!.height / 2);
  await page.mouse.down();
  const next = await canvasPoint(page, 0.6, 0.5);
  await page.mouse.move(next.x, next.y, { steps: 5 });
  await page.mouse.up();
  const continued = await savedProject(page);
  expect(distance(...barrierEnds(continued, continued.barriers[0]))).toBeGreaterThan(1);
  expect(() => validateProject(continued)).not.toThrow();
});

test('the fourth wall snaps to the shared T junction', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  for (const [a, b] of [
    [
      [0.3, 0.5],
      [0.7, 0.5],
    ],
    [
      [0.5, 0.5],
      [0.5, 0.7],
    ],
  ]) {
    await page.getByRole('button', { name: 'Wall tool' }).click();
    await clickAt(page, await canvasPoint(page, a[0], a[1]));
    await clickAt(page, await canvasPoint(page, b[0], b[1]));
    await page.keyboard.press('Enter');
  }
  const before = await savedProject(page);
  const common = before.junctions.find(
    j => before.barriers.filter(b => b.startId === j.id || b.endId === j.id).length === 3,
  )!;
  expect(common).toBeTruthy();
  await page.getByRole('button', { name: 'Wall tool' }).click();
  await clickAt(page, await canvasPoint(page, 0.5, 0.3));
  const near = await canvasPoint(page, 0.505, 0.497);
  await page.mouse.move(near.x, near.y);
  await expect(page.locator('.tool-instruction')).toContainText('Junction');
  await clickAt(page, near);
  await page.keyboard.press('Enter');
  const saved = await savedProject(page);
  expect(saved.barriers.filter(b => b.startId === common.id || b.endId === common.id)).toHaveLength(4);
  expect(saved.junctions).toHaveLength(5);
  expect(() => validateProject(saved)).not.toThrow();
});

test('a shared room follows virtual boundaries through splitting, dragging and reload', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  await page.getByRole('button', { name: 'All drawing tools' }).click();
  await page.getByRole('button', { name: 'Room polygon', exact: true }).click();
  for (const [x, y] of [
    [0.3, 0.3],
    [0.7, 0.3],
    [0.7, 0.7],
    [0.3, 0.7],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await page.keyboard.press('Enter');
  const initial = await savedProject(page);
  expect(initial.objects[0].geometry?.mode).toBe('boundaries');
  expect(initial.virtualBoundaries).toHaveLength(4);
  await expect(page.getByRole('combobox', { name: 'Space geometry' })).toHaveValue('boundaries');
  // These authoring callbacks belong to the editor; the shared read-only inspector does not load them.
  await page.getByRole('combobox', { name: 'Space geometry' }).selectOption('independent');
  expect((await savedProject(page)).objects[0].geometry?.mode).toBe('independent');
  await page.getByRole('combobox', { name: 'Space geometry' }).selectOption('boundaries');
  expect((await savedProject(page)).objects[0].geometry?.mode).toBe('boundaries');
  const handle = page.getByRole('button', { name: 'Move space boundary 2', exact: true });
  await expect(handle).toBeVisible();
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 35, box.y + box.height / 2, { steps: 8 });
  await page.mouse.up();
  const moved = await savedProject(page);
  expect(moved.objects[0].id).toBe(initial.objects[0].id);
  expect(moved.objects[0].rings).not.toEqual(initial.objects[0].rings);

  await page.getByRole('button', { name: 'All drawing tools' }).click();
  await page.getByRole('button', { name: 'Virtual boundary', exact: true }).click();
  await clickAt(page, await canvasPoint(page, 0.5, 0.25));
  await clickAt(page, await canvasPoint(page, 0.5, 0.75));
  await page.keyboard.press('Enter');
  const divided = await savedProject(page);
  expect(divided.objects).toHaveLength(2);
  expect(divided.objects.every(o => o.geometry?.mode === 'boundaries')).toBe(true);
  expect(() => validateProject(divided)).not.toThrow();
  await page.reload();
  await expect(page.getByTestId('map-canvas')).toBeVisible();
  const restored = await savedProject(page);
  expect(restored.objects).toEqual(divided.objects);
  expect(restored.virtualBoundaries).toEqual(divided.virtualBoundaries);
});

test('selecting objects from the list keeps the POV camera at the walker', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  await page.getByRole('button', { name: 'Zone polygon tool' }).click();
  for (const [x, y] of [
    [0.25, 0.25],
    [0.75, 0.25],
    [0.75, 0.75],
    [0.25, 0.75],
  ])
    await clickAt(page, await canvasPoint(page, x, y));
  await page.keyboard.press('Enter');
  for (const [name, x, y] of [
    ['East target', 0.65, 0.4],
    ['West target', 0.35, 0.6],
  ] as const) {
    await page.getByRole('button', { name: 'POI marker tool' }).click();
    await clickAt(page, await canvasPoint(page, x, y));
    await rename(page, name);
  }
  const project = await savedProject(page);
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
  const pose = () =>
    page.evaluate(() => {
      const { __kerrosWalk: walk, __kerrosMap: map } = window as unknown as {
        __kerrosWalk: { pose: { position: number[]; heading: number; pitch: number } };
        __kerrosMap: {
          getLayer(id: string): { implementation?: { camera: { position: { toArray(): number[] } } } } | undefined;
          isMoving(): boolean;
        };
      };
      return {
        ...walk.pose,
        eye: map.getLayer('kerros-3d')?.implementation?.camera.position.toArray(),
        moving: map.isMoving(),
      };
    });
  await expect.poll(async () => (await pose()).pitch).toBeGreaterThan(80);
  const before = await pose();
  await page
    .getByRole('button', { name: /^Objects/ })
    .first()
    .click();
  for (const name of ['East target', 'West target']) {
    await page.getByRole('textbox', { name: /Search/ }).fill(name);
    await page.locator('.sidebar .object-row').filter({ hasText: name }).first().click();
    const object = project.objects.find(o => o.name === name)!;
    const expected =
      ((Math.atan2(object.position[0] - before.position[0], object.position[1] - before.position[1]) * 180) / Math.PI +
        360) %
      360;
    await expect.poll(async () => Math.abs((await pose()).heading - expected)).toBeLessThan(0.01);
    const after = await pose();
    expect(after.position).toEqual(before.position);
    after.eye!.forEach((coordinate, index) => expect(coordinate).toBeCloseTo(before.eye![index], 4));
    expect(after.pitch).toBe(before.pitch);
    expect(after.moving).toBe(false);
  }
});

test('POV field of view widens the lens without moving the eye and remembers the preference', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  const camera = () =>
    page.evaluate(() => {
      const { __kerrosWalk: walk, __kerrosMap: map } = window as unknown as {
        __kerrosWalk?: { pose: { position: number[]; heading: number; pitch: number } };
        __kerrosMap: {
          getLayer(id: string): { implementation?: { camera: { position: { toArray(): number[] } } } } | undefined;
          getVerticalFieldOfView(): number;
          getCanvas(): HTMLCanvasElement;
        };
      };
      const vertical = map.getVerticalFieldOfView();
      const canvas = map.getCanvas();
      return {
        pose: walk?.pose,
        eye: map.getLayer('kerros-3d')?.implementation?.camera.position.toArray(),
        vertical,
        horizontal:
          (2 * Math.atan((Math.tan((vertical * Math.PI) / 360) * canvas.clientWidth) / canvas.clientHeight) * 180) /
          Math.PI,
      };
    });
  const plan = await camera();
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
  const slider = page.getByRole('slider', { name: 'POV field of view' });
  await expect(slider).toHaveValue('100');
  await expect.poll(async () => (await camera()).horizontal).toBeCloseTo(100, 4);
  const before = await camera();
  await slider.focus();
  await slider.press('End');
  await expect(slider).toHaveValue('120');
  await expect.poll(async () => (await camera()).horizontal).toBeCloseTo(120, 4);
  // Arrow keys edit the slider, without also turning or walking the avatar.
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('119');
  await expect.poll(async () => (await camera()).horizontal).toBeCloseTo(119, 4);
  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 1000, height: 1000 },
  ]) {
    await page.setViewportSize(viewport);
    await expect.poll(async () => (await camera()).horizontal).toBeCloseTo(119, 4);
    const after = await camera();
    expect(after.pose).toEqual(before.pose);
    after.eye!.forEach((coordinate, index) => expect(coordinate).toBeCloseTo(before.eye![index], 4));
  }
  await expect(page.getByRole('button', { name: 'Zoom out', exact: true })).toBeHidden();
  await page.getByRole('button', { name: '3D', exact: true }).click();
  await expect(slider).toBeHidden();
  await expect.poll(async () => (await camera()).vertical).toBeCloseTo(plan.vertical, 6);
  await page.reload();
  await ready(page);
  await page.getByRole('button', { name: 'Walk', exact: true }).click();
  await expect(slider).toHaveValue('119');
  await expect.poll(async () => (await camera()).horizontal).toBeCloseTo(119, 4);
});

test('draws a 12 cm wall return with precise positioning and keeps it through undo and redo', async ({ page }) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await flatCamera(page);
  const empty = await savedProject(page);
  await page.getByRole('button', { name: 'Map settings', exact: true }).click();
  await page.getByRole('switch', { name: 'Snap to geometry & grid' }).click();
  await page.getByRole('button', { name: 'Close map settings', exact: true }).click();
  await page.evaluate(
    center => {
      const map = (window as unknown as { __kerrosMap: { jumpTo(options: unknown): void } }).__kerrosMap;
      // Resolve the 12 cm return while keeping the whole three-metre run inside the canvas.
      map.jumpTo({ center, zoom: 22.5, pitch: 0, bearing: 0 });
    },
    toLngLat([0.5, 0.06], empty.origin),
  );
  await flatCamera(page);
  await page.getByRole('button', { name: 'Wall tool' }).click();
  for (const point of [
    [-1, 0],
    [1, 0],
    [1, 0.12],
    [2, 0.12],
  ] as [number, number][]) {
    const target = await page.evaluate(
      lngLat => {
        const map = (
          window as unknown as {
            __kerrosMap: {
              project(p: [number, number]): { x: number; y: number };
              getContainer(): HTMLElement;
            };
          }
        ).__kerrosMap;
        const s = map.project(lngLat),
          rect = map.getContainer().getBoundingClientRect();
        return { x: s.x + rect.left, y: s.y + rect.top };
      },
      toLngLat(point, empty.origin),
    );
    await clickAt(page, target);
  }
  await page.keyboard.press('Enter');
  const saved = await savedProject(page);
  expect(saved.barriers).toHaveLength(3);
  expect(saved.junctions).toHaveLength(4);
  expect(distance(...barrierEnds(saved, saved.barriers[1]))).toBeGreaterThan(0.1);
  expect(distance(...barrierEnds(saved, saved.barriers[1]))).toBeLessThan(0.14);
  expect(saved.barriers[0].endId).toBe(saved.barriers[1].startId);
  expect(saved.barriers[1].endId).toBe(saved.barriers[2].startId);
  expect(() => validateProject(saved)).not.toThrow();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  expect((await savedProject(page)).barriers).toHaveLength(2);
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  const redone = await savedProject(page);
  expect(redone.barriers).toEqual(saved.barriers);
  expect(redone.junctions).toEqual(saved.junctions);
});

test('junction drag preview and release agree on an imported oblique wall', async ({ page }, info) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  const p = await savedProject(page);
  const { addBarrier, rotate } = await import('../src/model/geometry');
  const at = (x: number, y: number) => rotate([x + 0.13, y + 0.27], 17);
  const wall = addBarrier(p, at(0, 0), at(4, 0), p.floors[0].id, 'wall')!;
  addBarrier(p, at(4, 0), at(8, 0), p.floors[0].id, 'wall');
  await importFile(page, 'oblique.json', 'application/json', Buffer.from(JSON.stringify(p)), 'Project');
  await page.evaluate(
    center => (window as any).__kerrosMap.jumpTo({ center, zoom: 22, pitch: 0, bearing: 0 }),
    toLngLat(at(4, 0), p.origin),
  );
  await flatCamera(page);
  const screen = async (point: [number, number]) =>
    page.evaluate(
      ll => {
        const map = (window as any).__kerrosMap,
          at = map.project(ll),
          rect = map.getContainer().getBoundingClientRect();
        return { x: rect.left + at.x, y: rect.top + at.y };
      },
      toLngLat(point, p.origin),
    );
  await clickAt(page, await screen(at(2, 0)));
  const handle = page.getByRole('button', { name: 'Move wall endpoint 2' });
  await expect(handle).toBeVisible();
  const from = await handle.boundingBox();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  const dest = await screen(at(5.1, 0.015));
  await page.mouse.move(dest.x, dest.y, { steps: 4 });
  await expect
    .poll(async () =>
      distance(
        [Number(await handle.getAttribute('data-wx')), Number(await handle.getAttribute('data-wy'))],
        at(5.1, 0),
      ),
    )
    .toBeLessThan(0.02);
  const preview = [Number(await handle.getAttribute('data-wx')), Number(await handle.getAttribute('data-wy'))] as [
    number,
    number,
  ];
  expect(distance(preview, at(5.1, 0))).toBeLessThan(0.02);
  await page.screenshot({ path: info.outputPath('aligned-junction-preview.png') });
  await page.mouse.up();
  const after = await savedProject(page);
  await info.attach('saved-project', { body: JSON.stringify(after), contentType: 'application/json' });
  expect(() => validateProject(after)).not.toThrow();
  const released = after.barriers.find(b => b.id === wall.id)!;
  expect(distance(barrierEnds(after, released)[1], preview)).toBeLessThan(1e-6);
  expect(
    after.barriers.some(b => b.id !== released.id && (b.startId === released.endId || b.endId === released.endId)),
  ).toBe(true);
  expect(() => validateProject(after)).not.toThrow();
  await page.screenshot({ path: info.outputPath('aligned-junction-released.png') });
});

test('wall move preview snaps its adjacent segment into line before release', async ({ page }, info) => {
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  const p = await savedProject(page);
  const { addBarrier, rotate } = await import('../src/model/geometry');
  const at = (x: number, y: number) => rotate([x + 0.13, y + 0.27], 17);
  const wall = addBarrier(p, at(0, 0), at(4, 0), p.floors[0].id, 'wall')!;
  addBarrier(p, at(4, 0), at(8, 1.23), p.floors[0].id, 'wall');
  await importFile(page, 'adjacent.json', 'application/json', Buffer.from(JSON.stringify(p)), 'Project');
  await page.evaluate(
    center => (window as any).__kerrosMap.jumpTo({ center, zoom: 22, pitch: 0, bearing: 0 }),
    toLngLat(at(4, 0), p.origin),
  );
  await flatCamera(page);
  const screen = async (point: [number, number]) =>
    page.evaluate(
      ll => {
        const map = (window as any).__kerrosMap,
          at = map.project(ll),
          rect = map.getContainer().getBoundingClientRect();
        return { x: rect.left + at.x, y: rect.top + at.y };
      },
      toLngLat(point, p.origin),
    );
  await clickAt(page, await screen(at(2, 0)));
  const handle = page.getByRole('button', { name: 'Move whole wall', exact: true });
  await expect(handle).toBeVisible();
  const from = await handle.boundingBox();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  const dest = await screen(at(2, 1.2));
  await page.mouse.move(dest.x, dest.y, { steps: 4 });
  await expect
    .poll(async () =>
      distance(
        [Number(await handle.getAttribute('data-wx')), Number(await handle.getAttribute('data-wy'))],
        at(2, 1.23),
      ),
    )
    .toBeLessThan(1e-6);
  const preview = [Number(await handle.getAttribute('data-wx')), Number(await handle.getAttribute('data-wy'))] as [
    number,
    number,
  ];
  expect(distance(preview, at(2, 1.23))).toBeLessThan(1e-6);
  await page.screenshot({ path: info.outputPath('aligned-wall-preview.png') });
  await page.mouse.up();
  const after = await savedProject(page);
  await info.attach('saved-project', { body: JSON.stringify(after), contentType: 'application/json' });
  expect(() => validateProject(after)).not.toThrow();
  const [a, b] = barrierEnds(after, after.barriers.find(b => b.id === wall.id)!);
  expect(distance([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], preview)).toBeLessThan(1e-6);
  expect(distance(b, at(4, 1.23))).toBeLessThan(1e-6);
  expect(() => validateProject(after)).not.toThrow();
});

test('door drag flips its opening side, preserves handing and saves the previewed position', async ({ page }) => {
  const { createObject } = await import('../src/model/factory');
  const { addBarrier } = await import('../src/model/geometry');
  const p = newProject('Door gestures');
  const wall = addBarrier(p, [-6, 0], [6, 0], 'floor-ground', 'wall')!;
  const door = createObject('door', [0, 0], 'floor-ground', 'Handed door');
  Object.assign(door, { barrierId: wall.id, offset: 6, width: 1 });
  p.objects.push(door);
  await page.goto('/app.html');
  await page.getByRole('button', { name: /New blank site/ }).click();
  await ready(page);
  await importFile(page, 'doors.json', 'application/json', Buffer.from(JSON.stringify(p)), 'Project');
  await flatCamera(page);
  await page
    .getByRole('button', { name: /^Objects/ })
    .first()
    .click();
  await page.getByRole('textbox', { name: /Search/ }).fill('Handed door');
  await page.locator('.sidebar .object-row').filter({ hasText: 'Handed door' }).click();
  await expect(page.getByRole('combobox', { name: 'Door hinge' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Door hinge' }).selectOption('right');
  const drag = async (x: number, y: number) => {
    const handle = page.getByRole('button', { name: 'Slide along the wall', exact: true });
    const box = (await handle.boundingBox())!;
    const target = await page.evaluate(
      ll => {
        const m = (window as any).__kerrosMap,
          p = m.project(ll),
          b = m.getContainer().getBoundingClientRect();
        return { x: p.x + b.left, y: p.y + b.top };
      },
      toLngLat([x, y], p.origin),
    );
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();
  };
  await drag(2, -1);
  await expect(page.getByRole('combobox', { name: 'Opening side' })).toHaveValue('-1');
  await expect.poll(async () => (await savedProject(page)).objects.find(o => o.kind === 'door')?.doorSwing).toBe(-1);
  let result = (await savedProject(page)).objects.find(o => o.kind === 'door')!;
  expect(result.doorHinge).toBe('right');
  expect(result.position[0]).toBeCloseTo(2, 1);
  expect(result.position[1]).toBeCloseTo(0, 5);
  await drag(-1, 1);
  await expect(page.getByRole('combobox', { name: 'Opening side' })).toHaveValue('1');
  await expect.poll(async () => (await savedProject(page)).objects.find(o => o.kind === 'door')?.doorSwing).toBe(1);
  result = (await savedProject(page)).objects.find(o => o.kind === 'door')!;
  expect(result.doorHinge).toBe('right');
  await page.reload();
  expect((await savedProject(page)).objects.find(o => o.kind === 'door')?.doorHinge).toBe('right');
  await ready(page);
  await flatCamera(page);
  await page.getByRole('button', { name: 'All drawing tools' }).click();
  await page.getByRole('button', { name: 'Virtual boundary', exact: true }).click();
  for (const x of [3, 4.5]) {
    const pixel = await page.evaluate(
      ll => {
        const map = (window as any).__kerrosMap,
          at = map.project(ll),
          box = map.getContainer().getBoundingClientRect();
        return { x: at.x + box.left, y: at.y + box.top };
      },
      toLngLat([x, 0], p.origin),
    );
    await clickAt(page, pixel);
  }
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await savedProject(page)).virtualBoundaries?.length).toBe(1);
  const cut = await savedProject(page);
  expect(cut.barriers).toHaveLength(2);
  expect(cut.objects.find(o => o.kind === 'door')?.doorHinge).toBe('right');
  validateProject(cut);
});
