const { pool } = require('../src/db');

const products = [
  { slug: 'bpc-157', name: 'BPC-157', lot_number: 'UL-01', category: 'Recovery',
    description: 'Stable research compound, supplied with batch-specific COA. For in-vitro laboratory research only.',
    variants: [ { mg_label: '5mg', price_cents: 6999 }, { mg_label: '10mg', price_cents: 11999 } ] },
  { slug: 'tb-500', name: 'TB-500', lot_number: 'UL-02', category: 'Recovery',
    description: 'High-purity synthesis, HPLC-verified. Supplied for qualified research applications only.',
    variants: [ { mg_label: '5mg', price_cents: 7999 }, { mg_label: '10mg', price_cents: 13999 } ] },
  { slug: 'cjc-1295', name: 'CJC-1295', lot_number: 'UL-03', category: 'Growth',
    description: 'Manufactured under controlled lab conditions. Independent purity testing on every lot.',
    variants: [ { mg_label: '5mg', price_cents: 7499 }, { mg_label: '10mg', price_cents: 12999 } ] },
  { slug: 'ipamorelin', name: 'Ipamorelin', lot_number: 'UL-04', category: 'Growth',
    description: 'Consistent batch quality with full traceability from synthesis to shipment.',
    variants: [ { mg_label: '5mg', price_cents: 5999 }, { mg_label: '10mg', price_cents: 9999 } ] },
  { slug: 'ghk-cu', name: 'GHK-Cu', lot_number: 'UL-05', category: 'Longevity',
    description: 'Copper peptide complex, sealed and tested for research-grade purity standards.',
    variants: [ { mg_label: '50mg', price_cents: 5499 }, { mg_label: '100mg', price_cents: 9499 } ] },
  { slug: 'epithalon', name: 'Epithalon', lot_number: 'UL-06', category: 'Longevity',
    description: 'Synthesized to strict specifications with a published certificate of analysis.',
    variants: [ { mg_label: '10mg', price_cents: 8999 }, { mg_label: '20mg', price_cents: 15499 } ] },
];

async function seed() {
  for (const p of products) {
    const { rows } = await pool.query(
      `INSERT INTO products (slug, name, lot_number, category, description)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name, lot_number = EXCLUDED.lot_number, category = EXCLUDED.category,
         description = EXCLUDED.description
       RETURNING id`,
      [p.slug, p.name, p.lot_number, p.category, p.description]
    );
    const productId = rows[0].id;

    for (let i = 0; i < p.variants.length; i++) {
      const v = p.variants[i];
      const sku = `${p.lot_number}-${v.mg_label.toUpperCase()}`;
      await pool.query(
        `INSERT INTO product_variants (product_id, sku, mg_label, price_cents, sort_order)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (sku) DO UPDATE SET
           mg_label = EXCLUDED.mg_label, price_cents = EXCLUDED.price_cents, sort_order = EXCLUDED.sort_order`,
        [productId, sku, v.mg_label, v.price_cents, i]
      );
    }
  }
  console.log(`Seeded ${products.length} products with variants.`);
  await pool.end();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
