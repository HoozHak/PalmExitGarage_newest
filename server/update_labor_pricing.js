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
    
    console.log('✅ Connected to MySQL database\n');
    console.log('💰 Updating labor costs to $100/hr...\n');
    console.log('═══════════════════════════════════════════════════════════════\n');
    
    // Formula: labor_cost_cents = estimated_time_hours * 100 ($/hr) * 100 (to convert to cents)
    const updateQuery = `
        UPDATE labor 
        SET labor_cost_cents = ROUND(estimated_time_hours * 10000)
    `;
    
    db.query(updateQuery, (err, result) => {
        if (err) {
            console.error('Error updating labor costs:', err.message);
            db.end();
            process.exit(1);
        }
        
        console.log(`✅ Updated ${result.affectedRows} labor services\n`);
        
        // Show updated services
        const selectQuery = `
            SELECT labor_name, 
                   estimated_time_hours as hours,
                   labor_cost_cents / 100 as cost,
                   category
            FROM labor
            ORDER BY category, labor_name
        `;
        
        db.query(selectQuery, (err, results) => {
            if (err) {
                console.error('Error fetching updated services:', err.message);
            } else {
                console.log('📋 Updated Labor Services ($100/hr):');
                console.log('═══════════════════════════════════════════════════════════════\n');
                
                let currentCategory = '';
                results.forEach(service => {
                    if (service.category !== currentCategory) {
                        if (currentCategory !== '') console.log('');
                        console.log(`${service.category}:`);
                        currentCategory = service.category;
                    }
                    console.log(`  ${service.labor_name}`);
                    console.log(`    ${Number(service.hours).toFixed(2)} hrs × $100/hr = $${Number(service.cost).toFixed(2)}`);
                });
                
                console.log('\n═══════════════════════════════════════════════════════════════');
                console.log('\n✨ All labor services now priced at $100/hr!\n');
            }
            
            db.end();
        });
    });
});
