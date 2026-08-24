import { ProductCategory, ProductForm, ScheduleType } from './types';

/**
 * Indian medicine reference catalogue.
 *
 * This is NOT the store's stock — it is a lookup table of medicines sold in
 * Indian retail pharmacies so that "Stock entry" can suggest a medicine by
 * name, salt or common misspelling even when the shop has never stocked it,
 * and then create the product pre-filled instead of making someone type the
 * composition, pack size, GST slab and schedule by hand.
 *
 * Coverage spans the fast movers every counter sells and the slow, specialist
 * lines a shop may dispense once a year (anti-TB, anti-retrovirals, oncology,
 * thalassaemia, transplant and rare-disease drugs).
 *
 * MRPs are indicative starting points only — Indian prices move with batch and
 * are DPCO-capped for scheduled formulations, so the entry form always lets the
 * operator overwrite them. Verify schedule and GST against the current pack
 * before going live.
 *
 * Tuple: name, composition, manufacturer, form, strength, packSize,
 *        unitsPerPack, gstRate, schedule, category, indicative MRP, aliases
 */
export type MedicineRow = [
  string,
  string,
  string,
  ProductForm,
  string,
  string,
  number,
  number,
  ScheduleType,
  ProductCategory,
  number,
  string[]?,
];

export const MEDICINE_REFERENCE: MedicineRow[] = [
  // ── Analgesics, antipyretics, NSAIDs ────────────────────────────
  ['Dolo 650', 'Paracetamol 650 mg', 'Micro Labs', 'tablet', '650 mg', '15 tablets', 15, 12, 'OTC', 'medicine', 34, ['pcm', 'paracetamol', 'dolo']],
  ['Calpol 500', 'Paracetamol 500 mg', 'GSK', 'tablet', '500 mg', '15 tablets', 15, 12, 'OTC', 'medicine', 28, ['pcm']],
  ['Crocin Advance', 'Paracetamol 500 mg', 'GSK', 'tablet', '500 mg', '15 tablets', 15, 12, 'OTC', 'medicine', 30],
  ['Calpol 250 Syrup', 'Paracetamol 250 mg/5 ml', 'GSK', 'syrup', '250 mg/5 ml', '60 ml', 1, 12, 'OTC', 'medicine', 55, ['pcm syrup']],
  ['P-125 Syrup', 'Paracetamol 125 mg/5 ml', 'Alkem', 'syrup', '125 mg/5 ml', '60 ml', 1, 12, 'OTC', 'medicine', 45],
  ['Combiflam', 'Ibuprofen 400 mg + Paracetamol 325 mg', 'Sanofi', 'tablet', '400/325 mg', '20 tablets', 20, 12, 'OTC', 'medicine', 45],
  ['Brufen 400', 'Ibuprofen 400 mg', 'Abbott', 'tablet', '400 mg', '15 tablets', 15, 12, 'H', 'medicine', 42],
  ['Meftal Spas', 'Mefenamic Acid 250 mg + Dicyclomine 10 mg', 'Blue Cross', 'tablet', '250/10 mg', '10 tablets', 10, 12, 'H', 'medicine', 62],
  ['Meftal Forte', 'Mefenamic Acid 500 mg', 'Blue Cross', 'tablet', '500 mg', '10 tablets', 10, 12, 'H', 'medicine', 58],
  ['Zerodol SP', 'Aceclofenac 100 mg + Paracetamol 325 mg + Serratiopeptidase 15 mg', 'Ipca', 'tablet', '100/325/15 mg', '10 tablets', 10, 12, 'H', 'medicine', 118],
  ['Zerodol P', 'Aceclofenac 100 mg + Paracetamol 325 mg', 'Ipca', 'tablet', '100/325 mg', '10 tablets', 10, 12, 'H', 'medicine', 98],
  ['Voveran SR 100', 'Diclofenac Sodium 100 mg', 'Novartis', 'tablet', '100 mg', '10 tablets', 10, 12, 'H', 'medicine', 92],
  ['Voveran Emulgel', 'Diclofenac Diethylamine 1.16 %', 'Novartis', 'gel', '1.16 %', '30 g', 1, 12, 'OTC', 'medicine', 128, ['pain gel']],
  ['Volini Gel', 'Diclofenac + Methyl Salicylate + Menthol', 'Sun Pharma', 'gel', '—', '30 g', 1, 12, 'OTC', 'medicine', 135, ['pain gel']],
  ['Moov Cream', 'Diclofenac + Mint Oil + Nilgiri Oil', 'Reckitt', 'cream', '—', '30 g', 1, 12, 'OTC', 'medicine', 145],
  ['Ultracet', 'Tramadol 37.5 mg + Paracetamol 325 mg', 'Janssen', 'tablet', '37.5/325 mg', '10 tablets', 10, 12, 'H', 'medicine', 128],
  ['Naprosyn 500', 'Naproxen 500 mg', 'RPG Life', 'tablet', '500 mg', '10 tablets', 10, 12, 'H', 'medicine', 132],
  ['Etoshine 90', 'Etoricoxib 90 mg', 'Sun Pharma', 'tablet', '90 mg', '10 tablets', 10, 12, 'H', 'medicine', 172],
  ['Hifenac P', 'Aceclofenac 100 mg + Paracetamol 325 mg', 'Intas', 'tablet', '100/325 mg', '10 tablets', 10, 12, 'H', 'medicine', 105],
  ['Nise 100', 'Nimesulide 100 mg', 'Dr Reddys', 'tablet', '100 mg', '10 tablets', 10, 12, 'H', 'medicine', 48],
  ['Aspirin 75 (Ecosprin)', 'Aspirin 75 mg', 'USV', 'tablet', '75 mg', '14 tablets', 14, 12, 'H', 'medicine', 12, ['ecosprin', 'aspirin']],

  // ── Antibiotics ─────────────────────────────────────────────────
  ['Augmentin 625 Duo', 'Amoxycillin 500 mg + Clavulanic Acid 125 mg', 'GSK', 'tablet', '625 mg', '10 tablets', 10, 12, 'H1', 'medicine', 205, ['amox', 'clav']],
  ['Clavam 625', 'Amoxycillin 500 mg + Clavulanic Acid 125 mg', 'Alkem', 'tablet', '625 mg', '10 tablets', 10, 12, 'H1', 'medicine', 198],
  ['Mox 500', 'Amoxycillin 500 mg', 'Ranbaxy', 'capsule', '500 mg', '10 capsules', 10, 12, 'H1', 'medicine', 88],
  ['Novamox 250', 'Amoxycillin 250 mg', 'Cipla', 'capsule', '250 mg', '10 capsules', 10, 12, 'H1', 'medicine', 66],
  ['Azithral 500', 'Azithromycin 500 mg', 'Alembic', 'tablet', '500 mg', '5 tablets', 5, 12, 'H1', 'medicine', 118, ['azithro', 'azee']],
  ['Azee 250', 'Azithromycin 250 mg', 'Cipla', 'tablet', '250 mg', '6 tablets', 6, 12, 'H1', 'medicine', 96],
  ['Taxim-O 200', 'Cefixime 200 mg', 'Alkem', 'tablet', '200 mg', '10 tablets', 10, 12, 'H1', 'medicine', 175],
  ['Zifi 200', 'Cefixime 200 mg', 'FDC', 'tablet', '200 mg', '10 tablets', 10, 12, 'H1', 'medicine', 168],
  ['Ciplox 500', 'Ciprofloxacin 500 mg', 'Cipla', 'tablet', '500 mg', '10 tablets', 10, 12, 'H1', 'medicine', 78],
  ['Levoflox 500', 'Levofloxacin 500 mg', 'Cipla', 'tablet', '500 mg', '5 tablets', 5, 12, 'H1', 'medicine', 112],
  ['Ofloxacin + Ornidazole (O2)', 'Ofloxacin 200 mg + Ornidazole 500 mg', 'Medley', 'tablet', '200/500 mg', '10 tablets', 10, 12, 'H1', 'medicine', 124],
  ['Metrogyl 400', 'Metronidazole 400 mg', 'JB Chemicals', 'tablet', '400 mg', '15 tablets', 15, 12, 'H', 'medicine', 38],
  ['Doxy-1 L-DR', 'Doxycycline 100 mg + Lactic Acid Bacillus', 'USV', 'capsule', '100 mg', '10 capsules', 10, 12, 'H1', 'medicine', 92],
  ['Monocef 1 gm', 'Ceftriaxone 1 g', 'Aristo', 'injection', '1 g', '1 vial', 1, 12, 'H1', 'medicine', 82],
  ['Cefaclor (Distaclor 250)', 'Cefaclor 250 mg', 'Ranbaxy', 'capsule', '250 mg', '10 capsules', 10, 12, 'H1', 'medicine', 210],
  ['Cephalexin (Sporidex 500)', 'Cephalexin 500 mg', 'Ranbaxy', 'capsule', '500 mg', '10 capsules', 10, 12, 'H1', 'medicine', 135],
  ['Linezolid (Linospan 600)', 'Linezolid 600 mg', 'Cipla', 'tablet', '600 mg', '10 tablets', 10, 12, 'H1', 'medicine', 620],
  ['Meropenem (Meronem 1 g)', 'Meropenem 1 g', 'AstraZeneca', 'injection', '1 g', '1 vial', 1, 12, 'H1', 'medicine', 1450],
  ['Nitrofurantoin (Niftran 100)', 'Nitrofurantoin 100 mg', 'Cipla', 'capsule', '100 mg', '10 capsules', 10, 12, 'H1', 'medicine', 118],
  ['Rifaximin (Rifagut 550)', 'Rifaximin 550 mg', 'Sun Pharma', 'tablet', '550 mg', '10 tablets', 10, 12, 'H1', 'medicine', 690],
  ['Clindamycin (Dalacin C 300)', 'Clindamycin 300 mg', 'Pfizer', 'capsule', '300 mg', '10 capsules', 10, 12, 'H1', 'medicine', 285],
  ['Vancomycin (Vancocin 500)', 'Vancomycin 500 mg', 'Cipla', 'injection', '500 mg', '1 vial', 1, 12, 'H1', 'medicine', 480],
  ['Colistin (Xylistin 1 MIU)', 'Colistimethate Sodium 1 MIU', 'Cipla', 'injection', '1 MIU', '1 vial', 1, 12, 'H1', 'medicine', 620],

  // ── Gastro-intestinal ───────────────────────────────────────────
  ['Pan 40', 'Pantoprazole 40 mg', 'Alkem', 'tablet', '40 mg', '15 tablets', 15, 12, 'H', 'medicine', 148, ['pantop']],
  ['Pan-D', 'Pantoprazole 40 mg + Domperidone 30 mg', 'Alkem', 'capsule', '40/30 mg', '15 capsules', 15, 12, 'H', 'medicine', 195],
  ['Omez 20', 'Omeprazole 20 mg', 'Dr Reddys', 'capsule', '20 mg', '20 capsules', 20, 12, 'H', 'medicine', 92],
  ['Rantac 150', 'Ranitidine 150 mg', 'JB Chemicals', 'tablet', '150 mg', '30 tablets', 30, 12, 'H', 'medicine', 48],
  ['Razo 20', 'Rabeprazole 20 mg', 'Dr Reddys', 'tablet', '20 mg', '10 tablets', 10, 12, 'H', 'medicine', 128],
  ['Esomeprazole (Nexpro 40)', 'Esomeprazole 40 mg', 'Torrent', 'tablet', '40 mg', '15 tablets', 15, 12, 'H', 'medicine', 215],
  ['Digene Gel', 'Magnesium Hydroxide + Aluminium Hydroxide + Simethicone', 'Abbott', 'syrup', '—', '200 ml', 1, 12, 'OTC', 'medicine', 145, ['antacid', 'gas']],
  ['Gelusil MPS', 'Magaldrate + Simethicone', 'Pfizer', 'suspension', '—', '200 ml', 1, 12, 'OTC', 'medicine', 138],
  ['Eno Fruit Salt', 'Sodium Bicarbonate + Citric Acid', 'GSK', 'powder', '—', '100 g', 1, 12, 'OTC', 'medicine', 130, ['eno', 'gas']],
  ['Domstal 10', 'Domperidone 10 mg', 'Torrent', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 42, ['vomiting']],
  ['Emeset 4', 'Ondansetron 4 mg', 'Cipla', 'tablet', '4 mg', '10 tablets', 10, 12, 'H', 'medicine', 55, ['vomit', 'ondem']],
  ['Ondem Syrup', 'Ondansetron 2 mg/5 ml', 'Alkem', 'syrup', '2 mg/5 ml', '30 ml', 1, 12, 'H', 'medicine', 62],
  ['Cyclopam', 'Dicyclomine 20 mg + Paracetamol 500 mg', 'Indoco', 'tablet', '20/500 mg', '10 tablets', 10, 12, 'H', 'medicine', 58, ['stomach pain']],
  ['Buscopan', 'Hyoscine Butylbromide 10 mg', 'Sanofi', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 88],
  ['Lomotil', 'Diphenoxylate 2.5 mg + Atropine', 'Pfizer', 'tablet', '2.5 mg', '10 tablets', 10, 12, 'H', 'medicine', 42, ['loose motion']],
  ['Eldoper', 'Loperamide 2 mg', 'Micro Labs', 'capsule', '2 mg', '10 capsules', 10, 12, 'H', 'medicine', 32, ['loose motion']],
  ['Econorm Sachet', 'Saccharomyces boulardii 250 mg', 'Dr Reddys', 'sachet', '250 mg', '1 sachet', 1, 12, 'OTC', 'medicine', 32, ['probiotic']],
  ['Vizylac Capsule', 'Lactic Acid Bacillus + B-complex', 'TTK', 'capsule', '—', '10 capsules', 10, 12, 'OTC', 'supplement', 78, ['probiotic']],
  ['Duphalac Syrup', 'Lactulose 10 g/15 ml', 'Abbott', 'syrup', '10 g/15 ml', '200 ml', 1, 12, 'H', 'medicine', 285, ['constipation']],
  ['Cremaffin Plus', 'Liquid Paraffin + Milk of Magnesia + Sodium Picosulphate', 'Abbott', 'syrup', '—', '225 ml', 1, 12, 'OTC', 'medicine', 210, ['constipation']],
  ['Dulcolax 5', 'Bisacodyl 5 mg', 'Boehringer', 'tablet', '5 mg', '10 tablets', 10, 12, 'OTC', 'medicine', 45],
  ['Isabgol (Sat-Isabgol)', 'Psyllium Husk', 'Sidpra', 'powder', '—', '100 g', 1, 5, 'OTC', 'ayurvedic', 155, ['isabgol', 'fibre']],
  ['Udiliv 300', 'Ursodeoxycholic Acid 300 mg', 'Abbott', 'tablet', '300 mg', '10 tablets', 10, 12, 'H', 'medicine', 385],
  ['Mesacol 400', 'Mesalamine 400 mg', 'Sun Pharma', 'tablet', '400 mg', '10 tablets', 10, 12, 'H', 'medicine', 245],
  ['Rifagut + Ceftriaxone kit', 'Rifaximin 400 mg', 'Sun Pharma', 'tablet', '400 mg', '10 tablets', 10, 12, 'H1', 'medicine', 480],

  // ── Cardiovascular ──────────────────────────────────────────────
  ['Ecosprin 75', 'Aspirin 75 mg', 'USV', 'tablet', '75 mg', '14 tablets', 14, 12, 'H', 'medicine', 12],
  ['Ecosprin AV 75', 'Aspirin 75 mg + Atorvastatin 10 mg', 'USV', 'capsule', '75/10 mg', '10 capsules', 10, 12, 'H', 'medicine', 92],
  ['Clopilet 75', 'Clopidogrel 75 mg', 'Sun Pharma', 'tablet', '75 mg', '10 tablets', 10, 12, 'H', 'medicine', 78],
  ['Atorva 10', 'Atorvastatin 10 mg', 'Zydus', 'tablet', '10 mg', '15 tablets', 15, 12, 'H', 'medicine', 95, ['statin']],
  ['Rosuvas 10', 'Rosuvastatin 10 mg', 'Sun Pharma', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 145],
  ['Telma 40', 'Telmisartan 40 mg', 'Glenmark', 'tablet', '40 mg', '15 tablets', 15, 12, 'H', 'medicine', 165, ['bp']],
  ['Telma-H 40', 'Telmisartan 40 mg + Hydrochlorothiazide 12.5 mg', 'Glenmark', 'tablet', '40/12.5 mg', '15 tablets', 15, 12, 'H', 'medicine', 198],
  ['Amlong 5', 'Amlodipine 5 mg', 'Micro Labs', 'tablet', '5 mg', '15 tablets', 15, 12, 'H', 'medicine', 62, ['bp']],
  ['Losar 50', 'Losartan Potassium 50 mg', 'Unichem', 'tablet', '50 mg', '15 tablets', 15, 12, 'H', 'medicine', 88],
  ['Met XL 25', 'Metoprolol Succinate 25 mg', 'Ajanta', 'tablet', '25 mg', '15 tablets', 15, 12, 'H', 'medicine', 78],
  ['Concor 5', 'Bisoprolol 5 mg', 'Merck', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 118],
  ['Dytor 10', 'Torsemide 10 mg', 'Cipla', 'tablet', '10 mg', '15 tablets', 15, 12, 'H', 'medicine', 92],
  ['Lasix 40', 'Furosemide 40 mg', 'Sanofi', 'tablet', '40 mg', '15 tablets', 15, 12, 'H', 'medicine', 32],
  ['Nitrocontin 2.6', 'Nitroglycerin 2.6 mg', 'Modi-Mundipharma', 'tablet', '2.6 mg', '25 tablets', 25, 12, 'H', 'medicine', 58],
  ['Sorbitrate 5', 'Isosorbide Dinitrate 5 mg', 'Abbott', 'tablet', '5 mg', '50 tablets', 50, 12, 'H', 'medicine', 42, ['heart attack', 'chest pain']],
  ['Warf 5', 'Warfarin 5 mg', 'Cipla', 'tablet', '5 mg', '30 tablets', 30, 12, 'H', 'medicine', 88],
  ['Eliquis 5', 'Apixaban 5 mg', 'Pfizer', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 285],
  ['Xarelto 10', 'Rivaroxaban 10 mg', 'Bayer', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 385],
  ['Ivabrad 5', 'Ivabradine 5 mg', 'Torrent', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 145],
  ['Digoxin (Lanoxin 0.25)', 'Digoxin 0.25 mg', 'GSK', 'tablet', '0.25 mg', '30 tablets', 30, 12, 'H', 'medicine', 42],
  ['Amiodarone (Cordarone 200)', 'Amiodarone 200 mg', 'Sanofi', 'tablet', '200 mg', '10 tablets', 10, 12, 'H', 'medicine', 168],

  // ── Diabetes ────────────────────────────────────────────────────
  ['Glycomet 500', 'Metformin 500 mg', 'USV', 'tablet', '500 mg', '20 tablets', 20, 12, 'H', 'medicine', 42, ['sugar', 'metformin']],
  ['Glycomet GP 1', 'Glimepiride 1 mg + Metformin 500 mg', 'USV', 'tablet', '1/500 mg', '15 tablets', 15, 12, 'H', 'medicine', 118],
  ['Amaryl 2', 'Glimepiride 2 mg', 'Sanofi', 'tablet', '2 mg', '10 tablets', 10, 12, 'H', 'medicine', 128],
  ['Januvia 100', 'Sitagliptin 100 mg', 'MSD', 'tablet', '100 mg', '7 tablets', 7, 12, 'H', 'medicine', 385],
  ['Istamet 50/500', 'Sitagliptin 50 mg + Metformin 500 mg', 'MSD', 'tablet', '50/500 mg', '15 tablets', 15, 12, 'H', 'medicine', 425],
  ['Jardiance 10', 'Empagliflozin 10 mg', 'Boehringer', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 385],
  ['Forxiga 10', 'Dapagliflozin 10 mg', 'AstraZeneca', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 345],
  ['Pioz 15', 'Pioglitazone 15 mg', 'USV', 'tablet', '15 mg', '10 tablets', 10, 12, 'H', 'medicine', 88],
  ['Human Mixtard 30/70', 'Insulin Human 100 IU/ml', 'Novo Nordisk', 'injection', '100 IU/ml', '10 ml vial', 1, 5, 'H', 'medicine', 165, ['insulin']],
  ['Lantus SoloStar', 'Insulin Glargine 100 IU/ml', 'Sanofi', 'injection', '100 IU/ml', '3 ml pen', 1, 5, 'H', 'medicine', 890, ['insulin']],
  ['NovoRapid FlexPen', 'Insulin Aspart 100 IU/ml', 'Novo Nordisk', 'injection', '100 IU/ml', '3 ml pen', 1, 5, 'H', 'medicine', 780, ['insulin']],
  ['Ryzodeg FlexTouch', 'Insulin Degludec + Aspart', 'Novo Nordisk', 'injection', '100 IU/ml', '3 ml pen', 1, 5, 'H', 'medicine', 1180, ['insulin']],

  // ── Respiratory, allergy, cough ─────────────────────────────────
  ['Asthalin Inhaler', 'Salbutamol 100 mcg', 'Cipla', 'inhaler', '100 mcg', '200 MDI', 1, 12, 'H', 'medicine', 155, ['pump', 'inhaler']],
  ['Seroflo 250 Inhaler', 'Salmeterol 25 mcg + Fluticasone 250 mcg', 'Cipla', 'inhaler', '25/250 mcg', '120 MDI', 1, 12, 'H', 'medicine', 620],
  ['Foracort 200 Rotacaps', 'Formoterol 6 mcg + Budesonide 200 mcg', 'Cipla', 'capsule', '6/200 mcg', '30 rotacaps', 30, 12, 'H', 'medicine', 285],
  ['Duolin Respules', 'Levosalbutamol + Ipratropium', 'Cipla', 'other', '—', '5 respules', 5, 12, 'H', 'medicine', 135, ['nebuliser']],
  ['Budecort Respules 0.5', 'Budesonide 0.5 mg/2 ml', 'Cipla', 'other', '0.5 mg/2 ml', '5 respules', 5, 12, 'H', 'medicine', 210, ['nebuliser']],
  ['Montair LC', 'Montelukast 10 mg + Levocetirizine 5 mg', 'Cipla', 'tablet', '10/5 mg', '10 tablets', 10, 12, 'H', 'medicine', 195, ['allergy']],
  ['Montek 10', 'Montelukast 10 mg', 'Sun Pharma', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 168],
  ['Allegra 120', 'Fexofenadine 120 mg', 'Sanofi', 'tablet', '120 mg', '10 tablets', 10, 12, 'H', 'medicine', 195, ['allergy']],
  ['Cetzine 10', 'Cetirizine 10 mg', 'GSK', 'tablet', '10 mg', '10 tablets', 10, 12, 'OTC', 'medicine', 32, ['allergy', 'cetirizine']],
  ['Avil 25', 'Pheniramine Maleate 25 mg', 'Sanofi', 'tablet', '25 mg', '15 tablets', 15, 12, 'OTC', 'medicine', 22],
  ['Levocet 5', 'Levocetirizine 5 mg', 'Alkem', 'tablet', '5 mg', '10 tablets', 10, 12, 'OTC', 'medicine', 45],
  ['Benadryl Cough Syrup', 'Diphenhydramine + Ammonium Chloride', 'Johnson & Johnson', 'syrup', '—', '100 ml', 1, 12, 'OTC', 'medicine', 128, ['cough syrup']],
  ['Ascoril LS Syrup', 'Ambroxol + Levosalbutamol + Guaiphenesin', 'Glenmark', 'syrup', '—', '100 ml', 1, 12, 'H', 'medicine', 132, ['cough syrup']],
  ['Grilinctus Syrup', 'Chlorpheniramine + Dextromethorphan + Guaiphenesin', 'Franco-Indian', 'syrup', '—', '100 ml', 1, 12, 'H', 'medicine', 118, ['cough']],
  ['Mucinac 600', 'Acetylcysteine 600 mg', 'Cipla', 'tablet', '600 mg', '10 tablets', 10, 12, 'H', 'medicine', 195],
  ['Theophylline (Deriphyllin Retard 150)', 'Etofylline 77 mg + Theophylline 23 mg', 'Zydus', 'tablet', '150 mg', '10 tablets', 10, 12, 'H', 'medicine', 62],
  ['Otrivin Nasal Drops', 'Xylometazoline 0.1 %', 'Novartis', 'drops', '0.1 %', '10 ml', 1, 12, 'OTC', 'medicine', 78, ['nose block']],
  ['Sinarest', 'Paracetamol + Phenylephrine + Chlorpheniramine', 'Centaur', 'tablet', '—', '10 tablets', 10, 12, 'OTC', 'medicine', 88, ['cold']],
  ['Vicks Vaporub', 'Camphor + Menthol + Eucalyptus Oil', 'P&G', 'ointment', '—', '50 ml', 1, 12, 'OTC', 'medicine', 165, ['balm', 'cold']],

  // ── Central nervous system ──────────────────────────────────────
  ['Eptoin 100', 'Phenytoin Sodium 100 mg', 'Abbott', 'tablet', '100 mg', '10 tablets', 10, 12, 'H', 'medicine', 42, ['fits', 'epilepsy']],
  ['Levipil 500', 'Levetiracetam 500 mg', 'Intas', 'tablet', '500 mg', '10 tablets', 10, 12, 'H', 'medicine', 185, ['epilepsy']],
  ['Encorate Chrono 500', 'Sodium Valproate 500 mg', 'Sun Pharma', 'tablet', '500 mg', '10 tablets', 10, 12, 'H', 'medicine', 168],
  ['Tegretol CR 200', 'Carbamazepine 200 mg', 'Novartis', 'tablet', '200 mg', '10 tablets', 10, 12, 'H', 'medicine', 78],
  ['Lamitor 100', 'Lamotrigine 100 mg', 'Torrent', 'tablet', '100 mg', '10 tablets', 10, 12, 'H', 'medicine', 195],
  ['Gabapin 300', 'Gabapentin 300 mg', 'Intas', 'capsule', '300 mg', '10 capsules', 10, 12, 'H', 'medicine', 128],
  ['Pregabalin (Pregeb 75)', 'Pregabalin 75 mg', 'Sun Pharma', 'capsule', '75 mg', '10 capsules', 10, 12, 'H', 'medicine', 145],
  ['Nexito 10', 'Escitalopram 10 mg', 'Sun Pharma', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 118],
  ['Sertraline (Serta 50)', 'Sertraline 50 mg', 'Torrent', 'tablet', '50 mg', '10 tablets', 10, 12, 'H', 'medicine', 128],
  ['Fluoxetine (Fludac 20)', 'Fluoxetine 20 mg', 'Cadila', 'capsule', '20 mg', '10 capsules', 10, 12, 'H', 'medicine', 62],
  ['Alprax 0.25', 'Alprazolam 0.25 mg', 'Torrent', 'tablet', '0.25 mg', '15 tablets', 15, 12, 'H1', 'medicine', 32],
  ['Clonotril 0.5', 'Clonazepam 0.5 mg', 'Torrent', 'tablet', '0.5 mg', '10 tablets', 10, 12, 'H1', 'medicine', 28],
  ['Etizola 0.5', 'Etizolam 0.5 mg', 'Alkem', 'tablet', '0.5 mg', '10 tablets', 10, 12, 'H1', 'medicine', 45],
  ['Quetiapine (Qutipin 100)', 'Quetiapine 100 mg', 'Sun Pharma', 'tablet', '100 mg', '10 tablets', 10, 12, 'H', 'medicine', 118],
  ['Olanzapine (Oleanz 5)', 'Olanzapine 5 mg', 'Sun Pharma', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 88],
  ['Risperidone (Risdone 2)', 'Risperidone 2 mg', 'Intas', 'tablet', '2 mg', '10 tablets', 10, 12, 'H', 'medicine', 62],
  ['Syndopa 110', 'Levodopa 100 mg + Carbidopa 10 mg', 'Sun Pharma', 'tablet', '110 mg', '10 tablets', 10, 12, 'H', 'medicine', 78, ['parkinson']],
  ['Donepezil (Donecept 5)', 'Donepezil 5 mg', 'Cipla', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 118, ['alzheimer']],
  ['Sumatriptan (Suminat 50)', 'Sumatriptan 50 mg', 'Sun Pharma', 'tablet', '50 mg', '4 tablets', 4, 12, 'H', 'medicine', 168, ['migraine']],
  ['Vertin 16', 'Betahistine 16 mg', 'Abbott', 'tablet', '16 mg', '10 tablets', 10, 12, 'H', 'medicine', 128, ['vertigo', 'giddiness']],
  ['Stemetil 5', 'Prochlorperazine 5 mg', 'Abbott', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 32, ['vertigo']],

  // ── Anti-TB (slow movers, but every shop is asked eventually) ────
  ['AKT-4 Kit', 'Rifampicin + Isoniazid + Pyrazinamide + Ethambutol', 'Lupin', 'kit', '—', '1 kit', 1, 12, 'H1', 'medicine', 385, ['tb', 'akt']],
  ['R-Cinex 450', 'Rifampicin 450 mg + Isoniazid 300 mg', 'Lupin', 'capsule', '450/300 mg', '10 capsules', 10, 12, 'H1', 'medicine', 168, ['tb']],
  ['Pyrazinamide 750 (P-750)', 'Pyrazinamide 750 mg', 'Macleods', 'tablet', '750 mg', '10 tablets', 10, 12, 'H1', 'medicine', 88, ['tb']],
  ['Combutol 800', 'Ethambutol 800 mg', 'Lupin', 'tablet', '800 mg', '10 tablets', 10, 12, 'H1', 'medicine', 92, ['tb']],
  ['Bedaquiline (Sirturo 100)', 'Bedaquiline 100 mg', 'Janssen', 'tablet', '100 mg', '24 tablets', 24, 12, 'H1', 'medicine', 3800, ['mdr tb']],
  ['Cycloserine 250', 'Cycloserine 250 mg', 'Macleods', 'capsule', '250 mg', '10 capsules', 10, 12, 'H1', 'medicine', 285, ['mdr tb']],

  // ── Antivirals / anti-retrovirals ───────────────────────────────
  ['Acivir 400', 'Acyclovir 400 mg', 'Cipla', 'tablet', '400 mg', '10 tablets', 10, 12, 'H', 'medicine', 168, ['herpes']],
  ['Valcivir 500', 'Valacyclovir 500 mg', 'Cipla', 'tablet', '500 mg', '10 tablets', 10, 12, 'H', 'medicine', 385],
  ['Oseltamivir (Fluvir 75)', 'Oseltamivir 75 mg', 'Hetero', 'capsule', '75 mg', '10 capsules', 10, 12, 'H1', 'medicine', 445, ['flu', 'swine flu']],
  ['Trioday', 'Tenofovir 300 mg + Lamivudine 300 mg + Efavirenz 600 mg', 'Cipla', 'tablet', '—', '30 tablets', 30, 5, 'H1', 'medicine', 1450, ['hiv', 'art']],
  ['Tenvir-EM', 'Tenofovir 300 mg + Emtricitabine 200 mg', 'Cipla', 'tablet', '300/200 mg', '30 tablets', 30, 5, 'H1', 'medicine', 1680, ['hiv', 'prep']],
  ['Sofosbuvir (Hepcinat 400)', 'Sofosbuvir 400 mg', 'Natco', 'tablet', '400 mg', '28 tablets', 28, 5, 'H1', 'medicine', 5400, ['hepatitis c']],
  ['Entecavir (X-Vir 0.5)', 'Entecavir 0.5 mg', 'Natco', 'tablet', '0.5 mg', '10 tablets', 10, 5, 'H1', 'medicine', 780, ['hepatitis b']],

  // ── Antimalarials / antiparasitics ──────────────────────────────
  ['Lariago 250', 'Chloroquine Phosphate 250 mg', 'Ipca', 'tablet', '250 mg', '10 tablets', 10, 12, 'H', 'medicine', 32, ['malaria']],
  ['Falcigo Kit', 'Artesunate + Sulfadoxine + Pyrimethamine', 'Zydus', 'kit', '—', '1 kit', 1, 12, 'H1', 'medicine', 185, ['malaria']],
  ['Primaquine 7.5', 'Primaquine 7.5 mg', 'Ipca', 'tablet', '7.5 mg', '10 tablets', 10, 12, 'H', 'medicine', 28, ['malaria']],
  ['Zentel 400', 'Albendazole 400 mg', 'GSK', 'tablet', '400 mg', '1 tablet', 1, 12, 'OTC', 'medicine', 22, ['deworming', 'worms']],
  ['Bandy Suspension', 'Albendazole 200 mg/5 ml', 'Mankind', 'suspension', '200 mg/5 ml', '10 ml', 1, 12, 'OTC', 'medicine', 28, ['worms']],
  ['Ivermectin (Iverheal 12)', 'Ivermectin 12 mg', 'Healing Pharma', 'tablet', '12 mg', '10 tablets', 10, 12, 'H', 'medicine', 118, ['scabies']],
  ['Hydroxychloroquine (HCQS 200)', 'Hydroxychloroquine 200 mg', 'Ipca', 'tablet', '200 mg', '15 tablets', 15, 12, 'H', 'medicine', 178],

  // ── Antifungals ─────────────────────────────────────────────────
  ['Fluconazole (Forcan 150)', 'Fluconazole 150 mg', 'Cipla', 'tablet', '150 mg', '1 tablet', 1, 12, 'H', 'medicine', 42, ['fungal']],
  ['Itraconazole (Itaspor 100)', 'Itraconazole 100 mg', 'Intas', 'capsule', '100 mg', '10 capsules', 10, 12, 'H', 'medicine', 285],
  ['Terbinafine (Terbicip 250)', 'Terbinafine 250 mg', 'Cipla', 'tablet', '250 mg', '7 tablets', 7, 12, 'H', 'medicine', 168],
  ['Candid Dusting Powder', 'Clotrimazole 1 %', 'Glenmark', 'powder', '1 %', '100 g', 1, 12, 'OTC', 'medicine', 152, ['fungal']],
  ['Candid-B Cream', 'Clotrimazole + Beclomethasone', 'Glenmark', 'cream', '—', '20 g', 1, 12, 'H', 'medicine', 98],
  ['Amphotericin B (Fungizone)', 'Amphotericin B 50 mg', 'Bharat Serums', 'injection', '50 mg', '1 vial', 1, 12, 'H1', 'medicine', 385, ['mucormycosis']],

  // ── Oncology / immunosuppressants / rare disease ────────────────
  ['Imatinib (Veenat 400)', 'Imatinib Mesylate 400 mg', 'Natco', 'tablet', '400 mg', '10 tablets', 10, 5, 'H1', 'medicine', 2850, ['cml', 'cancer']],
  ['Methotrexate (Folitrax 10)', 'Methotrexate 10 mg', 'Ipca', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 128, ['arthritis']],
  ['Hydroxyurea (Hydrea 500)', 'Hydroxyurea 500 mg', 'Cipla', 'capsule', '500 mg', '10 capsules', 10, 5, 'H1', 'medicine', 285, ['sickle cell']],
  ['Tacrolimus (Pangraf 1)', 'Tacrolimus 1 mg', 'Panacea', 'capsule', '1 mg', '10 capsules', 10, 5, 'H1', 'medicine', 485, ['transplant']],
  ['Mycophenolate (Cellmune 500)', 'Mycophenolate Mofetil 500 mg', 'Panacea', 'tablet', '500 mg', '10 tablets', 10, 5, 'H1', 'medicine', 385, ['transplant']],
  ['Azathioprine (Imuran 50)', 'Azathioprine 50 mg', 'GSK', 'tablet', '50 mg', '10 tablets', 10, 12, 'H', 'medicine', 168],
  ['Deferasirox (Desirox 500)', 'Deferasirox 500 mg', 'Cipla', 'tablet', '500 mg', '10 tablets', 10, 5, 'H1', 'medicine', 685, ['thalassaemia', 'iron chelation']],
  ['Penicillamine (Cilamin 250)', 'D-Penicillamine 250 mg', 'Elder', 'capsule', '250 mg', '10 capsules', 10, 12, 'H1', 'medicine', 385, ['wilson disease']],
  ['Riluzole (Rilutor 50)', 'Riluzole 50 mg', 'Sun Pharma', 'tablet', '50 mg', '10 tablets', 10, 5, 'H1', 'medicine', 1250, ['als', 'motor neurone']],
  ['Sildenafil (Revatio 20)', 'Sildenafil 20 mg', 'Cipla', 'tablet', '20 mg', '10 tablets', 10, 12, 'H', 'medicine', 285, ['pulmonary hypertension']],
  ['Pirfenidone (Pirfenex 200)', 'Pirfenidone 200 mg', 'Cipla', 'tablet', '200 mg', '10 tablets', 10, 5, 'H1', 'medicine', 485, ['pulmonary fibrosis']],
  ['Thalidomide (Thalix 100)', 'Thalidomide 100 mg', 'Natco', 'capsule', '100 mg', '10 capsules', 10, 5, 'X', 'medicine', 685, ['myeloma']],
  ['Leuprolide (Lupride 3.75)', 'Leuprolide Acetate 3.75 mg', 'Sun Pharma', 'injection', '3.75 mg', '1 vial', 1, 12, 'H1', 'medicine', 3200],
  ['Erythropoietin (Repoitin 4000)', 'Erythropoietin 4000 IU', 'Serum Institute', 'injection', '4000 IU', '1 vial', 1, 5, 'H1', 'medicine', 1180, ['dialysis', 'anaemia']],

  // ── Thyroid, steroids, hormones ─────────────────────────────────
  ['Thyronorm 50 mcg', 'Thyroxine Sodium 50 mcg', 'Abbott', 'tablet', '50 mcg', '120 tablets', 120, 12, 'H', 'medicine', 168, ['thyroid']],
  ['Eltroxin 100 mcg', 'Levothyroxine 100 mcg', 'GSK', 'tablet', '100 mcg', '120 tablets', 120, 12, 'H', 'medicine', 195, ['thyroid']],
  ['Neo-Mercazole 5', 'Carbimazole 5 mg', 'Abbott', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 88, ['hyperthyroid']],
  ['Wysolone 10', 'Prednisolone 10 mg', 'Wyeth', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 42, ['steroid']],
  ['Omnacortil 20', 'Prednisolone 20 mg', 'Macleods', 'tablet', '20 mg', '10 tablets', 10, 12, 'H', 'medicine', 62, ['steroid']],
  ['Medrol 16', 'Methylprednisolone 16 mg', 'Pfizer', 'tablet', '16 mg', '10 tablets', 10, 12, 'H', 'medicine', 168],
  ['Defcort 6', 'Deflazacort 6 mg', 'Macleods', 'tablet', '6 mg', '10 tablets', 10, 12, 'H', 'medicine', 118],
  ['Dexona', 'Dexamethasone 0.5 mg', 'Zydus', 'tablet', '0.5 mg', '30 tablets', 30, 12, 'H', 'medicine', 22],
  ['Fludrocortisone (Florinef 0.1)', 'Fludrocortisone 0.1 mg', 'Samarth', 'tablet', '0.1 mg', '10 tablets', 10, 12, 'H1', 'medicine', 168, ['addison']],

  // ── Dermatology ─────────────────────────────────────────────────
  ['Betnovate-N Cream', 'Betamethasone + Neomycin', 'GSK', 'cream', '—', '20 g', 1, 12, 'H', 'medicine', 62],
  ['Soframycin Cream', 'Framycetin 1 %', 'Sanofi', 'cream', '1 %', '30 g', 1, 12, 'OTC', 'medicine', 78, ['antiseptic cream']],
  ['Neosporin Powder', 'Neomycin + Bacitracin + Polymyxin B', 'Pfizer', 'powder', '—', '10 g', 1, 12, 'H', 'medicine', 118],
  ['Silverex Ionic Cream', 'Silver Sulphadiazine 1 %', 'Ranbaxy', 'cream', '1 %', '25 g', 1, 12, 'H', 'medicine', 145, ['burn']],
  ['Quadriderm RF', 'Beclomethasone + Clotrimazole + Gentamicin', 'Merck', 'cream', '—', '15 g', 1, 12, 'H', 'medicine', 128],
  ['Permethrin (Permite 5%)', 'Permethrin 5 %', 'Curatio', 'cream', '5 %', '30 g', 1, 12, 'H', 'medicine', 195, ['scabies']],
  ['Ketoconazole Shampoo (Nizral)', 'Ketoconazole 2 %', 'Johnson & Johnson', 'lotion', '2 %', '100 ml', 1, 12, 'H', 'medicine', 385, ['dandruff']],
  ['Clop-G Ointment', 'Clobetasol + Gentamicin', 'Sun Pharma', 'ointment', '—', '15 g', 1, 12, 'H', 'medicine', 92],
  ['Isotretinoin (Sotret 20)', 'Isotretinoin 20 mg', 'Ranbaxy', 'capsule', '20 mg', '10 capsules', 10, 12, 'H', 'medicine', 285, ['acne']],
  ['Melalite Forte Cream', 'Hydroquinone 4 %', 'Abbott', 'cream', '4 %', '30 g', 1, 12, 'H', 'medicine', 285],
  ['Calamine Lotion', 'Calamine + Zinc Oxide', 'Various', 'lotion', '—', '100 ml', 1, 12, 'OTC', 'medicine', 88, ['rash', 'itching']],
  ['Povidone Iodine (Betadine 5%)', 'Povidone Iodine 5 %', 'Win-Medicare', 'ointment', '5 %', '15 g', 1, 12, 'OTC', 'medicine', 92, ['betadine', 'antiseptic']],

  // ── Eye / ear ───────────────────────────────────────────────────
  ['Moxicip Eye Drops', 'Moxifloxacin 0.5 %', 'Cipla', 'drops', '0.5 %', '5 ml', 1, 12, 'H', 'medicine', 92, ['eye drops']],
  ['Ciplox Eye/Ear Drops', 'Ciprofloxacin 0.3 %', 'Cipla', 'drops', '0.3 %', '10 ml', 1, 12, 'H', 'medicine', 22],
  ['Refresh Tears', 'Carboxymethylcellulose 0.5 %', 'Allergan', 'drops', '0.5 %', '10 ml', 1, 12, 'OTC', 'medicine', 165, ['dry eyes']],
  ['Systane Ultra', 'Polyethylene Glycol + Propylene Glycol', 'Alcon', 'drops', '—', '10 ml', 1, 12, 'OTC', 'medicine', 385, ['dry eyes']],
  ['Timolol (Glucomol 0.5%)', 'Timolol Maleate 0.5 %', 'Sunways', 'drops', '0.5 %', '5 ml', 1, 12, 'H', 'medicine', 92, ['glaucoma']],
  ['Latanoprost (Latoprost 0.005%)', 'Latanoprost 0.005 %', 'Ajanta', 'drops', '0.005 %', '2.5 ml', 1, 12, 'H', 'medicine', 385, ['glaucoma']],
  ['Otek-AC Ear Drops', 'Clotrimazole + Beclomethasone + Chloramphenicol', 'FDC', 'drops', '—', '5 ml', 1, 12, 'H', 'medicine', 95, ['ear drops']],
  ['Waxolve Ear Drops', 'Paradichlorobenzene + Turpentine Oil', 'Cipla', 'drops', '—', '10 ml', 1, 12, 'OTC', 'medicine', 78, ['ear wax']],

  // ── Gynaecology / urology ───────────────────────────────────────
  ['Unwanted 72', 'Levonorgestrel 1.5 mg', 'Mankind', 'tablet', '1.5 mg', '1 tablet', 1, 12, 'H', 'medicine', 110, ['emergency pill', 'i pill']],
  ['i-Pill', 'Levonorgestrel 1.5 mg', 'Piramal', 'tablet', '1.5 mg', '1 tablet', 1, 12, 'H', 'medicine', 110, ['emergency pill']],
  ['Mala-D', 'Levonorgestrel + Ethinylestradiol', 'HLL', 'tablet', '—', '21 tablets', 21, 12, 'H', 'medicine', 32, ['ocp']],
  ['Krimson 35', 'Cyproterone + Ethinylestradiol', 'Sun Pharma', 'tablet', '—', '21 tablets', 21, 12, 'H', 'medicine', 285, ['pcod']],
  ['Duphaston 10', 'Dydrogesterone 10 mg', 'Abbott', 'tablet', '10 mg', '10 tablets', 10, 12, 'H', 'medicine', 585],
  ['Susten 200', 'Natural Micronised Progesterone 200 mg', 'Sun Pharma', 'capsule', '200 mg', '10 capsules', 10, 12, 'H', 'medicine', 385],
  ['Regestrone 5', 'Norethisterone 5 mg', 'Cipla', 'tablet', '5 mg', '10 tablets', 10, 12, 'H', 'medicine', 88, ['periods delay']],
  ['Tranexamic Acid (Pause 500)', 'Tranexamic Acid 500 mg', 'Cipla', 'tablet', '500 mg', '10 tablets', 10, 12, 'H', 'medicine', 128, ['bleeding']],
  ['Urimax 0.4', 'Tamsulosin 0.4 mg', 'Cipla', 'capsule', '0.4 mg', '15 capsules', 15, 12, 'H', 'medicine', 285, ['prostate']],
  ['Dutasteride (Dutas 0.5)', 'Dutasteride 0.5 mg', 'Dr Reddys', 'capsule', '0.5 mg', '10 capsules', 10, 12, 'H', 'medicine', 285, ['prostate']],
  ['Sildenafil (Manforce 50)', 'Sildenafil Citrate 50 mg', 'Mankind', 'tablet', '50 mg', '4 tablets', 4, 12, 'H', 'medicine', 195],
  ['Ural Sachet', 'Disodium Hydrogen Citrate', 'Various', 'sachet', '—', '1 sachet', 1, 12, 'OTC', 'medicine', 18, ['burning urine']],

  // ── Vitamins, minerals, supplements ─────────────────────────────
  ['Zincovit', 'Multivitamin + Multimineral', 'Apex Labs', 'tablet', '—', '15 tablets', 15, 12, 'OTC', 'supplement', 110, ['multivitamin']],
  ['Becosules', 'Vitamin B-Complex + Vitamin C', 'Pfizer', 'capsule', '—', '20 capsules', 20, 12, 'OTC', 'supplement', 48, ['b complex']],
  ['Neurobion Forte', 'Vitamin B1 + B6 + B12', 'Merck', 'tablet', '—', '30 tablets', 30, 12, 'OTC', 'supplement', 42, ['b12']],
  ['Shelcal 500', 'Calcium Carbonate 500 mg + Vitamin D3', 'Torrent', 'tablet', '500 mg', '15 tablets', 15, 12, 'OTC', 'supplement', 118, ['calcium']],
  ['Uprise D3 60K', 'Cholecalciferol 60000 IU', 'Alkem', 'capsule', '60000 IU', '4 capsules', 4, 12, 'OTC', 'supplement', 128, ['vitamin d']],
  ['Livogen', 'Ferrous Fumarate + Folic Acid', 'Merck', 'tablet', '—', '30 tablets', 30, 12, 'OTC', 'supplement', 62, ['iron', 'haemoglobin']],
  ['Autrin', 'Iron + Folic Acid + B12', 'Pfizer', 'capsule', '—', '15 capsules', 15, 12, 'OTC', 'supplement', 92, ['iron']],
  ['Orofer XT', 'Ferrous Ascorbate + Folic Acid', 'Emcure', 'tablet', '—', '10 tablets', 10, 12, 'OTC', 'supplement', 128, ['iron']],
  ['Folvite 5', 'Folic Acid 5 mg', 'Pfizer', 'tablet', '5 mg', '45 tablets', 45, 12, 'OTC', 'supplement', 58],
  ['Limcee 500', 'Vitamin C 500 mg', 'Abbott', 'tablet', '500 mg', '15 tablets', 15, 12, 'OTC', 'supplement', 35, ['vitamin c']],
  ['Protinex Original', 'Protein Supplement', 'Danone', 'powder', '—', '400 g', 1, 18, 'OTC', 'supplement', 545, ['protein']],
  ['Ensure Powder', 'Balanced Nutrition Powder', 'Abbott', 'powder', '—', '400 g', 1, 18, 'OTC', 'supplement', 720],
  ['ORS Powder (Electral)', 'Oral Rehydration Salts', 'FDC', 'sachet', '—', '21.8 g', 1, 5, 'OTC', 'medicine', 22, ['ors', 'dehydration']],
  ['Cofsils Lozenges', 'Amylmetacresol + Dichlorobenzyl Alcohol', 'Cipla', 'other', '—', '10 lozenges', 10, 12, 'OTC', 'medicine', 42, ['throat']],

  // ── Ayurvedic / traditional ─────────────────────────────────────
  ['Himalaya Liv 52 DS', 'Herbal hepatoprotective', 'Himalaya', 'tablet', '—', '60 tablets', 60, 12, 'OTC', 'ayurvedic', 195, ['liver']],
  ['Dabur Chyawanprash', 'Amla-based herbal jam', 'Dabur', 'other', '—', '500 g', 1, 12, 'OTC', 'ayurvedic', 285],
  ['Himalaya Septilin', 'Herbal immunomodulator', 'Himalaya', 'tablet', '—', '60 tablets', 60, 12, 'OTC', 'ayurvedic', 185],
  ['Zandu Balm', 'Herbal analgesic balm', 'Emami', 'ointment', '—', '25 ml', 1, 12, 'OTC', 'ayurvedic', 85, ['balm', 'headache']],
  ['Hajmola', 'Digestive tablets', 'Dabur', 'tablet', '—', '120 tablets', 120, 12, 'OTC', 'ayurvedic', 75],

  // ── Counter / surgical / devices ────────────────────────────────
  ['Dettol Antiseptic Liquid', 'Chloroxylenol 4.8 %', 'Reckitt', 'lotion', '4.8 %', '250 ml', 1, 18, 'OTC', 'general', 165, ['dettol']],
  ['Savlon Antiseptic', 'Cetrimide + Chlorhexidine', 'ITC', 'lotion', '—', '200 ml', 1, 18, 'OTC', 'general', 135],
  ['Hansaplast Strips', 'Adhesive bandage', 'Beiersdorf', 'other', '—', '20 strips', 20, 12, 'OTC', 'surgical', 65, ['bandaid']],
  ['Cotton Roll 500 g', 'Absorbent cotton', 'Various', 'other', '—', '500 g', 1, 12, 'OTC', 'surgical', 185, ['cotton']],
  ['Surgical Face Mask', '3-ply mask', 'Various', 'other', '—', '50 masks', 50, 5, 'OTC', 'surgical', 145, ['mask']],
  ['Digital Thermometer', 'Electronic clinical thermometer', 'Dr Morepen', 'device', '—', '1 unit', 1, 12, 'OTC', 'device', 245, ['thermometer']],
  ['Accu-Chek Active Strips', 'Blood glucose test strips', 'Roche', 'device', '—', '50 strips', 1, 12, 'OTC', 'device', 1150, ['sugar strips']],
  ['Omron BP Monitor HEM-7120', 'Digital blood pressure monitor', 'Omron', 'device', '—', '1 unit', 1, 12, 'OTC', 'device', 1899, ['bp machine']],
  ['Pulse Oximeter PO-01', 'Fingertip SpO2 monitor', 'Dr Morepen', 'device', '—', '1 unit', 1, 12, 'OTC', 'device', 1299, ['oximeter']],
  ['Insulin Syringe (Dispovan U-40)', '1 ml insulin syringe', 'HMD', 'device', '—', '10 syringes', 10, 12, 'OTC', 'surgical', 95, ['syringe']],
];

/** Reference row flattened into the shape the fuzzy matcher understands. */
export interface MedicineRef {
  row: MedicineRow;
  name: string;
  composition: string;
  manufacturer: string;
  form: ProductForm;
  strength: string;
  packSize: string;
  unitsPerPack: number;
  gstRate: number;
  schedule: ScheduleType;
  category: ProductCategory;
  /** indicative pack MRP — always editable on the stock-entry form */
  mrp: number;
  aliases?: string[];
}

export const MEDICINE_REFS: MedicineRef[] = MEDICINE_REFERENCE.map((row) => ({
  row,
  name: row[0],
  composition: row[1],
  manufacturer: row[2],
  form: row[3],
  strength: row[4],
  packSize: row[5],
  unitsPerPack: row[6],
  gstRate: row[7],
  schedule: row[8],
  category: row[9],
  mrp: row[10],
  aliases: row[11],
}));

/** Total entries — surfaced in the UI so staff know how deep the list goes. */
export const MEDICINE_REFERENCE_COUNT = MEDICINE_REFS.length;
