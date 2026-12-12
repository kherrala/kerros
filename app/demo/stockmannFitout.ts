import { barrierEnds, rectangle, segmentProjection } from '../../src/model/geometry';
import { createObject } from '../../src/model/factory';
import type { Point, ProjectDocument, Ring } from '../../src/model/types';
import { box, FloorProgramme, wing, type Programme, type Use } from './stockmannPlanning';

interface Department extends Programme {
  span: number;
  depth: number;
}
interface FloorPlan {
  west: Department[];
  east: Department[];
  centre: string[];
  aisleWidth: number;
}
const retail = (name: string, span: number, depth: number, use: Use = 'retail', enclosed = false): Department => ({
  name,
  span,
  depth,
  use,
  enclosed,
});
const office = (name: string, span: number, depth: number, use: Use = 'office', enclosed = false): Department => ({
  name,
  span,
  depth,
  use,
  enclosed,
});

// Authentic Stockmann Helsinki floor-by-floor programme (Sigurd Frosterus 1930 architectural grid
// around the central Valopiha light well, aligned to the real Helsinki flagship store directory).
const PLANS: Record<string, FloorPlan> = {
  'floor-basement': {
    west: [
      retail('Fresh produce & greengrocer', 24, 13),
      retail('Herkku bakery & pastry', 18, 12),
      retail('Deli, fish & sushi counter', 22, 13),
      retail('Herkku Bistro', 16, 12, 'lounge'),
      retail('Alko & fine wines', 20, 13),
    ],
    east: [
      retail('Cold store & receiving', 20, 12, 'service', true),
      retail('Food preparation kitchen', 18, 12, 'service', true),
      retail('Dairy, cheese & charcuterie', 30, 13),
      retail('Pantry & international groceries', 32, 13),
    ],
    centre: ['Herkku market hall', 'Checkout concourse', 'Seasonal gourmet', 'Beverages & pantry'],
    aisleWidth: 4.5,
  },
  'floor-b1': {
    west: [
      retail('Power home electronics', 32, 13),
      retail('Phones, laptops & computing', 26, 13),
      retail('Audio & smart home', 22, 13),
      retail('Click & collect desk', 20, 12, 'service', true),
    ],
    east: [
      retail('Mister Minit & watch service', 18, 12, 'service', true),
      retail('Small kitchen appliances', 28, 13),
      retail('Customer service & Tax Free', 28, 13, 'lounge'),
      retail('Returns & parcel lockers', 26, 12, 'service', true),
    ],
    centre: ['Electronics demonstration hall', 'MyStockmann lounge', 'Smart living showcase', 'CityForum passage'],
    aisleWidth: 4.2,
  },
  'floor-ground': {
    west: [
      retail('Fragrances & perfumery', 28, 13),
      retail('Skincare & luxury cosmetics', 28, 13),
      retail('Makeup & beauty studio', 22, 13),
      retail('Watches & fine jewellery', 22, 13),
    ],
    east: [
      retail('Argos personal shopping salon', 18, 12, 'lounge', true),
      retail('Argos luxury boutiques', 28, 13),
      retail('Designer handbags & leather', 30, 13),
      retail('Espresso House & florist', 24, 13, 'lounge'),
    ],
    centre: ['Valopiha beauty hall', 'Seasonal luxury court', "Robert's Coffee & treats", 'Argos accessories pavilion'],
    aisleWidth: 5.0,
  },
  'floor-01': {
    west: [
      retail("Men's tailoring & suits", 32, 13),
      retail('Shirts & knitwear', 24, 13),
      retail('Casual menswear', 26, 13),
      retail('Made-to-measure salon', 18, 12, 'service', true),
    ],
    east: [
      retail('Argos alterations & fitting', 18, 12, 'service', true),
      retail("Argos men's outerwear & coats", 28, 13),
      retail("Men's denim & contemporary", 30, 13),
      retail("Men's underwear & loungewear", 24, 13),
    ],
    centre: ['Nordic menswear gallery', 'Formalwear showcase', "Men's accessories", 'Argos tailoring lounge'],
    aisleWidth: 4.4,
  },
  'floor-02': {
    west: [
      retail("Women's designer collections", 32, 13),
      retail('Nordic & Finnish fashion', 26, 13),
      retail('Contemporary womenswear', 24, 13),
      retail('Styling & fitting salon', 18, 12, 'service', true),
    ],
    east: [
      retail('Argos private styling suite', 18, 12, 'service', true),
      retail('Argos Relove boutique & café', 26, 13, 'lounge'),
      retail('Occasionwear & dresses', 28, 13),
      retail('Knitwear & cashmere', 28, 13),
    ],
    centre: ['Atrium fashion promenade', 'Capsule collections', 'Women denim gallery', 'Argos fashion café'],
    aisleWidth: 4.4,
  },
  'floor-03': {
    west: [
      retail("Women's footwear gallery", 32, 13),
      retail("Men's footwear & boots", 26, 13),
      retail('Outdoor wear & Halti', 24, 13),
      retail('Shoe fitting & care suite', 18, 12, 'service', true),
    ],
    east: [
      retail('Argos luggage & stock suite', 18, 12, 'service', true),
      retail('Argos travel & leather goods', 28, 13),
      retail('Coats & winter outerwear', 28, 13),
      retail('Lingerie & hosiery', 26, 13),
    ],
    centre: ['Footwear fitting lounge', 'Seasonal coats court', 'Travel & bags gallery', 'Argos footwear atrium'],
    aisleWidth: 4.5,
  },
  'floor-04': {
    west: [
      retail('Marimekko & home textiles', 30, 13),
      retail('Iittala, Arabia & tableware', 28, 13),
      retail('Kitchen & culinary', 24, 13),
      retail('Interior design studio', 18, 12, 'meeting', true),
    ],
    east: [
      retail('Argos Vepsäläinen showroom', 32, 13),
      retail('Bedroom & bath textiles', 26, 13),
      retail('Nordic lighting & decor', 24, 13),
      retail('Mumin Kaffe & gift wrap', 18, 12, 'lounge'),
    ],
    centre: ['Finnish design showcase', 'Seasonal living court', 'Tableware pavilion', 'Argos home lounge'],
    aisleWidth: 4.6,
  },
  'floor-05': {
    west: [
      retail('XS Lelut toy world', 32, 13),
      retail('Baby & A-T Lastenturva', 26, 13),
      retail("Children's fashion & shoes", 24, 13),
      retail('Family nursing & lounge', 18, 12, 'lounge', true),
    ],
    east: [
      retail('Argos sports fitting & service', 18, 12, 'service', true),
      retail('Argos sports & outdoor gear', 30, 13),
      retail('Activewear & running', 28, 13),
      retail('Junior denim & school', 24, 13),
    ],
    centre: ['Play & discovery court', 'Outdoor adventure gallery', 'Kids footwear plaza', 'Argos family lounge'],
    aisleWidth: 4.6,
  },
  'floor-06': {
    west: [
      retail('Pihlajalinna medical clinic', 28, 12, 'service', true),
      retail('Instrumentarium opticians', 24, 12, 'retail', true),
      retail('Hair & beauty salon', 26, 13, 'lounge'),
      retail('Nail & spa studio', 22, 12, 'service', true),
    ],
    east: [
      retail('White Dress bridal salon', 24, 12, 'retail', true),
      retail('Stockmann First Lounge', 34, 13, 'lounge'),
      retail('Customer concierge', 20, 13, 'lounge'),
      retail('Wellness & physiotherapy', 22, 12, 'service', true),
    ],
    centre: ['Wellness reception court', 'Beauty services gallery', 'Quiet reading lounge', 'Atrium skylight terrace'],
    aisleWidth: 4.6,
  },
  'floor-07': {
    west: [
      office('Fazer 8th Floor dining hall', 38, 13, 'lounge'),
      office('Fazer bakery & pastry bar', 28, 13, 'lounge'),
      office('Bistro & wine bar', 34, 13, 'lounge'),
    ],
    east: [
      office('Fazer main kitchen', 24, 12, 'service', true),
      office('Panoramic café & views', 32, 13, 'lounge'),
      office('Tourist & main service point', 22, 13, 'office'),
      office('Private dining salon', 22, 12, 'meeting', true),
    ],
    centre: ['Valopiha dining gallery', 'Fazer coffee lounge', 'Stockmann Roof foyer', 'Helsinki view terrace'],
    aisleWidth: 4.4,
  },
  'floor-08': {
    west: [
      office('Creative & visual studio', 34, 13),
      office('Design atelier', 22, 12, 'meeting', true),
      office('Brand & buying gallery', 44, 13),
    ],
    east: [
      office('Campaign conference suite', 22, 12, 'meeting', true),
      office('Editorial & press showroom', 32, 13),
      office('People & culture studio', 28, 13),
      office('Staff library & kitchen', 18, 12, 'lounge', true),
    ],
    centre: ['Valopiha studio promenade', 'Merchandising archive', 'Nordic design commons', 'Atrium staff lounge'],
    aisleWidth: 4.2,
  },
  'floor-09': {
    west: [
      office('F8 Executive Lounge', 34, 13, 'lounge'),
      office('Frosterus Boardroom', 24, 12, 'meeting', true),
      office('Leadership suite', 22, 12, 'office', true),
      office('Guest reception lounge', 20, 13, 'lounge'),
    ],
    east: [
      office('Heritage conference hall', 24, 12, 'meeting', true),
      office('Executive management gallery', 32, 13),
      office('Executive support desk', 20, 13),
      office('Conservatory dining salon', 24, 12, 'lounge', true),
    ],
    centre: ['Executive atrium gallery', 'Strategy studio', 'Conservatory foyer', 'Rooftop event pavilion'],
    aisleWidth: 4.2,
  },
};

