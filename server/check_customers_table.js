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
        console.error('Database connection failed:', err.message);
        return;
    }
    console.log('Connected to MySQL database');
    
    // Check table structure
    db.query('DESCRIBE customers', (err, results) => {
        if (err) {
            console.error('Error describing table:', err);
            db.end();
            return;
        }
        console.log('\nCustomers table structure:');
        console.table(results);
        
        // Check if there's any data
        db.query('SELECT COUNT(*) as count FROM customers', (err, results) => {
            if (err) {
                console.error('Error counting customers:', err);
            } else {
                console.log(`\nTotal customers: ${results[0].count}`);
            }
            db.end();
        });
    });
});
