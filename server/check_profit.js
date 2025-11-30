const mysql = require('mysql2');
const dbConfig = require('./config/database');

const db = mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database
});

const query = `
    SELECT 
        p.brand, 
        p.item,
        p.cost_paid_cents,
        p.cost_charged_cents,
        p.cost_cents,
        wop.cost_cents as wop_cost,
        wop.quantity,
        (wop.cost_cents - COALESCE(p.cost_paid_cents, p.cost_cents)) * wop.quantity as profit,
        wop.cost_cents * wop.quantity as revenue,
        COALESCE(p.cost_paid_cents, p.cost_cents) * wop.quantity as cost
    FROM work_order_parts wop
    JOIN parts p ON wop.part_id = p.part_id
    JOIN work_orders wo ON wop.work_order_id = wo.work_order_id
    WHERE wo.status = 'approved'
    LIMIT 5
`;

db.query(query, (err, results) => {
    if (err) {
        console.error(err);
        process.exit(1);
    }
    
    console.log('\nProfit Calculation Analysis:\n');
    console.log('=' .repeat(120));
    
    results.forEach(row => {
        console.log(`\n${row.brand} ${row.item} (Qty: ${row.quantity})`);
        console.log(`  Parts Table:`);
        console.log(`    - cost_paid_cents (wholesale): ${row.cost_paid_cents}`);
        console.log(`    - cost_charged_cents (retail): ${row.cost_charged_cents}`);
        console.log(`    - cost_cents (legacy/retail): ${row.cost_cents}`);
        console.log(`  Work Order:`);
        console.log(`    - wop.cost_cents (charged): ${row.wop_cost}`);
        console.log(`  Calculation:`);
        console.log(`    - Revenue: $${(row.revenue / 100).toFixed(2)}`);
        console.log(`    - Cost: $${(row.cost / 100).toFixed(2)}`);
        console.log(`    - Profit: $${(row.profit / 100).toFixed(2)}`);
    });
    
    console.log('\n' + '='.repeat(120));
    
    db.end();
});
