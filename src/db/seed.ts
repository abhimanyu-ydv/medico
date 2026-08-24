import { Batch, Product, ProductCategory, ProductForm, ScheduleType } from '../domain/types';
import { MedicineRow } from '../domain/medicines';
import { Unsaved } from './collection';

/**
 * Starter catalogue — common Indian retail-pharmacy lines plus the general
 * counter items every medical store actually sells (pads, face wash, mouth
 * freshener, condoms, ORS, masks…). Edit or import your own in Settings.
 *
 * Tuple: name, composition, manufacturer, form, strength, packSize,
 *        unitsPerPack, gst, schedule, category, mrp, aliases
 */
/** Same tuple as the medicine reference, so the two stay interchangeable. */
type Row = MedicineRow;

const ROWS: Row[] = [
  // ── Analgesics / antipyretics ───────────────────────────────────
  ['Dolo 650', 'Paracetamol 650 mg', 'Micro Labs', 'tablet', '650 mg', '15 tablets', 15, 12, 'OTC', 'medicine', 34, ['pcm', 'paracetamol', 'dolo']],
  ['Calpol 500', 'Paracetamol 500 mg', 'GSK', 'tablet', '500 mg', '15 tablets', 15, 12, 'OTC', 'medicine', 28, ['pcm']],
  ['Crocin Advance', 'Paracetamol 500 mg', 'GSK', 'tablet', '500 mg', '15 tablets', 15, 12, 'OTC', 'medicine', 30],
  ['Combiflam', 'Ibuprofen 400 mg + Paracetamol 325 mg', 'Sanofi', 'tablet', '400/325 mg', '20 tablets', 20, 12, 'OTC', 'medicine', 45],
  ['Brufen 400', 'Ibuprofen 400 mg', 'Abbott', 'tablet', '400 mg', '15 tablets', 15, 12, 'H', 'medicine', 42],
  ['Meftal Spas', 'Mefenamic Acid 250 mg + Dicyclomine 10 mg', 'Blue Cross', 'tablet', '250/10 mg', '10 tablets', 10, 12, 'H', 'medicine', 62],
  ['Zerodol SP', 'Aceclofenac 100 mg + Paracetamol 325 mg + Serratiopeptidase 15 mg', 'Ipca', 'tablet', '100/325/15 mg', '10 tablets', 10, 12, 'H', 'medicine', 118],
  ['Voveran SR 100', 'Diclofenac Sodium 100 mg', 'Novartis', 'tablet', '100 mg', '10 tablets', 10, 12, 'H', 'medicine', 92],

  // ── Antibiotics ─────────────────────────────────────────────────
  ['Augmentin 625 Duo', 'Amoxycillin 500 mg + Clavulanic Acid 125 mg', 'GSK', 'tablet', '625 mg', '10 tablets', 10, 12, 'H1', 'medicine', 205, ['amox', 'clav']],
  ['Azithral 500', 'Azithromycin 500 mg', 'Alembic', 'tablet', '500 mg', '5 tablets', 5, 12, 'H1', 'medicine', 118, ['azithro', 'azee']],
  ['Azee 250', 'Azithromycin 250 mg', 'Cipla', 'tablet', '250 mg', '6 tablets', 6, 12, 'H1', 'medicine', 96],
  ['Taxim-O 200', 'Cefixime 200 mg', 'Alkem', 'tablet', '200 mg', '10 tablets', 10, 12, 'H1', 'medicine', 175],
  ['Ciplox 500', 'Ciprofloxacin 500 mg', 'Cipla', 'tablet', '500 mg', '10 tablets', 10, 12, 'H1', 'medicine', 78],
  ['Metrogyl 400', 'Metronidazole 400 mg', 'JB Chemicals', 'tablet', '400 mg', '15 tablets', 15, 12, 'H', 'medicine', 38],
  ['Novamox 250', 'Amoxycillin 250 mg', 'Cipla', 'capsule', '250 mg', '10 capsules', 10, 12, 'H1', 'medicine', 66],
  ['Monocef 1 gm', 'Ceftriaxone 1 g', 'Aristo', 'injection', '1 g', '1 vial', 1, 12, 'H1', 'medicine', 82],

  // ── Gastro ──────────────────────────────────────────────────────
  ['Pan 40', 'Pantoprazole 40 mg', 'Alkem', 'tablet', '40 mg', '15 tablets', 15, 12, 'H', 'medicine', 148, ['pantop']],
  ['Omez 20', 'Omeprazole 20 mg', 'Dr Reddys', 'capsule', '20 mg', '20 capsules', 20, 12, 'H', 'medicine', 92],
  ['Rantac 150', 'Ranitidine 150 mg', 'JB Chemicals', 'tablet', '150 mg', '30 tablets', 30, 12, 'OTC', 'medicine', 48],
  ['Digene Gel Mint', 'Magaldrate + Simethicone', 'Abbott', 'syrup', '', '200 ml', 1, 12, 'OTC', 'medicine', 145],
  ['Eldoper', 'Loperamide 2 mg', 'Micro Labs', 'capsule', '2 mg', '10 capsules', 10, 12, 'OTC', 'medicine', 22],
  ['ORS Orange (WHO)', 'Oral Rehydration Salts', 'FDC', 'sachet', '21.8 g', '1 sachet', 1, 5, 'OTC', 'medicine', 22, ['electral', 'ors']],
  ['Electral Powder', 'Oral Rehydration Salts', 'FDC', 'powder', '21.8 g', '21.8 g sachet', 1, 5, 'OTC', 'medicine', 24],
  ['Cremaffin Plus', 'Liquid Paraffin + Milk of Magnesia + Sodium Picosulfate', 'Abbott', 'syrup', '', '225 ml', 1, 12, 'OTC', 'medicine', 198],

  // ── Allergy / cold ──────────────────────────────────────────────
  ['Allegra 120', 'Fexofenadine 120 mg', 'Sanofi', 'tablet', '120 mg', '10 tablets', 10, 12, 'OTC', 'medicine', 195],
  ['Cetzine', 'Cetirizine 10 mg', 'GSK', 'tablet', '10 mg', '10 tablets', 10, 12, 'OTC', 'medicine', 28, ['cetirizine']],
  ['Montair LC', 'Montelukast 10 mg + Levocetirizine 5 mg', 'Cipla', 'tablet', '10/5 mg', '10 tablets', 10, 12, 'H', 'medicine', 215],
  ['Sinarest', 'Paracetamol + Phenylephrine + CPM', 'Centaur', 'tablet', '', '10 tablets', 10, 12, 'OTC', 'medicine', 88],
  ['Ascoril LS Syrup', 'Ambroxol + Levosalbutamol + Guaiphenesin', 'Glenmark', 'syrup', '', '100 ml', 1, 12, 'H', 'medicine', 132],
  ['Otrivin Nasal Spray', 'Xylometazoline 0.1%', 'GSK', 'spray', '0.1 %', '10 ml', 1, 12, 'OTC', 'medicine', 105],
  ['Asthalin Inhaler', 'Salbutamol 100 mcg', 'Cipla', 'inhaler', '100 mcg', '200 MDI', 1, 5, 'H', 'medicine', 155],

  // ── Chronic care ────────────────────────────────────────────────
  ['Glycomet GP 1', 'Metformin 500 mg + Glimepiride 1 mg', 'USV', 'tablet', '500/1 mg', '15 tablets', 15, 12, 'H', 'medicine', 128],
  ['Metformin 500 SR', 'Metformin Hydrochloride 500 mg', 'Sun Pharma', 'tablet', '500 mg', '20 tablets', 20, 12, 'H', 'medicine', 42],
  ['Januvia 50', 'Sitagliptin 50 mg', 'MSD', 'tablet', '50 mg', '15 tablets', 15, 12, 'H', 'medicine', 445],
  ['Telma 40', 'Telmisartan 40 mg', 'Glenmark', 'tablet', '40 mg', '15 tablets', 15, 12, 'H', 'medicine', 168],
  ['Amlong 5', 'Amlodipine 5 mg', 'Micro Labs', 'tablet', '5 mg', '15 tablets', 15, 12, 'H', 'medicine', 62],
  ['Ecosprin 75', 'Aspirin 75 mg', 'USV', 'tablet', '75 mg', '14 tablets', 14, 12, 'H', 'medicine', 12],
  ['Rosuvas 10', 'Rosuvastatin 10 mg', 'Sun Pharma', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 168],
  ['Thyronorm 50 mcg', 'Thyroxine Sodium 50 mcg', 'Abbott', 'tablet', '50 mcg', '120 tablets', 120, 5, 'H', 'medicine', 168, ['thyroid']],
  ['Eltroxin 100 mcg', 'Levothyroxine 100 mcg', 'GSK', 'tablet', '100 mcg', '120 tablets', 120, 5, 'H', 'medicine', 195],

  // ── Topicals ────────────────────────────────────────────────────
  ['Volini Gel', 'Diclofenac + Methyl Salicylate + Menthol', 'Sun Pharma', 'gel', '', '30 g', 1, 12, 'OTC', 'medicine', 152, ['pain gel']],
  ['Moov Cream', 'Diclofenac + Mint oil', 'Reckitt', 'cream', '', '30 g', 1, 12, 'OTC', 'medicine', 135],
  ['Betnovate-N', 'Betamethasone + Neomycin', 'GSK', 'tube', '', '20 g', 1, 12, 'H', 'medicine', 62],
  ['Soframycin Skin Cream', 'Framycetin 1%', 'Sanofi', 'tube', '1 %', '30 g', 1, 12, 'OTC', 'medicine', 76],
  ['Clobetasol Ointment', 'Clobetasol Propionate 0.05%', 'Cipla', 'ointment', '0.05 %', '15 g', 1, 12, 'H', 'medicine', 96],
  ['Candid Powder', 'Clotrimazole 1%', 'Glenmark', 'powder', '1 %', '100 g', 1, 12, 'OTC', 'medicine', 148],
  ['Burnol Cream', 'Aminacrine + Cetrimide', 'Dr Morepen', 'tube', '', '20 g', 1, 12, 'OTC', 'medicine', 82],

  // ── Eye / ear ───────────────────────────────────────────────────
  ['Refresh Tears', 'Carboxymethylcellulose 0.5%', 'Allergan', 'drops', '0.5 %', '10 ml', 1, 12, 'OTC', 'medicine', 165],
  ['Moxicip Eye Drops', 'Moxifloxacin 0.5%', 'Cipla', 'drops', '0.5 %', '5 ml', 1, 12, 'H', 'medicine', 88],
  ['Waxolve Ear Drops', 'Paradichlorobenzene + Chlorbutol', 'Wockhardt', 'drops', '', '10 ml', 1, 12, 'OTC', 'medicine', 68],

  // ── Vitamins & supplements ──────────────────────────────────────
  ['Becosules', 'Vitamin B-Complex + Vitamin C', 'Pfizer', 'capsule', '', '20 capsules', 20, 18, 'OTC', 'supplement', 48],
  ['Shelcal 500', 'Calcium Carbonate 500 mg + Vitamin D3', 'Torrent', 'tablet', '500 mg', '15 tablets', 15, 12, 'OTC', 'supplement', 118],
  ['Uprise D3 60K', 'Cholecalciferol 60000 IU', 'Alkem', 'capsule', '60000 IU', '4 capsules', 4, 12, 'OTC', 'supplement', 128],
  ['Zincovit', 'Multivitamin + Multimineral', 'Apex Labs', 'tablet', '', '15 tablets', 15, 18, 'OTC', 'supplement', 108],
  ['Neurobion Forte', 'Vitamin B1 B6 B12', 'Merck', 'tablet', '', '30 tablets', 30, 12, 'OTC', 'supplement', 42],
  ['Livogen Captab', 'Ferrous Fumarate + Folic Acid', 'Abbott', 'tablet', '', '30 tablets', 30, 12, 'OTC', 'supplement', 68],
  ['Protinex Original', 'Protein supplement', 'Danone', 'powder', '', '400 g', 1, 18, 'NA', 'supplement', 545],
  ['Horlicks Classic Malt', 'Health drink', 'HUL', 'powder', '', '500 g', 1, 18, 'NA', 'supplement', 275],

  // ── Ayurvedic ───────────────────────────────────────────────────
  ['Dabur Honitus Syrup', 'Herbal cough syrup', 'Dabur', 'syrup', '', '100 ml', 1, 12, 'OTC', 'ayurvedic', 118],
  ['Himalaya Liv 52 DS', 'Herbal hepatoprotective', 'Himalaya', 'tablet', '', '60 tablets', 60, 12, 'OTC', 'ayurvedic', 195],
  ['Zandu Balm', 'Menthol + Eucalyptus oil', 'Emami', 'other', '', '25 ml', 1, 18, 'OTC', 'ayurvedic', 95],
  ['Chyawanprash Special', 'Ayurvedic immunity tonic', 'Dabur', 'other', '', '500 g', 1, 12, 'OTC', 'ayurvedic', 295],

  // ── Feminine care ───────────────────────────────────────────────
  ['Whisper Ultra Clean XL', 'Sanitary pads', 'P&G', 'other', 'XL', '15 pads', 15, 0, 'NA', 'feminine-care', 199, ['pads', 'sanitary napkin']],
  ['Stayfree Secure XL', 'Sanitary pads', 'J&J', 'other', 'XL', '20 pads', 20, 0, 'NA', 'feminine-care', 215, ['pads']],
  ['Sofy Antibacteria XL', 'Sanitary pads', 'Unicharm', 'other', 'XL', '15 pads', 15, 0, 'NA', 'feminine-care', 185, ['pads']],
  ['Clovia Menstrual Cup', 'Medical grade silicone cup', 'Clovia', 'device', 'Medium', '1 unit', 1, 12, 'NA', 'feminine-care', 449],
  ['V-Wash Plus', 'Intimate hygiene wash', 'Glenmark', 'lotion', '', '200 ml', 1, 18, 'OTC', 'feminine-care', 285],
  ['Prega News', 'Pregnancy test kit', 'Mankind', 'kit', '', '1 kit', 1, 12, 'OTC', 'feminine-care', 55],
  ['i-Pill', 'Levonorgestrel 1.5 mg', 'Piramal', 'tablet', '1.5 mg', '1 tablet', 1, 12, 'OTC', 'medicine', 110],

  // ── Personal care ───────────────────────────────────────────────
  ['Himalaya Neem Face Wash', 'Purifying neem face wash', 'Himalaya', 'lotion', '', '150 ml', 1, 18, 'NA', 'personal-care', 185, ['facewash', 'face wash']],
  ['Clean & Clear Foaming Face Wash', 'Salicylic acid face wash', 'J&J', 'lotion', '', '150 ml', 1, 18, 'NA', 'personal-care', 210, ['facewash']],
  ['Cetaphil Gentle Cleanser', 'Non-foaming cleanser', 'Galderma', 'lotion', '', '125 ml', 1, 18, 'NA', 'personal-care', 385, ['facewash']],
  ['Dettol Original Soap', 'Antibacterial soap', 'Reckitt', 'soap', '125 g', '1 bar', 1, 18, 'NA', 'personal-care', 55],
  ['Savlon Handwash Refill', 'Antiseptic handwash', 'ITC', 'lotion', '', '750 ml', 1, 18, 'NA', 'personal-care', 165],
  ['Colgate Strong Teeth', 'Toothpaste', 'Colgate', 'other', '', '200 g', 1, 18, 'NA', 'personal-care', 115],
  ['Listerine Cool Mint', 'Mouthwash', 'J&J', 'other', '', '250 ml', 1, 18, 'NA', 'personal-care', 155, ['mouth wash', 'mouth freshener']],
  ['Vasu Mouth Freshener Spray', 'Breath freshener spray', 'Vasu', 'spray', '', '15 ml', 1, 18, 'NA', 'personal-care', 95, ['mouth freshener']],
  ['Pass Pass Pulse Mouth Freshener', 'Mouth freshener sachets', 'DS Group', 'sachet', '', '30 sachets', 30, 18, 'NA', 'general', 60, ['mouth freshener']],
  ['Nivea Soft Moisturiser', 'Light moisturising cream', 'Nivea', 'cream', '', '100 ml', 1, 18, 'NA', 'personal-care', 245],
  ['Lacto Calamine Lotion', 'Oil-control lotion', 'Piramal', 'lotion', '', '120 ml', 1, 18, 'NA', 'personal-care', 235],
  ['La Shield Sunscreen SPF 40', 'Sunscreen gel', 'Glenmark', 'gel', 'SPF 40', '50 g', 1, 18, 'NA', 'personal-care', 595],
  ['Gillette Mach3 Cartridge', 'Razor blades', 'P&G', 'other', '', '2 units', 2, 18, 'NA', 'general', 355],
  ['Durex Extra Time', 'Condoms', 'Reckitt', 'device', '', '10 units', 10, 12, 'OTC', 'general', 320],

  // ── Baby care ───────────────────────────────────────────────────
  ['Pampers Pants Medium', 'Baby diapers', 'P&G', 'other', 'M', '30 pants', 30, 12, 'NA', 'baby-care', 649, ['diaper']],
  ['Johnson Baby Powder', 'Baby dusting powder', 'J&J', 'powder', '', '200 g', 1, 18, 'NA', 'baby-care', 210],
  ['Himalaya Baby Lotion', 'Baby moisturising lotion', 'Himalaya', 'lotion', '', '200 ml', 1, 18, 'NA', 'baby-care', 235],
  ['Cerelac Wheat Apple', 'Infant cereal 6m+', 'Nestle', 'powder', '', '300 g', 1, 18, 'NA', 'baby-care', 285],

  // ── Surgical & devices ──────────────────────────────────────────
  ['Dettol Antiseptic Liquid', 'Chloroxylenol 4.8%', 'Reckitt', 'lotion', '4.8 %', '250 ml', 1, 18, 'OTC', 'surgical', 155],
  ['Hansaplast Washproof Strips', 'Adhesive bandages', 'Beiersdorf', 'other', '', '20 strips', 20, 12, 'NA', 'surgical', 85, ['bandaid', 'band aid']],
  ['Cotton Roll 100 g', 'Absorbent cotton wool IP', 'Apex Surgicals', 'other', '100 g', '1 roll', 1, 12, 'NA', 'surgical', 65],
  ['Crepe Bandage 10 cm', 'Elastic crepe bandage', 'Apex Surgicals', 'other', '10 cm', '1 unit', 1, 12, 'NA', 'surgical', 95],
  ['Surgical Face Mask 3-Ply', 'Disposable 3-ply mask', 'Apex Surgicals', 'other', '', '50 pcs', 50, 5, 'NA', 'surgical', 199],
  ['Nitrile Examination Gloves M', 'Powder-free gloves', 'Apex Surgicals', 'other', 'M', '100 pcs', 100, 12, 'NA', 'surgical', 545],
  ['Insulin Syringe 1 ml', 'U-40 insulin syringe', 'Dispo Van', 'device', '1 ml', '10 pcs', 10, 12, 'NA', 'surgical', 95],
  ['Dr Morepen BP Monitor', 'Digital BP monitor BP-02', 'Dr Morepen', 'device', '', '1 unit', 1, 18, 'NA', 'device', 1499],
  ['Accu-Chek Active Strips', 'Blood glucose test strips', 'Roche', 'device', '', '50 strips', 50, 12, 'NA', 'device', 1150],
  ['Digital Thermometer', 'Flexible tip thermometer', 'Dr Morepen', 'device', '', '1 unit', 1, 18, 'NA', 'device', 199],
  ['Pulse Oximeter PO-01', 'Fingertip SpO2 monitor', 'Dr Morepen', 'device', '', '1 unit', 1, 18, 'NA', 'device', 1299],
  ['Nebuliser Mask Kit Adult', 'Nebuliser mask with tubing', 'Apex Surgicals', 'kit', 'Adult', '1 kit', 1, 12, 'NA', 'surgical', 145],
];