function lobbyDoor(p: ProjectDocument, floorId: string, at: Point, name: string) {
  const wall = p.barriers.find(
    b => b.floorId === floorId && segmentProjection(at, ...barrierEnds(p, b)).distance < 0.01,
  );
  if (!wall) throw new Error(`No core wall at ${at}`);
  const hit = segmentProjection(at, ...barrierEnds(p, wall));
  if (
    p.objects.some(o => o.barrierId === wall.id && Math.abs((o.offset ?? 0) - hit.t * hit.length) < (o.width + 1.8) / 2)
  )
    return;
  const o = createObject('door', hit.point, floorId, name);
  Object.assign(o, { barrierId: wall.id, offset: hit.t * hit.length, width: 1.8, doorType: 'double' });
  p.objects.push(o);
}

export function stockmannFitout(p: ProjectDocument, floorId: string, outline: Ring, holes: Ring[], shafts: Ring[]) {
  const plan = PLANS[floorId];
  if (!plan) throw new Error(`No floor programme for ${floorId}`);
  const isOffice = ['floor-07', 'floor-08', 'floor-09'].includes(floorId);
  const f = new FloorProgramme(p, floorId, [outline, ...holes], isOffice ? 'carpet' : 'terrazzo');

  // 1. Structural vertical cores & washrooms (identical column-grid alignment across all storeys).
  f.claim({ name: 'East washrooms', use: 'service', enclosed: true }, box(26, -2, 31, 5));
  f.claim({ name: 'West washrooms', use: 'service', enclosed: true }, box(-37, -6, -32, -1));
  f.claim({ name: 'East lift & stair lobby', use: 'circulation' }, box(20, -4, 31, 17));
  f.claim({ name: 'West lift & stair lobby', use: 'circulation' }, box(-37, -14, -27, -1));
  lobbyDoor(p, floorId, [20, 3], 'East lobby gallery doors');
  lobbyDoor(p, floorId, [-27, -9], 'West lobby gallery doors');
  f.claim({ name: 'East lift approach', use: 'circulation' }, box(17, -7, 34, 20), 0, 1);
  f.claim({ name: 'West lift approach', use: 'circulation' }, box(-40, -17, -24, 2), 0, 1);
  for (const ring of shafts) f.claim({ name: 'Vertical circulation landing', use: 'circulation' }, ring, 0, 1);
  f.claim({ name: 'South escalator hall', use: 'circulation' }, box(1.5, -27, 20, -8), 0, 1);
  f.claim({ name: 'North escalator hall', use: 'circulation' }, box(1.5, 16, 20, 35), 0, 1);
  if (!holes.length)
    f.claim({ name: plan.centre[0], use: floorId === 'floor-ground' ? 'retail' : 'lounge' }, box(-9, -9, 17, 17));

  // 2. Monumental orthogonal Valopiha Atrium Promenade ringing all four sides of the light well.
  f.claim({ name: 'Atrium promenade', use: 'circulation' }, box(-13.5, -13.5, 20, 21), 0, 1);

  // 3. Crisp straight facade-parallel gallery aisles along Mannerheimintie (East) & Keskuskatu (West).
  const west = wing([-51.6, 2.5], [34.6, 64.6]),
    east = wing([57.2, 40.2], [21.3, -56.7]);
  for (const [basis, departments, title] of [
    [west, plan.west, 'West'],
    [east, plan.east, 'East'],
  ] as const) {
    const depth = Math.max(14, ...departments.map(d => d.depth));
    f.claim(
      { name: `${title} gallery aisle`, use: 'circulation' },
      basis.band(-2, basis.length + 2, depth, depth + plan.aisleWidth),
      basis.angle,
      1,
    );
  }

  // 4. Clean orthogonal axial cross-passages linking Valopiha straight to cores and wings (no crooked diagonals).
  f.path(
    'West axial passage',
    [
      [-39, -8],
      [-14, -8],
    ],
    plan.aisleWidth,
  );
  f.path(
    'East axial passage',
    [
      [20, 8],
      [42, 8],
    ],
    plan.aisleWidth,
  );
  f.path(
    'North axial passage',
    [
      [8.5, 20],
      [8.5, 42],
    ],
    plan.aisleWidth,
  );
  f.path(
    'South axial passage',
    [
      [8.5, -13],
      [8.5, -36],
    ],
    plan.aisleWidth,
  );

  if (floorId === 'floor-ground') {
    f.path(
      'Aleksanterinkatu entrance concourse',
      [
        [3, -50],
        [3, -30],
        [6, -23],
      ],
      6,
    );
    f.path(
      'Corner entrance concourse',
      [
        [12, -52],
        [12, -31],
        [11, -23],
      ],
      4.5,
    );
    f.path(
      'Mannerheimintie entrance concourse',
      [
        [36, -16],
        [28, -13],
        [17, -11],
      ],
      5.0,
    );
    f.path(
      'Keskuskatu entrance concourse',
      [
        [-35, -22],
        [-27, -19],
        [-24, -9],
      ],
      4.5,
    );
  }
  if (floorId === 'floor-b1')
    f.path(
      'Loading dock passage',
      [
        [-6, 31],
        [-6, 25],
        [3, 25],
      ],
      5,
    );

  // 5. Clean rectangular perimeter department & salon bays (zero sawtooth chamfers, zero cramped cubicle strips).
  for (const [basis, departments] of [
    [west, plan.west],
    [east, plan.east],
  ] as const) {
    let along = 0;
    const total = departments.reduce((sum, d) => sum + d.span, 0);
    const far = Math.max(14, ...departments.map(d => d.depth));
    for (const spec of departments) {
      const end = along + (basis.length * spec.span) / total;
      if (spec.enclosed) {
        // Place enclosed salons/clinics/kitchens/boardrooms as clean proportional architectural rooms
        // set inward beside the gallery aisle so street-facing facade windows keep continuous daylight.
        const roomDepth = Math.min(far - 1.2, spec.use === 'meeting' ? 8.5 : 9.0);
        f.claim(spec, basis.band(along, end, far - roomDepth, far), basis.angle, 16);
        f.claim(
          { name: `${spec.name} gallery`, use: 'lounge' },
          basis.band(along, end, 0, far - roomDepth),
          basis.angle,
          16,
        );
      } else {
        f.claim(spec, basis.band(along, end, 0, far), basis.angle, 20);
      }
      along = end;
    }
  }

  // 6. Clean orthogonal inner gallery quadrants around the Valopiha atrium.
  const centralUse: Use = isOffice ? 'office' : 'retail';
  const cells = [box(-55, -55, -13.5, 4), box(-55, 4, 8.5, 70), box(8.5, -60, 60, 8), box(8.5, 8, 60, 70)];
  cells.forEach((cell, i) =>
    f.claim(
      { name: plan.centre[i], use: i === 3 && isOffice ? 'lounge' : centralUse },
      cell,
      i % 2 ? west.angle : east.angle,
      20,
    ),
  );
  f.remainder({
    name: isOffice ? 'Atrium gallery commons' : 'Open display gallery',
    use: isOffice ? 'lounge' : 'retail',
  });
  f.finish();
}

