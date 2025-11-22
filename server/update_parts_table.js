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
    
    console.log('Connected to database');
    
    // Add new columns to parts table
    const alterQueries = [
        `ALTER TABLE parts 
         ADD COLUMN cost_paid_cents INT DEFAULT 0 COMMENT 'Wholesale cost' AFTER cost_cents`,
        
        `ALTER TABLE parts 
         ADD COLUMN cost_charged_cents INT DEFAULT 0 COMMENT 'Retail cost' AFTER cost_paid_cents`,
        
        `ALTER TABLE parts 
         ADD COLUMN profit_cents INT DEFAULT 0 COMMENT 'Profit margin' AFTER cost_charged_cents`,
        
        `ALTER TABLE parts 
         ADD COLUMN quantity_on_hand INT DEFAULT 0 COMMENT 'Inventory count' AFTER profit_cents`
    ];
    
    let completed = 0;
    
    alterQueries.forEach((query, index) => {
        db.query(query, (err) => {
            if (err && !err.message.includes('Duplicate column name')) {
                console.error(`Error on query ${index + 1}:`, err.message);
            } else {
                console.log(`✓ Column ${index + 1} processed`);
            }
            
            completed++;
            if (completed === alterQueries.length) {
                // Update existing parts to have proper values
                const updateQuery = `
                    UPDATE parts 
                    SET cost_paid_cents = cost_cents,
                        cost_charged_cents = cost_cents,
                        profit_cents = 0,
                        quantity_on_hand = 100
                    WHERE cost_paid_cents = 0
                `;
                
                db.query(updateQuery, (err, result) => {
                    if (err) {
                        console.error('Error updating existing parts:', err.message);
                    } else {
                        console.log(`✓ Updated ${result.affectedRows} existing parts with default values`);
                    }
                    
                    console.log('\n✅ Parts table updated successfully!');
                    db.end();
                });
            }
        });
    });
});
