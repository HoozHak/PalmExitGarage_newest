const {pool,transaction}=require('./config/database');
const laborServices = [
    // Engine & Performance
    { labor_name: 'Oil Change & Filter', labor_cost_cents: 3999, category: 'Engine', description: 'Standard oil change with filter replacement', estimated_time_hours: 0.5 },
    { labor_name: 'Engine Diagnostic', labor_cost_cents: 8999, category: 'Engine', description: 'Computer diagnostic scan and inspection', estimated_time_hours: 1.0 },
    { labor_name: 'Spark Plug Replacement', labor_cost_cents: 12999, category: 'Engine', description: 'Replace spark plugs (4-cylinder)', estimated_time_hours: 1.5 },
    { labor_name: 'Air Filter Replacement', labor_cost_cents: 2999, category: 'Engine', description: 'Replace engine air filter', estimated_time_hours: 0.25 },
    { labor_name: 'Timing Belt Replacement', labor_cost_cents: 45999, category: 'Engine', description: 'Replace timing belt and tensioners', estimated_time_hours: 4.0 },
    { labor_name: 'Serpentine Belt Replacement', labor_cost_cents: 8999, category: 'Engine', description: 'Replace serpentine/drive belt', estimated_time_hours: 0.75 },
    
    // Brakes
    { labor_name: 'Front Brake Pad Replacement', labor_cost_cents: 14999, category: 'Brakes', description: 'Replace front brake pads and resurface rotors', estimated_time_hours: 1.5 },
    { labor_name: 'Rear Brake Pad Replacement', labor_cost_cents: 14999, category: 'Brakes', description: 'Replace rear brake pads and resurface rotors', estimated_time_hours: 1.5 },
    { labor_name: 'Brake Rotor Replacement', labor_cost_cents: 19999, category: 'Brakes', description: 'Replace brake rotors (front or rear)', estimated_time_hours: 2.0 },
    { labor_name: 'Brake Fluid Flush', labor_cost_cents: 8999, category: 'Brakes', description: 'Complete brake fluid flush and bleed', estimated_time_hours: 1.0 },
    { labor_name: 'Brake Inspection', labor_cost_cents: 2999, category: 'Brakes', description: 'Visual brake system inspection', estimated_time_hours: 0.5 },
    
    // Suspension & Steering
    { labor_name: 'Wheel Alignment', labor_cost_cents: 8999, category: 'Suspension', description: '4-wheel computerized alignment', estimated_time_hours: 1.0 },
    { labor_name: 'Shock Absorber Replacement', labor_cost_cents: 24999, category: 'Suspension', description: 'Replace shock absorbers (pair)', estimated_time_hours: 2.5 },
    { labor_name: 'Strut Replacement', labor_cost_cents: 34999, category: 'Suspension', description: 'Replace strut assembly (pair)', estimated_time_hours: 3.0 },
    { labor_name: 'Tire Rotation & Balance', labor_cost_cents: 4999, category: 'Suspension', description: 'Rotate tires and balance all wheels', estimated_time_hours: 0.75 },
    { labor_name: 'Tire Mount & Balance', labor_cost_cents: 2499, category: 'Suspension', description: 'Mount and balance single tire', estimated_time_hours: 0.25 },
    
    // Electrical
    { labor_name: 'Battery Replacement', labor_cost_cents: 4999, category: 'Electrical', description: 'Replace battery and test charging system', estimated_time_hours: 0.5 },
    { labor_name: 'Alternator Replacement', labor_cost_cents: 24999, category: 'Electrical', description: 'Replace alternator', estimated_time_hours: 2.0 },
    { labor_name: 'Starter Replacement', labor_cost_cents: 24999, category: 'Electrical', description: 'Replace starter motor', estimated_time_hours: 2.0 },
    { labor_name: 'Headlight Bulb Replacement', labor_cost_cents: 2999, category: 'Electrical', description: 'Replace headlight bulb', estimated_time_hours: 0.25 },
    
    // Cooling System
    { labor_name: 'Coolant Flush', labor_cost_cents: 9999, category: 'Cooling', description: 'Complete coolant system flush', estimated_time_hours: 1.0 },
    { labor_name: 'Radiator Replacement', labor_cost_cents: 34999, category: 'Cooling', description: 'Replace radiator', estimated_time_hours: 3.0 },
    { labor_name: 'Thermostat Replacement', labor_cost_cents: 14999, category: 'Cooling', description: 'Replace thermostat and housing', estimated_time_hours: 1.5 },
    { labor_name: 'Water Pump Replacement', labor_cost_cents: 29999, category: 'Cooling', description: 'Replace water pump', estimated_time_hours: 2.5 },
    
    // Transmission
    { labor_name: 'Transmission Fluid Service', labor_cost_cents: 14999, category: 'Transmission', description: 'Drain and refill transmission fluid', estimated_time_hours: 1.5 },
    { labor_name: 'Transmission Flush', labor_cost_cents: 19999, category: 'Transmission', description: 'Complete transmission flush', estimated_time_hours: 2.0 },
    { labor_name: 'Clutch Replacement', labor_cost_cents: 79999, category: 'Transmission', description: 'Replace clutch assembly', estimated_time_hours: 6.0 },
    
    // General Maintenance
    { labor_name: 'Safety Inspection', labor_cost_cents: 4999, category: 'Inspection', description: 'Multi-point safety inspection', estimated_time_hours: 0.5 },
    { labor_name: 'Pre-Purchase Inspection', labor_cost_cents: 12999, category: 'Inspection', description: 'Comprehensive pre-purchase vehicle inspection', estimated_time_hours: 1.5 },
    { labor_name: 'A/C Recharge', labor_cost_cents: 12999, category: 'HVAC', description: 'Recharge A/C system with refrigerant', estimated_time_hours: 1.0 },
    { labor_name: 'Wiper Blade Replacement', labor_cost_cents: 1999, category: 'Maintenance', description: 'Replace windshield wiper blades', estimated_time_hours: 0.25 }
];


async function seedLabor() {
    await transaction(async client => {
        for (const service of laborServices) {
            await client.query('INSERT INTO labor (labor_name,labor_cost_cents,category,description,estimated_time_hours) SELECT $1::varchar,$2::integer,$3::varchar,$4::text,$5::numeric WHERE NOT EXISTS (SELECT 1 FROM labor WHERE labor_name=$1::varchar)',[service.labor_name,service.labor_cost_cents,service.category,service.description,service.estimated_time_hours]);
        }
    });
    console.log('Labor catalog ready');
}
if (require.main === module) seedLabor().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>pool.end());
