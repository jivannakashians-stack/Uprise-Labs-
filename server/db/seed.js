const { pool } = require('../src/db');

const products = [
  { slug: 'bpc-157', name: 'BPC-157', lot_number: 'UL-01', category: 'Recovery', size_label: '5mg', price_cents: 6999,
    description: 'Stable research compound, supplied with batch-specific COA. For in-vitro laboratory research only.' },
  { slug: 'tb-500', name: 'TB-500', lot_number: 'UL-02', category: 'Recovery', size_label: '5mg', price_cents: 7999,
    description: 'High-purity synthesis, HPLC-verified. Supplied for qualified research applications only.' },
  { slug: 'cjc-1295', name: 'CJC-1295', lot_number: 'UL-03', category: 'Growth', size_label: '5mg', price_cents: 7499,
    description: 'Manufactured under controlled lab conditions. Independent purity testing on every lot.' },
  { slug: 'ipamorelin', name: 'Ipamorelin', lot_number: 'UL-04', category: 'Growth', size_label: '5mg', price_cents: 5999,
    description: 'Consistent batch quality with full traceability from synthesis to shipment.' },
  { slug: 'ghk-cu', name: 'GHK-Cu', lot_number: 'UL-05', category: 'Longevity', size_label: '50mg', price_cents: 5499,
    description: 'Copper peptide complex, sealed and tested for research-grade purity standards.' },
  { slug: 'epithalon', name: 'Epithalon', lot_number: 'UL-06', category: 'Longevity', size_label: '10mg', price_cents: 8999,
    description: 'Synthesized to strict specifications with a published certificate of analysis.' },
];

async function seed() {
  for (const p of products) {
    await pool.query(
      `INSERT INTO products (slug, name, lot_number, category, size_label, description, price_cents)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name, lot_number = EXCLUDED.lot_number, category = EXCLUDED.category,
         size_label = EXCLUDED.size_label, description = EXCLUDED.description, price_cents = EXCLUDED.price_cents`,
      [p.slug, p.name, p.lot_number, p.category, p.size_label, p.description, p.price_cents]
    );
  }
  console.log(`Seeded ${products.length} products.`);
  await pool.end();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
