const mysql = require('mysql2');
const dbConfig = require('./config/database');

// Connect without specifying database
const connection = mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password
});

connection.connect((err) => {
    if (err) {
        console.error('Connection failed:', err.message);
        process.exit(1);
    }
    
    console.log('Connected to MySQL server');
    
    // Create database
    connection.query(`CREATE DATABASE IF NOT EXISTS ${dbConfig.database}`, (err) => {
        if (err) {
            console.error('Error creating database:', err.message);
            connection.end();
            process.exit(1);
        }
        
        console.log(`Database '${dbConfig.database}' created successfully!`);
        connection.end();
    });
});
