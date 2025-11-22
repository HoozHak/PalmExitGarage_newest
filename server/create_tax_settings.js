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
    console.log('Creating tax_settings table...\n');
    
    const createTableQuery = `
        CREATE TABLE IF NOT EXISTS tax_settings (
            id INT PRIMARY KEY,
            tax_rate DECIMAL(6, 4) NOT NULL DEFAULT 0.0825,
            state VARCHAR(2) DEFAULT 'CA',
            description VARCHAR(255) DEFAULT 'California State Tax',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
    `;
    
    db.query(createTableQuery, (err) => {
        if (err) {
            console.error('Error creating table:', err.message);
            db.end();
            process.exit(1);
        }
        
        console.log('✅ tax_settings table created\n');
        
        // Insert default tax settings for California
        const insertQuery = `
            INSERT INTO tax_settings (id, tax_rate, state, description)
            VALUES (1, 0.0825, 'CA', 'California State Tax')
            ON DUPLICATE KEY UPDATE id = id
        `;
        
        db.query(insertQuery, (err) => {
            if (err) {
                console.error('Error inserting default settings:', err.message);
            } else {
                console.log('✅ Default tax settings added (8.25% CA tax)\n');
            }
            
            db.end();
        });
    });
});