/**
 * "Units per pack" only means something when the pack can actually be broken
 * open. A chemist sells 4 tablets out of a strip of 15, so a strip is 15 units
 * — but nobody sells 3 gloves out of a box of 100, so that box is ONE unit.
 * Getting this wrong makes a box of gloves look like a ₹54,000 line item.
 */
const isLooseSellable = (form: ProductForm) => form === 'tablet' || form === 'capsule';

/**
 * Turn a catalogue tuple into a product draft. Shared by the first-run seed and
 * by stock entry when a medicine is added straight from the reference list.
 */
export function rowToProduct(
  [name, composition, manufacturer, form, strength, packSize, packCount, gstRate, schedule, category, , aliases]: Row,
): Unsaved<Product> {
      const loose = isLooseSellable(form) && packCount > 1;
      const unitsPerPack = loose ? packCount : 1;
      return {
      name,
      composition,
      manufacturer,
      category,
      form,
      strength: strength || undefined,
      packSize,
      unitsPerPack,
      loose,
      gstRate,
      schedule,
      prescriptionRequired: schedule === 'H' || schedule === 'H1' || schedule === 'X',
      // reorder levels are in *units*: a 100 ml bottle or a BP monitor is one
      // unit, so re-ordering at 10 would flag healthy stock as low
      reorderLevel: unitsPerPack === 1 ? 4 : unitsPerPack > 20 ? 30 : 10,
      active: true,
      aliases,
      hsn: category === 'medicine' ? '3004' : '3401',
      };
}