export function stockmannMezzanine(p: ProjectDocument, floorId: string, outline: Ring, hole: Ring) {
  const pharmacy = floorId === 'floor-b1a';
  const f = new FloorProgramme(p, floorId, [outline, hole]);
  f.claim({ name: 'Lift lobby', use: 'circulation' }, box(19, -3, 24, 8), 0, 1);
  f.claim({ name: 'South spiral stair landing', use: 'circulation' }, rectangle([16.5, -11], 5.8, 5.8), 0, 1);
  f.claim({ name: 'North spiral stair landing', use: 'circulation' }, rectangle([16.5, 19], 5.8, 5.8), 0, 1);
  f.claim({ name: 'Atrium gallery walk', use: 'circulation' }, box(-12, -12, 20, 20), 0, 1);
  f.claim(
    { name: pharmacy ? 'Pharmacy counter' : 'Café Entresol', use: pharmacy ? 'retail' : 'lounge' },
    box(-16, -16, 8, -12),
  );
  f.claim(
    { name: pharmacy ? 'Prescription collection' : 'Café kitchen', use: 'service', enclosed: true },
    box(8, -16, 24, -12),
  );
  f.claim({ name: pharmacy ? 'Wellness devices' : 'Accessories gallery', use: 'retail' }, box(-16, -12, -12, 10));
  f.claim(
    { name: pharmacy ? 'Consultation room' : 'Gift wrapping', use: 'service', enclosed: true },
    box(-16, 10, -12, 20),
  );
  f.claim({ name: pharmacy ? 'Health & wellbeing' : 'Design accessories', use: 'retail' }, box(-16, 20, 8, 24));
  f.claim(
    { name: pharmacy ? 'Staff dispensary' : 'Café lounge', use: pharmacy ? 'service' : 'lounge', enclosed: pharmacy },
    box(8, 20, 24, 24),
  );
  f.remainder({ name: pharmacy ? 'Wellness display' : 'Gallery seating', use: 'lounge' });
  f.finish();
}
