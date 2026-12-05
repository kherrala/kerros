import { describe, expect, it } from 'vitest';
import {
  compileDsl,
  DSL_TEMPLATES,
  exportArchitecturalDxf,
  exportArchitecturalPdf,
  exportArchitecturalSvg,
} from '../schema';

describe('Architectural drawing export (SVG & DXF)', () => {
  it('exports a dimensioned architectural blueprint SVG with wall poché, door swings, scale bar, north arrow and title block', () => {
    const res = compileDsl(DSL_TEMPLATES.apartment.source);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const svg = exportArchitecturalSvg(res.project, { dimensionUnits: 'mm', date: '2026-12-05' });
    expect(svg).toContain('<svg ');
    expect(svg).toContain('<title>Helsinki Apartment — Architectural Floor Plan</title>');
    expect(svg).toContain('<desc>Helsinki Apartment');
    expect(svg).toContain('class="walls"');
    expect(svg).toContain('class="openings"');
    expect(svg).toContain('class="dimensions"');
    expect(svg).toContain('class="title-block"');
    expect(svg).toContain('GRAPHIC SCALE');
    expect(svg).toContain('Living Room');
    expect(svg).toContain('m²');
    expect(svg).toContain('9000'); // 9 m overall width in mm
  });

  it('supports side-by-side multi-storey blueprint sheets', () => {
    const res = compileDsl(DSL_TEMPLATES.office.source);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const svg = exportArchitecturalSvg(res.project, { allFloors: true, dimensionUnits: 'm' });
    expect(svg).toContain('Ground Floor · EL +0.00 m');
    expect(svg).toContain('Level 2 · EL +3.50 m');
    expect(svg).toContain('LIFT');
  });

  it('exports valid AutoCAD R12 ASCII DXF with semantic layers, walls, door arcs, and dimensions', () => {
    const res = compileDsl(DSL_TEMPLATES.apartment.source);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const dxf = exportArchitecturalDxf(res.project, { dimensionUnits: 'm' });
    expect(dxf).toContain('SECTION\n2\nHEADER');
    expect(dxf).toContain('$ACADVER\n1\nAC1009');
    expect(dxf).toContain('$INSUNITS\n70\n6');
    expect(dxf).toContain('A-WALL');
    expect(dxf).toContain('A-WALL-VIRTUAL');
    expect(dxf).toContain('A-DOOR');
    expect(dxf).toContain('A-GLAZ');
    expect(dxf).toContain('A-AREA');
    expect(dxf).toContain('A-ANNO-DIMS');
    expect(dxf).toContain('0\nARC\n8\nA-DOOR');
    expect(dxf).toContain('Living Room');
    expect(dxf.trimEnd().endsWith('0\nEOF')).toBe(true);
  });

  it('compiles project bearing and basemap plan options from DSL', () => {
    const res = compileDsl(`
      project "Oriented Villa" {
        origin (24.946, 60.185)
        bearing 28
        basemap plan
      }
      floor g "Ground" elevation 0 height 3m {
        room a "Main" at (0, 0) size 6m x 4m
      }
    `);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.project.origin).toEqual([24.946, 60.185, 28]);
    expect(res.basemap).toBe('plan');
    const svg = exportArchitecturalSvg(res.project);
    expect(svg).toContain('Bearing 28°');
    expect(svg).toContain('rotate(-28.0)');
  });

  it('exports a multi-page vector architectural PDF (ISO A3 landscape) readable by pdfjs-dist', async () => {
    const res = compileDsl(DSL_TEMPLATES.office.source);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const pdfBytes = exportArchitecturalPdf(res.project, {
      paperSize: 'A3',
      dimensionUnits: 'mm',
      date: '2026-12-05',
    });
    expect(pdfBytes).toBeInstanceOf(Uint8Array);
    const text = new TextDecoder('latin1').decode(pdfBytes);
    expect(text.startsWith('%PDF-1.4\n')).toBe(true);
    expect(text).toContain('/MediaBox [0 0 1190.55 841.89]');
    expect(text).toContain('/Count 2');
    expect(text).toContain('(A-101)');
    expect(text).toContain('(A-102)');
    expect(text).toContain('(SCALE 1:');
    expect(text).toContain('(Tech Hub Office)');
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);

    // Parse with pdfjs-dist to verify xref offsets, page tree, and extracted text
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const loadingTask = pdfjs.getDocument({ data: pdfBytes, useSystemFonts: true });
    const doc = await loadingTask.promise;
    expect(doc.numPages).toBe(2);
    const page1 = await doc.getPage(1);
    const vp = page1.getViewport({ scale: 1 });
    expect(vp.width).toBeCloseTo(1190.55, 1);
    expect(vp.height).toBeCloseTo(841.89, 1);
    const content1 = await page1.getTextContent();
    const joined1 = content1.items.map(i => ('str' in i ? i.str : '')).join(' ');
    expect(joined1).toContain('Tech Hub Office');
    expect(joined1).toContain('Reception');
    expect(joined1).toContain('A-101');
    await loadingTask.destroy();
  });

  it('unions mitered curved wall segments into seamless rounded poché in SVG and PDF exports', () => {
    const res = compileDsl(`
      project "Round Tower Test" { origin (0, 0, 0) }
      floor f1 "Level 1" elevation 0m height 4m {
        wall chord (-5, 0) (5, 0) thickness 1m material stone
        wall arc_wall (-5, 0) arc (5, 0) radius 5.5m cw major segments 24 thickness 1m material stone
        room tower "Tower" enclose (0, 2) material stone
      }
    `);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const svg = exportArchitecturalSvg(res.project);
    // 25 wall segments union into a single seamless poché path with round joins (not 25 separate rectangles)
    const wallGroup = svg.match(/<g class="walls">([\s\S]*?)<\/g>/)?.[1] ?? '';
    const pathMatches = wallGroup.match(/<path /g) ?? [];
    expect(pathMatches.length).toBe(1);
    expect(wallGroup).toContain('stroke-linejoin="round"');

    const pdf = new TextDecoder('latin1').decode(exportArchitecturalPdf(res.project));
    expect(pdf).toContain('1 J');
    expect(pdf).toContain('1 j');
    expect(pdf).toContain('B*');
  });
});
