const mysql = require('mysql2');

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Icanttellyou1',
    database: 'palmexitgarage',
    port: 3306
});

db.connect((err) => {
    if (err) {
        console.error('Database connection error:', err);
        process.exit(1);
    }
    
    console.log('Connected to database');
    
    // Create a work order in estimate status
    const query = `
        INSERT INTO work_orders 
        (customer_id, vehicle_id, status, total_cents, created_at, inventory_deducted)
        VALUES 
        (1, 1, 'estimate', 10000, NOW(), false)
    `;
    
    db.query(query, (err, result) => {
        if (err) {
            console.error('Error creating test work order:', err);
            db.end();
            process.exit(1);
        }
        
        console.log(`✅ Created test work order #${result.insertId} with status 'estimate'`);
        console.log('Try changing this work order directly to Started or Complete - you should see the validation alert.');
        
        db.end();
    });
});
