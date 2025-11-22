const mysql = require('mysql2');
const dbConfig = require('./config/database');

const db = mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbConfig.database
});

// Demo customers
const customers = [
    {
        first_name: 'Sarah',
        last_name: 'Johnson',
        email: 'sarah.johnson@email.com',
        phone: '(555) 234-5678',
        address: '123 Maple Street',
        city: 'Los Angeles',
        state: 'CA',
        zip_code: '90001'
    },
    {
        first_name: 'Michael',
        last_name: 'Rodriguez',
        email: 'mrodriguez@email.com',
        phone: '(555) 345-6789',
        address: '456 Oak Avenue',
        city: 'San Diego',
        state: 'CA',
        zip_code: '92101'
    },
    {
        first_name: 'Emily',
        last_name: 'Chen',
        email: 'emily.chen@email.com',
        phone: '(555) 456-7890',
        address: '789 Pine Road',
        city: 'San Francisco',
        state: 'CA',
        zip_code: '94102'
    },
    {
        first_name: 'David',
        last_name: 'Williams',
        email: 'dwilliams@email.com',
        phone: '(555) 567-8901',
        address: '321 Elm Boulevard',
        city: 'Sacramento',
        state: 'CA',
        zip_code: '95814'
    },
    {
        first_name: 'Jessica',
        last_name: 'Martinez',
        email: 'jmartinez@email.com',
        phone: '(555) 678-9012',
        address: '654 Birch Lane',
        city: 'Fresno',
        state: 'CA',
        zip_code: '93721'
    }
];

// Demo vehicles (will be linked to customers)
const vehicles = [
    { year: 2018, make: 'Honda', model: 'Accord', vin: '1HGCV1F3XJA123456', license_plate: '7ABC123', color: 'Silver', mileage: 45000 },
    { year: 2020, make: 'Toyota', model: 'Camry', vin: '4T1B11HK5LU234567', license_plate: '8DEF456', color: 'Blue', mileage: 28000 },
    { year: 2015, make: 'Ford', model: 'F-150', vin: '1FTFW1EF9FFC34567', license_plate: '9GHI789', color: 'Black', mileage: 67000 },
    { year: 2019, make: 'Honda', model: 'CR-V', vin: '2HKRW2H85KH345678', license_plate: '5JKL012', color: 'White', mileage: 38000 },
    { year: 2012, make: 'Honda', model: 'Crosstour', vin: '5J6TF2H53CL456789', license_plate: '6MNO345', color: 'Gray', mileage: 92000 },
    { year: 2021, make: 'Tesla', model: 'Model 3', vin: '5YJ3E1EA9MF567890', license_plate: '4PQR678', color: 'Red', mileage: 15000 },
    { year: 2017, make: 'Chevrolet', model: 'Silverado', vin: '3GCUKREC9HG678901', license_plate: '3STU901', color: 'White', mileage: 54000 }
];

// Demo work orders with parts and labor
const workOrderTemplates = [
    {
        status: 'completed',  // Database uses lowercase ENUM values
        notes: 'Regular maintenance - oil change and tire rotation',
        parts: [
            { part_name: 'Oil Filter', quantity: 1 },
            { part_name: 'Engine Oil', quantity: 5 }
        ],
        labor: [
            { labor_name: 'Oil Change & Filter', quantity: 1 },
            { labor_name: 'Tire Rotation & Balance', quantity: 1 }
        ]
    },
    {
        status: 'in_progress',
        notes: 'Brake service - front pads and rotors replacement',
        parts: [
            { part_name: 'Brake Pad', quantity: 2 },
            { part_name: 'Brake Rotor', quantity: 2 }
        ],
        labor: [
            { labor_name: 'Front Brake Pad Replacement', quantity: 1 },
            { labor_name: 'Brake Rotor Replacement', quantity: 1 }
        ]
    },
    {
        status: 'approved',
        notes: 'Engine diagnostic and spark plug replacement',
        parts: [
            { part_name: 'Spark Plug', quantity: 4 }
        ],
        labor: [
            { labor_name: 'Engine Diagnostic', quantity: 1 },
            { labor_name: 'Spark Plug Replacement', quantity: 1 }
        ]
    },
    {
        status: 'estimate',
        notes: 'Estimate for timing belt replacement',
        parts: [
            { part_name: 'Timing Belt', quantity: 1 }
        ],
        labor: [
            { labor_name: 'Timing Belt Replacement', quantity: 1 }
        ]
    },
    {
        status: 'completed',
        notes: 'Battery replacement and alternator check',
        parts: [
            { part_name: 'Battery', quantity: 1 }
        ],
        labor: [
            { labor_name: 'Battery Replacement', quantity: 1 },
            { labor_name: 'Alternator Replacement', quantity: 0.5 }
        ]
    }
];

