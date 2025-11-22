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
    console.log('Adding inventory_deducted column to work_orders table...\n');
    
    const alterQuery = `
        ALTER TABLE work_orders 
        ADD COLUMN inventory_deducted BOOLEAN DEFAULT FALSE 
        COMMENT 'Tracks if inventory has been deducted for this work order'
        AFTER status
    `;
    
    db.query(alterQuery, (err) => {
        if (err) {
            if (err.message.includes('Duplicate column name')) {
                console.log('✓ Column already exists\n');
            } else {
                console.error('Error adding column:', err.message);
                db.end();
                process.exit(1);
            }
        } else {
            console.log('✅ Added inventory_deducted column successfully!\n');
        }
        
        console.log('✨ Work orders table updated!\n');
        db.end();
    });
});
