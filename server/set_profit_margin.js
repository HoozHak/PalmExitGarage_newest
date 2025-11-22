const mysql = require('mysql2');
const dbConfig = require('./config/database');

const db = mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database
});

db.connect((err) => {
    if (err) {
        console.error('Connection failed:', err.message);
        process.exit(1);
    }
    
    console.log('Connected to database\n');
    console.log('Setting 7% profit margin on all parts...\n');
    
    // Update all parts:
    // - cost_charged_cents (retail) = cost_cents (keep current price as retail)
    // - cost_paid_cents (wholesale) = 93% of retail (to give 7% profit margin)
    // - profit_cents = 7% of retail
    const updateQuery = `
        UPDATE parts 
        SET cost_charged_cents = cost_cents,
            cost_paid_cents = ROUND(cost_cents * 0.93),
            profit_cents = ROUND(cost_cents * 0.07)
    `;
    
    db.query(updateQuery, (err, result) => {
        if (err) {
            console.error('Error updating parts:', err.message);
            db.end();
            process.exit(1);
        }
        
        console.log(`✅ Updated ${result.affectedRows} parts with 7% profit margin\n`);
        
        // Show sample of updated parts
        const sampleQuery = `
            SELECT brand, item, 
                   cost_paid_cents / 100 as wholesale_price,
                   cost_charged_cents / 100 as retail_price,
                   profit_cents / 100 as profit,
                   ROUND((profit_cents / cost_charged_cents) * 100, 2) as profit_margin_pct
            FROM parts
            LIMIT 5
        `;
        
        db.query(sampleQuery, (err, results) => {
            if (err) {
                console.error('Error fetching sample:', err.message);
            } else {
                console.log('Sample of updated parts:');
                console.log('═════════════════════════════════════════════════════════════');
                results.forEach(part => {
                    console.log(`${part.brand} ${part.item}`);
                    console.log(`  Wholesale: $${Number(part.wholesale_price).toFixed(2)}`);
                    console.log(`  Retail:    $${Number(part.retail_price).toFixed(2)}`);
                    console.log(`  Profit:    $${Number(part.profit).toFixed(2)} (${part.profit_margin_pct}%)`);
                    console.log('');
                });
            }
            
            db.end();
        });
    });
});