db.connect(async (err) => {
    if (err) {
        console.error('Connection failed:', err.message);
        process.exit(1);
    }
    
    console.log('✅ Connected to MySQL database\n');
    console.log('🎭 Seeding demo data for presentation...\n');
    console.log('═══════════════════════════════════════════════════════════════\n');
    
    try {
        // Insert customers and get their IDs
        const customerIds = [];
        for (const customer of customers) {
            const result = await new Promise((resolve, reject) => {
                const query = 'INSERT INTO customers (first_name, last_name, email, phone, address, city, state, zip_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
                db.query(query, [customer.first_name, customer.last_name, customer.email, customer.phone, customer.address, customer.city, customer.state, customer.zip_code], (err, result) => {
                    if (err) reject(err);
                    else resolve(result);
                });
            });
            customerIds.push(result.insertId);
            console.log(`✓ Added customer: ${customer.first_name} ${customer.last_name}`);
        }
        
        console.log(`\n✅ Added ${customers.length} customers\n`);
        
        // Insert vehicles (1-2 per customer)
        const vehicleIds = [];
        let vehicleIndex = 0;
        for (let i = 0; i < customerIds.length; i++) {
            const customerId = customerIds[i];
            const numVehicles = i === 2 ? 2 : 1; // Give customer 3 two vehicles
            
            for (let j = 0; j < numVehicles && vehicleIndex < vehicles.length; j++) {
                const vehicle = vehicles[vehicleIndex];
                const result = await new Promise((resolve, reject) => {
                    const query = 'INSERT INTO vehicles (customer_id, year, make, model, vin, license_plate, color, mileage) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
                    db.query(query, [customerId, vehicle.year, vehicle.make, vehicle.model, vehicle.vin, vehicle.license_plate, vehicle.color, vehicle.mileage], (err, result) => {
                        if (err) reject(err);
                        else resolve(result);
                    });
                });
                vehicleIds.push({ id: result.insertId, customerId: customerId });
                console.log(`✓ Added vehicle: ${vehicle.year} ${vehicle.make} ${vehicle.model} (Customer: ${customers[i].first_name} ${customers[i].last_name})`);
                vehicleIndex++;
            }
        }
        
        console.log(`\n✅ Added ${vehicleIds.length} vehicles\n`);
        
        // Get all parts and labor for work orders
        const allParts = await new Promise((resolve, reject) => {
            db.query('SELECT part_id, brand, item, cost_charged_cents FROM parts', (err, results) => {
                if (err) reject(err);
                else resolve(results);
            });
        });
        
        const allLabor = await new Promise((resolve, reject) => {
            db.query('SELECT labor_id, labor_name, labor_cost_cents FROM labor', (err, results) => {
                if (err) reject(err);
                else resolve(results);
            });
        });
        
        // Create work orders
        let workOrderCount = 0;
        for (let i = 0; i < vehicleIds.length && i < workOrderTemplates.length; i++) {
            const vehicle = vehicleIds[i];
            const template = workOrderTemplates[i];
            
            // Find matching parts
            const workOrderParts = [];
            for (const partTemplate of template.parts) {
                const part = allParts.find(p => p.item.toLowerCase().includes(partTemplate.part_name.toLowerCase()));
                if (part) {
                    workOrderParts.push({
                        part_id: part.part_id,
                        quantity: partTemplate.quantity,
                        cost_cents: part.cost_charged_cents
                    });
                }
            }
            
            // Find matching labor
            const workOrderLabor = [];
            for (const laborTemplate of template.labor) {
                const labor = allLabor.find(l => l.labor_name.toLowerCase().includes(laborTemplate.labor_name.toLowerCase()));
                if (labor) {
                    workOrderLabor.push({
                        labor_id: labor.labor_id,
                        quantity: laborTemplate.quantity,
                        cost_cents: labor.labor_cost_cents
                    });
                }
            }
            
            // Calculate totals
            const subtotal_cents = 
                workOrderParts.reduce((sum, p) => sum + (p.cost_cents * p.quantity), 0) +
                workOrderLabor.reduce((sum, l) => sum + (l.cost_cents * l.quantity), 0);
            const tax_cents = Math.round(subtotal_cents * 0.0825);
            const total_cents = subtotal_cents + tax_cents;
            
            // Insert work order
            const woResult = await new Promise((resolve, reject) => {
                const query = 'INSERT INTO work_orders (customer_id, vehicle_id, status, subtotal_cents, tax_cents, total_cents, tax_rate, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
                db.query(query, [vehicle.customerId, vehicle.id, template.status, subtotal_cents, tax_cents, total_cents, 0.0825, template.notes], (err, result) => {
                    if (err) reject(err);
                    else resolve(result);
                });
            });
            
            const workOrderId = woResult.insertId;
            
            // Insert parts
            for (const part of workOrderParts) {
                await new Promise((resolve, reject) => {
                    const query = 'INSERT INTO work_order_parts (work_order_id, part_id, quantity, cost_cents) VALUES (?, ?, ?, ?)';
                    db.query(query, [workOrderId, part.part_id, part.quantity, part.cost_cents], (err) => {
                        if (err) reject(err);
                        else resolve();
                    });
                });
            }
            
            // Insert labor
            for (const labor of workOrderLabor) {
                await new Promise((resolve, reject) => {
                    const query = 'INSERT INTO work_order_labor (work_order_id, labor_id, quantity, cost_cents) VALUES (?, ?, ?, ?)';
                    db.query(query, [workOrderId, labor.labor_id, labor.quantity, labor.cost_cents], (err) => {
                        if (err) reject(err);
                        else resolve();
                    });
                });
            }
            
            console.log(`✓ Created work order #${workOrderId} (${template.status}): ${template.notes.substring(0, 50)}...`);
            workOrderCount++;
        }
        
        console.log(`\n✅ Added ${workOrderCount} work orders\n`);
        console.log('═══════════════════════════════════════════════════════════════');
        console.log('\n🎉 Demo Data Seeding Complete!\n');
        console.log('📊 Summary:');
        console.log(`   • Customers: ${customers.length}`);
        console.log(`   • Vehicles: ${vehicleIds.length}`);
        console.log(`   • Work Orders: ${workOrderCount}`);
        console.log('   • Statuses: Estimate, Approved, In Progress, Completed');
        console.log('\n✨ Your database is ready for the presentation!\n');
        
    } catch (error) {
        console.error('\n❌ Error seeding demo data:', error);
    } finally {
        db.end();
    }
});