export function seedCatalogue(): Unsaved<Product>[] {
  return ROWS.map(rowToProduct);
}

/** Pack MRP → price of a single sellable unit (one tablet, or one whole box). */
export const perUnitPrice = (packMrp: number, unitsPerPack: number): number =>
  Math.round((packMrp / Math.max(1, unitsPerPack)) * 100) / 100;

/**
 * Opening stock.
 *
 * Rule: **every product gets one healthy, sellable batch** — a demo where the
 * first medicine you search cannot be billed is a broken demo. Alert states are
 * then created by giving a small, deterministic subset an *extra* batch that is
 * near expiry or already expired, plus a few products deliberately run low.
 * That keeps the alert screens populated without drowning them in noise.
 */
export function seedStock(products: Product[]): Unsaved<Batch>[] {
  const mrpByName = new Map(ROWS.map((r) => [r[0], r[10]]));
  const now = new Date();
  const ym = (monthsAhead: number) => {
    const d = new Date(now.getFullYear(), now.getMonth() + monthsAhead, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };

  const batches: Unsaved<Batch>[] = [];

  products.forEach((p, i) => {
    // catalogue prices are per pack; batches store the price of one unit
    const mrp = perUnitPrice(mrpByName.get(p.name) ?? 100, p.unitsPerPack);
    const cost = Math.round(mrp * 0.74 * 100) / 100;
    const base = {
      productId: p.id,
      mrp,
      purchasePrice: cost,
      sellingPrice: mrp,
      blocked: false,
    };

    // a few products sit below their reorder level so "low stock" has content
    const runsLow = i % 13 === 3;

    batches.push({
      ...base,
      batchNo: `B${1000 + i}${String.fromCharCode(65 + (i % 26))}`,
      expiry: ym(10 + (i % 19)),
      qty: runsLow
        ? Math.max(1, Math.floor(p.reorderLevel / 2))
        : Math.max(p.reorderLevel * 2, p.unitsPerPack * (2 + (i % 5))),
    });

    // extra lot expiring within the 90-day warning window (still sellable —
    // FEFO will hand this one out first, which is exactly what you want)
    if (i % 17 === 5) {
      batches.push({
        ...base,
        batchNo: `N${2000 + i}${String.fromCharCode(65 + (i % 26))}`,
        expiry: ym(1 + (i % 2)),
        qty: Math.max(2, p.unitsPerPack),
      });
    }

    // extra lot already expired — blocked from billing, shows in write-off list
    if (i % 23 === 7) {
      batches.push({
        ...base,
        batchNo: `X${3000 + i}${String.fromCharCode(65 + (i % 26))}`,
        expiry: ym(-1 - (i % 3)),
        qty: Math.max(1, Math.floor(p.unitsPerPack / 2)),
      });
    }
  });

  return batches;
}
