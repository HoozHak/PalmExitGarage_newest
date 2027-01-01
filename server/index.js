const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('./config/database');
const { migrate } = require('./migrate');
const privateShopAccess = require('./utils/privateShopAccess');
const paperwork = require('./services/paperwork');
const automatic = require('./services/automaticEmail');
const emailService = require('./services/emailService');
require('dotenv').config();

const app = express();
const port = Number(process.env.PORT || 5000);
app.set('trust proxy', 1);
app.get(['/health', '/api/health'], require('./services/health'));
app.use(privateShopAccess);
app.use(express.json({ limit: '2mb' }));
app.use('/api/schedule', require('./services/schedule'));
app.get('/api', (req, res) => res.json({ message: 'DH MotorWorks API' }));

// ===== CUSTOMERS =====
// Get all customers
app.get('/api/customers', (req, res) => {
    const query = 'SELECT * FROM customers ORDER BY last_name, first_name';
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Get recent customers with profile changes
app.get('/api/customers/recent/updated', (req, res) => {
    const query = `
        SELECT customer_id, first_name, last_name, phone, email, city, state, updated_at 
        FROM customers 
        ORDER BY updated_at DESC 
        LIMIT 5
    `;
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

app.get('/api/customers/search', (req, res) => {
    const { query } = req.query;
    if (!query || query.length < 2) {
        res.json([]);
        return;
    }
    
    const searchQuery = `
        SELECT customer_id, first_name, last_name, phone, email 
        FROM customers 
        WHERE first_name ILIKE $1 OR last_name ILIKE $2 OR phone ILIKE $3 OR email ILIKE $4
        ORDER BY last_name, first_name 
        LIMIT 20
    `;
    
    const searchTerm = `%${query}%`;
    db.query(searchQuery, [searchTerm, searchTerm, searchTerm, searchTerm], (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Search parts

// Get single customer
app.get('/api/customers/:id', (req, res) => {
    const query = 'SELECT * FROM customers WHERE customer_id = $1';
    db.query(query, [req.params.id], (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (results.length === 0) {
            res.status(404).json({ error: 'Customer not found' });
            return;
        }
        res.json(results[0]);
    });
});

// Add new customer
app.post('/api/customers', (req, res) => {
    const { first_name, last_name, email, phone, address, city, state, zip_code } = req.body;
    
    // Server-side validation
    if (!first_name || !first_name.trim()) {
        res.status(400).json({ error: 'First name is required' });
        return;
    }
    if (!last_name || !last_name.trim()) {
        res.status(400).json({ error: 'Last name is required' });
        return;
    }
    if (!email || !email.trim()) {
        res.status(400).json({ error: 'Email address is required' });
        return;
    }
    if (!phone || !phone.trim()) {
        res.status(400).json({ error: 'Phone number is required' });
        return;
    }
    
    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
        res.status(400).json({ error: 'Invalid email format' });
        return;
    }
    
    const query = 'INSERT INTO customers (first_name, last_name, email, phone, address, city, state, zip_code) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING customer_id';
    
    db.query(query, [first_name.trim(), last_name.trim(), email.trim(), phone.trim(), address?.trim(), city?.trim(), state?.trim(), zip_code?.trim()], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json({ message: 'Customer added successfully', customer_id: result.insertId });
    });
});

// ===== VEHICLES =====
// Get all vehicles
app.get('/api/vehicles', (req, res) => {
    const query = `
        SELECT v.*, CONCAT(c.first_name, ' ', c.last_name) as customer_name 
        FROM vehicles v 
        JOIN customers c ON v.customer_id = c.customer_id 
        ORDER BY c.last_name, v.year DESC
    `;
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Get vehicles by customer
app.get('/api/customers/:customerId/vehicles', (req, res) => {
    const query = 'SELECT * FROM vehicles WHERE customer_id = $1 ORDER BY year DESC';
    db.query(query, [req.params.customerId], (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Add new vehicle
app.post('/api/vehicles', (req, res) => {
    const { customer_id, year, make, model, vin, license_plate, color, mileage, engine_size, transmission, notes } = req.body;
    const query = 'INSERT INTO vehicles (customer_id, year, make, model, vin, license_plate, color, mileage, engine_size, transmission, notes) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING vehicle_id';
    
    db.query(query, [customer_id, year, make, model, vin, license_plate, color, mileage, engine_size, transmission, notes], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json({ message: 'Vehicle added successfully', vehicle_id: result.insertId });
    });
});

// ===== PARTS =====
require('./catalog/routes')(app);

// ===== LABOR =====
// Get all labor items
app.get('/api/labor', (req, res) => {
    const query = 'SELECT * FROM labor ORDER BY category, labor_name';
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Add new labor item
app.post('/api/labor', (req, res) => {
    const { labor_name, labor_cost_cents, category, description, estimated_time_hours } = req.body;
    const query = 'INSERT INTO labor (labor_name, labor_cost_cents, category, description, estimated_time_hours) VALUES ($1, $2, $3, $4, $5) RETURNING labor_id';
    
    db.query(query, [labor_name, labor_cost_cents, category, description, estimated_time_hours], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json({ message: 'Labor item added successfully', labor_id: result.insertId });
    });
});

// Update labor item
app.put('/api/labor/:id', (req, res) => {
    const { labor_name, labor_cost_cents, category, description, estimated_time_hours } = req.body;
    const query = 'UPDATE labor SET labor_name = $1, labor_cost_cents = $2, category = $3, description = $4, estimated_time_hours = $5 WHERE labor_id = $6';
    
    db.query(query, [labor_name, labor_cost_cents, category, description, estimated_time_hours, req.params.id], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (result.affectedRows === 0) {
            res.status(404).json({ error: 'Labor item not found' });
            return;
        }
        res.json({ message: 'Labor item updated successfully' });
    });
});

// Delete labor item
app.delete('/api/labor/:id', (req, res) => {
    const query = 'DELETE FROM labor WHERE labor_id = $1';
    
    db.query(query, [req.params.id], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (result.affectedRows === 0) {
            res.status(404).json({ error: 'Labor item not found' });
            return;
        }
        res.json({ message: 'Labor item deleted successfully' });
    });
});

// ===== VEHICLE REFERENCE =====
// Get vehicle makes
app.get('/api/vehicle-reference/makes', (req, res) => {
    const query = 'SELECT DISTINCT make FROM vehicle_reference ORDER BY make';
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results.map(row => row.make));
    });
});

// Get vehicle models by make
app.get('/api/vehicle-reference/models/:make', (req, res) => {
    const query = 'SELECT DISTINCT model FROM vehicle_reference WHERE make = $1 ORDER BY model';
    db.query(query, [req.params.make], (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results.map(row => row.model));
    });
});

// Get vehicle years by make and model
app.get('/api/vehicle-reference/years/:make/:model', (req, res) => {
    const query = 'SELECT DISTINCT year FROM vehicle_reference WHERE make = $1 AND model = $2 ORDER BY year DESC';
    db.query(query, [req.params.make, req.params.model], (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results.map(row => row.year));
    });
});

// Search vehicle reference with auto-complete
app.get('/api/vehicle-reference/search', (req, res) => {
    const { query } = req.query;
    if (!query || query.length < 2) {
        res.json([]);
        return;
    }
    
    const searchQuery = `
        SELECT DISTINCT make, model, year 
        FROM vehicle_reference 
        WHERE make ILIKE $1 OR model ILIKE $2
        ORDER BY make, model, year DESC 
        LIMIT 20
    `;
    
    const searchTerm = `%${query}%`;
    db.query(searchQuery, [searchTerm, searchTerm], (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Get all vehicle reference data
app.get('/api/vehicle-reference', (req, res) => {
    const query = 'SELECT * FROM vehicle_reference ORDER BY make, model, year DESC';
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Add vehicle reference entry
app.post('/api/vehicle-reference', (req, res) => {
    const { year, make, model } = req.body;
    const query = 'INSERT INTO vehicle_reference (year, make, model) VALUES ($1, $2, $3) ON CONFLICT (make, model, year) DO UPDATE SET make = EXCLUDED.make RETURNING id';
    
    db.query(query, [year, make, model], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json({ message: 'Vehicle reference added successfully', id: result.insertId });
    });
});

// Update vehicle reference entry
app.put('/api/vehicle-reference/:id', (req, res) => {
    const { year, make, model } = req.body;
    const query = 'UPDATE vehicle_reference SET year = $1, make = $2, model = $3 WHERE id = $4';
    
    db.query(query, [year, make, model, req.params.id], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (result.affectedRows === 0) {
            res.status(404).json({ error: 'Vehicle reference not found' });
            return;
        }
        res.json({ message: 'Vehicle reference updated successfully' });
    });
});

// Delete vehicle reference entry
app.delete('/api/vehicle-reference/:id', (req, res) => {
    const query = 'DELETE FROM vehicle_reference WHERE id = $1';
    
    db.query(query, [req.params.id], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (result.affectedRows === 0) {
            res.status(404).json({ error: 'Vehicle reference not found' });
            return;
        }
        res.json({ message: 'Vehicle reference deleted successfully' });
    });
});

// ===== SEARCH ENDPOINTS =====
// Search customers
app.get('/api/parts/search', (req, res) => {
    const { query } = req.query;
    if (!query || query.length < 2) {
        res.json([]);
        return;
    }
    
    const searchQuery = `
        SELECT part_id, brand, item, part_number, cost_cents, category, in_stock 
        FROM parts 
        WHERE brand ILIKE $1 OR item ILIKE $2 OR part_number ILIKE $3 OR category ILIKE $4
        ORDER BY brand, item 
        LIMIT 20
    `;
    
    const searchTerm = `%${query}%`;
    db.query(searchQuery, [searchTerm, searchTerm, searchTerm, searchTerm], (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        res.json(results);
    });
});

// Update customer
app.put('/api/customers/:id', (req, res) => {
    const { first_name, last_name, email, phone, address, city, state, zip_code } = req.body;
    
    // Server-side validation
    if (!first_name || !first_name.trim()) {
        res.status(400).json({ error: 'First name is required' });
        return;
    }
    if (!last_name || !last_name.trim()) {
        res.status(400).json({ error: 'Last name is required' });
        return;
    }
    if (!email || !email.trim()) {
        res.status(400).json({ error: 'Email address is required' });
        return;
    }
    if (!phone || !phone.trim()) {
        res.status(400).json({ error: 'Phone number is required' });
        return;
    }
    
    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
        res.status(400).json({ error: 'Invalid email format' });
        return;
    }
    
    const query = 'UPDATE customers SET first_name = $1, last_name = $2, email = $3, phone = $4, address = $5, city = $6, state = $7, zip_code = $8 WHERE customer_id = $9';
    
    db.query(query, [first_name.trim(), last_name.trim(), email.trim(), phone.trim(), address?.trim(), city?.trim(), state?.trim(), zip_code?.trim(), req.params.id], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (result.affectedRows === 0) {
            res.status(404).json({ error: 'Customer not found' });
            return;
        }
        res.json({ message: 'Customer updated successfully' });
    });
});

// Delete customer (with cascade delete of vehicles and work orders)
app.delete('/api/customers/:id', (req, res) => {
    const customerId = req.params.id;
    
    // First, let's get some information about what will be deleted for logging/confirmation
    const infoQuery = `
        SELECT 
            c.customer_id,
            CONCAT(c.first_name, ' ', c.last_name) as customer_name,
            c.email,
            COUNT(DISTINCT v.vehicle_id) as vehicle_count,
            COUNT(DISTINCT wo.work_order_id) as work_order_count
        FROM customers c
        LEFT JOIN vehicles v ON c.customer_id = v.customer_id
        LEFT JOIN work_orders wo ON c.customer_id = wo.customer_id
        WHERE c.customer_id = $1
        GROUP BY c.customer_id
    `;
    
    db.query(infoQuery, [customerId], (err, infoResults) => {
        if (err) {
            console.error('Error fetching customer info for deletion:', err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        
        if (infoResults.length === 0) {
            res.status(404).json({ error: 'Customer not found' });
            return;
        }
        
        const customerInfo = infoResults[0];
        console.log("Deleting customer record", customerId);
        console.log(`This will also delete: ${customerInfo.vehicle_count} vehicle(s), ${customerInfo.work_order_count} work order(s)`);
        
        // Now delete the customer (CASCADE will handle vehicles, work orders, etc.)
        const deleteQuery = 'DELETE FROM customers WHERE customer_id = $1';
        
        db.query(deleteQuery, [customerId], (err, result) => {
            if (err) {
                console.error('Error deleting customer:', err);
                res.status(500).json({ error: 'Database error' });
                return;
            }
            
            if (result.affectedRows === 0) {
                res.status(404).json({ error: 'Customer not found' });
                return;
            }
            
            console.log("Deleted customer record", customerId);
            res.json({ 
                message: 'Customer deleted successfully', 
                deletedCustomer: customerInfo.customer_name,
                vehiclesDeleted: customerInfo.vehicle_count,
                workOrdersDeleted: customerInfo.work_order_count
            });
        });
    });
});

// Update vehicle
app.put('/api/vehicles/:id', (req, res) => {
    const { customer_id, year, make, model, vin, license_plate, color, mileage, engine_size, transmission, notes } = req.body;
    const query = 'UPDATE vehicles SET customer_id = $1, year = $2, make = $3, model = $4, vin = $5, license_plate = $6, color = $7, mileage = $8, engine_size = $9, transmission = $10, notes = $11 WHERE vehicle_id = $12';
    
    db.query(query, [customer_id, year, make, model, vin, license_plate, color, mileage, engine_size, transmission, notes, req.params.id], (err, result) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (result.affectedRows === 0) {
            res.status(404).json({ error: 'Vehicle not found' });
            return;
        }
        res.json({ message: 'Vehicle updated successfully' });
    });
});

// Get customer with repair history
app.get('/api/customers/:id/history', (req, res) => {
    const customerQuery = 'SELECT * FROM customers WHERE customer_id = $1';
    const vehiclesQuery = 'SELECT * FROM vehicles WHERE customer_id = $1 ORDER BY year DESC';
    const workOrdersQuery = `
        SELECT wo.*, 
               CONCAT(v.year, ' ', v.make, ' ', v.model) as vehicle_desc,
               COUNT(DISTINCT wop.id) as part_count,
               COUNT(DISTINCT wol.id) as labor_count
        FROM work_orders wo
        JOIN vehicles v ON wo.vehicle_id = v.vehicle_id
        LEFT JOIN work_order_parts wop ON wo.work_order_id = wop.work_order_id
        LEFT JOIN work_order_labor wol ON wo.work_order_id = wol.work_order_id
        WHERE wo.customer_id = $1
        GROUP BY wo.work_order_id, v.vehicle_id
        ORDER BY wo.created_at DESC
    `;
    
    db.query(customerQuery, [req.params.id], (err, customerResult) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (customerResult.length === 0) {
            res.status(404).json({ error: 'Customer not found' });
            return;
        }
        
        db.query(vehiclesQuery, [req.params.id], (err, vehiclesResult) => {
            if (err) {
                console.error(err);
                res.status(500).json({ error: 'Database error' });
                return;
            }
            
            db.query(workOrdersQuery, [req.params.id], (err, workOrdersResult) => {
                if (err) {
                    console.error(err);
                    res.status(500).json({ error: 'Database error' });
                    return;
                }
                
                res.json({
                    customer: customerResult[0],
                    vehicles: vehiclesResult,
                    workOrders: workOrdersResult
                });
            });
        });
    });
});

// ===== REPORTS =====
// Generate business reports
app.post('/api/reports/generate', async (req, res) => {
    const { startDate, endDate, reportTypes } = req.body;
    
    try {
        const reports = {};
        
        // Parts Profit Report
        if (reportTypes.partsProfit) {
            const partsQuery = `
                SELECT 
                    p.brand,
                    p.item,
                    p.part_number,
                    SUM(wop.quantity) as quantity,
                    SUM(wop.cost_cents * wop.quantity) as total_revenue,
                    CASE WHEN bool_and(wop.unit_cost_cents IS NOT NULL) THEN SUM(wop.unit_cost_cents * wop.quantity) END as total_cost,
                    CASE WHEN bool_and(wop.unit_cost_cents IS NOT NULL) THEN SUM((wop.cost_cents - wop.unit_cost_cents) * wop.quantity) END as profit
                FROM work_order_parts wop
                JOIN parts p ON wop.part_id = p.part_id
                JOIN work_orders wo ON wop.work_order_id = wo.work_order_id
                WHERE wo.created_at >= $1 AND wo.created_at <= $2 
                  AND wo.status IN ('approved','in_progress','completed')
                GROUP BY p.part_id, p.brand, p.item, p.part_number
                ORDER BY profit DESC
            `;
            
            const partsResults = await new Promise((resolve, reject) => {
                db.query(partsQuery, [startDate, endDate + ' 23:59:59'], (err, results) => {
                    if (err) reject(err);
                    else resolve(results);
                });
            });
            
            const partsSummary = partsResults.reduce((acc, item) => ({
                total_quantity: acc.total_quantity + Number(item.quantity),
                total_revenue: acc.total_revenue + Number(item.total_revenue),
                total_cost: item.total_cost == null || acc.total_cost == null ? null : acc.total_cost + Number(item.total_cost),
                total_profit: item.profit == null || acc.total_profit == null ? null : acc.total_profit + Number(item.profit)
            }), { total_quantity: 0, total_revenue: 0, total_cost: 0, total_profit: 0 });
            
            reports.partsReport = {
                items: partsResults,
                summary: partsSummary
            };
        }
        
        // Labor Profit Report
        if (reportTypes.laborProfit) {
            const laborQuery = `
                SELECT 
                    l.labor_name,
                    l.category,
                    SUM(wol.quantity) as total_hours,
                    SUM(wol.cost_cents * wol.quantity) as total_revenue
                FROM work_order_labor wol
                JOIN labor l ON wol.labor_id = l.labor_id
                JOIN work_orders wo ON wol.work_order_id = wo.work_order_id
                WHERE wo.created_at >= $1 AND wo.created_at <= $2
                  AND wo.status IN ('approved','in_progress','completed')
                GROUP BY l.labor_id, l.labor_name, l.category
                ORDER BY total_revenue DESC
            `;
            
            const laborResults = await new Promise((resolve, reject) => {
                db.query(laborQuery, [startDate, endDate + ' 23:59:59'], (err, results) => {
                    if (err) reject(err);
                    else resolve(results);
                });
            });
            
            const laborSummary = laborResults.reduce((acc, item) => ({
                total_hours: acc.total_hours + parseFloat(item.total_hours),
                total_revenue: acc.total_revenue + Number(item.total_revenue)
            }), { total_hours: 0, total_revenue: 0 });
            
            reports.laborReport = {
                items: laborResults,
                summary: laborSummary
            };
        }
        
        // California Tax Information Report
        if (reportTypes.caTaxInfo) {
            const taxQuery = `
                SELECT 
                    COUNT(*) as transaction_count,
                    COALESCE(SUM(COALESCE(taxable_sales_cents, subtotal_cents)),0) as total_taxable_sales,
                    COALESCE(SUM(tax_cents),0) as total_tax_collected,
                    AVG(tax_rate) as average_tax_rate
                FROM work_orders
                WHERE created_at >= $1 AND created_at <= $2
                  AND status IN ('approved','in_progress','completed')
            `;
            
            const taxResults = await new Promise((resolve, reject) => {
                db.query(taxQuery, [startDate, endDate + ' 23:59:59'], (err, results) => {
                    if (err) reject(err);
                    else resolve(results[0]);
                });
            });
            
            reports.taxReport = taxResults;
        }
        
        res.json(reports);
    } catch (error) {
        console.error('Error generating reports:', error);
        res.status(500).json({ error: 'Failed to generate reports', message: error.message });
    }
});

// Email report
app.post('/api/reports/email', async (req, res) => {
    const { reportData, emailAddress, startDate, endDate } = req.body;
    
    try {
        // Generate HTML email content
        const emailHTML = generateReportEmailHTML(reportData, startDate, endDate);
        const subject = `DH MotorWorks - Business Report (${formatDate(startDate)} - ${formatDate(endDate)})`;
        
        if (!emailService.settings().configured) {
            return res.status(500).json({ 
                error: 'Email service not configured', 
                message: 'Direct sending is off. See Shop Settings for email setup.'
            });
        }
        
        await emailService.sendEmail({
            to: emailAddress,
            subject: subject,
            html: emailHTML
        });
        

        res.json({ message: 'Report emailed successfully' });
    } catch (error) {
        console.error('Error emailing report:', error.message);
        res.status(500).json({ error: 'Failed to email report', message: error.message });
    }
});

function formatDate(dateString) {
    return new Date(dateString).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

function formatCurrency(cents) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(cents / 100);
}

function generateReportEmailHTML(data, startDate, endDate) {
    return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>DH MotorWorks - Business Report</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 0; padding: 40px; line-height: 1.6; background-color: #f5f5f5; }
                .container { max-width: 800px; margin: 0 auto; background-color: white; padding: 40px; border-radius: 10px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
                .header { text-align: center; border-bottom: 3px solid #FFD329; padding-bottom: 20px; margin-bottom: 30px; }
                .header h1 { color: #000; margin: 0; font-size: 28px; }
                .section { margin-bottom: 30px; }
                .section h3 { color: #000; border-bottom: 2px solid #FFD329; padding-bottom: 10px; }
                table { width: 100%; border-collapse: collapse; margin-top: 15px; }
                th, td { padding: 12px 8px; text-align: left; border-bottom: 1px solid #ddd; }
                th { background-color: #FFD329; color: #000; font-weight: bold; }
                .total-row { font-weight: bold; background-color: #f5f5f5; }
                .date-range { text-align: center; margin-bottom: 30px; font-size: 18px; background-color: #f8f8f8; padding: 15px; border-radius: 5px; }
                .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #666; border-top: 1px solid #ddd; padding-top: 15px; }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>🏁 PALM EXIT GARAGE</h1>
                    <p>Professional Auto Repair Services</p>
                    <p>Business Report</p>
                </div>
                
                <div class="date-range">
                    <strong>Report Period: ${formatDate(startDate)} - ${formatDate(endDate)}</strong>
                </div>
                
                ${data.partsReport ? `
                <div class="section">
                    <h3>Parts Profit Report</h3>
                    <table>
                        <tr>
                            <th>Part</th>
                            <th>Quantity Sold</th>
                            <th>Total Revenue</th>
                            <th>Total Cost</th>
                            <th>Profit</th>
                        </tr>
                        ${data.partsReport.items.map(item => `
                        <tr>
                            <td>${item.brand} - ${item.item}</td>
                            <td>${item.quantity}</td>
                            <td>${formatCurrency(item.total_revenue)}</td>
                            <td>${item.total_cost == null ? 'Cost unknown' : formatCurrency(item.total_cost)}</td>
                            <td>${item.profit == null ? 'Cost unknown' : formatCurrency(item.profit)}</td>
                        </tr>
                        `).join('')}
                        <tr class="total-row">
                            <td><strong>TOTALS</strong></td>
                            <td><strong>${data.partsReport.summary.total_quantity}</strong></td>
                            <td><strong>${formatCurrency(data.partsReport.summary.total_revenue)}</strong></td>
                            <td><strong>${data.partsReport.summary.total_cost == null ? 'Cost unknown' : formatCurrency(data.partsReport.summary.total_cost)}</strong></td>
                            <td><strong>${data.partsReport.summary.total_profit == null ? 'Cost unknown' : formatCurrency(data.partsReport.summary.total_profit)}</strong></td>
                        </tr>
                    </table>
                </div>
                ` : ''}
                
                ${data.laborReport ? `
                <div class="section">
                    <h3>Labor Report</h3>
                    <table>
                        <tr>
                            <th>Labor Type</th>
                            <th>Total Hours</th>
                            <th>Total Revenue</th>
                        </tr>
                        ${data.laborReport.items.map(item => `
                        <tr>
                            <td>${item.labor_name}</td>
                            <td>${parseFloat(item.total_hours).toFixed(2)}</td>
                            <td>${formatCurrency(item.total_revenue)}</td>
                        </tr>
                        `).join('')}
                        <tr class="total-row">
                            <td><strong>TOTALS</strong></td>
                            <td><strong>${parseFloat(data.laborReport.summary.total_hours).toFixed(2)}</strong></td>
                            <td><strong>${formatCurrency(data.laborReport.summary.total_revenue)}</strong></td>
                        </tr>
                    </table>
                </div>
                ` : ''}
                
                ${data.taxReport ? `
                <div class="section">
                    <h3>California Tax Information Report</h3>
                    <table>
                        <tr>
                            <th>Description</th>
                            <th>Amount</th>
                        </tr>
                        <tr>
                            <td>Total Taxable Sales</td>
                            <td>${formatCurrency(data.taxReport.total_taxable_sales || 0)}</td>
                        </tr>
                        <tr>
                            <td>Sales Tax on Orders</td>
                            <td>${formatCurrency(data.taxReport.total_tax_collected || 0)}</td>
                        </tr>
                        <tr>
                            <td>Average Tax Rate</td>
                            <td>${((data.taxReport.average_tax_rate || 0) * 100).toFixed(4)}%</td>
                        </tr>
                        <tr>
                            <td>Number of Transactions</td>
                            <td>${data.taxReport.transaction_count || 0}</td>
                        </tr>
                    </table>
                </div>
                ` : ''}
                
                <div class="footer">
                    <p>Generated on ${new Date().toLocaleDateString('en-US')} - DH MotorWorks Business Report</p>
                    <p>This report contains confidential business information.</p>
                </div>
            </div>
        </body>
        </html>
    `;
}

// ===== TAX SETTINGS =====
// Get tax settings
app.get('/api/settings/tax', (req, res) => {
    const query = 'SELECT * FROM tax_settings WHERE id = 1';
    db.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching tax settings:', err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        
        // Return default if no settings found
        if (results.length === 0) {
            res.json({ 
                tax_rate: 0.0875,
                state: 'CA',
                description: 'San Bernardino sales tax'
            });
        } else {
            res.json(results[0]);
        }
    });
});

// Update tax settings
app.put('/api/settings/tax', async (req,res) => {
    const {tax_rate,state,description}=req.body;
    const rate=Number(tax_rate);
    if (typeof tax_rate !== 'number' || !Number.isFinite(rate) || rate<0 || rate>1 || Math.abs(rate * 10000 - Math.round(rate * 10000)) > 1e-8) return res.status(400).json({error:'Enter a sales tax percentage with up to two decimal places'});
    try {
        await db.pool.query('INSERT INTO tax_settings (id,tax_rate,state,description) VALUES (1,$1,$2,$3) ON CONFLICT (id) DO UPDATE SET tax_rate=EXCLUDED.tax_rate,state=EXCLUDED.state,description=EXCLUDED.description',[rate,state,description]);
        res.json({message:'Tax settings updated successfully',tax_rate:rate,state,description});
    } catch {res.status(500).json({error:'Unable to save tax settings'});}
});

// Database administration uses known table identifiers. Backups are managed by PostgreSQL/Neon.
const dataTables = {customers:'customers', vehicles:'vehicles', parts:'parts', labor:'labor', workOrders:'work_orders', taxSettings:'tax_settings'};
app.get('/api/database/counts', async (req, res) => {
    try {
        const counts = await Promise.all(Object.entries(dataTables).map(async ([key,table]) => {
            const { rows } = await db.pool.query('SELECT COUNT(*) AS count FROM ' + table);
            return [key, rows[0].count];
        }));
        res.json(Object.fromEntries(counts));
    } catch { res.status(500).json({error:'Unable to count database records'}); }
});
app.post('/api/database/delete', async (req, res) => {
    const {tables, confirmationKey} = req.body;
    if (confirmationKey !== 'DELETE_CONFIRMED_TWICE' || !Array.isArray(tables) || !tables.length ||
        tables.some(key => !Object.hasOwn(dataTables, key))) {
        return res.status(400).json({error:'Invalid tables or confirmation'});
    }
    try {
        const results = await db.transaction(async client => {
            const result = {};
            for (const key of ['workOrders','vehicles','customers','parts','labor','taxSettings'].filter(k => tables.includes(k))) {
                const deletion = await client.query('DELETE FROM ' + dataTables[key]);
                result[key] = {success:true, rowsDeleted:deletion.rowCount, description:dataTables[key]};
            }
            return result;
        });
        res.json({message:'Selected tables cleared',results});
    } catch { res.status(500).json({error:'Deletion failed; all changes rolled back'}); }
});
app.get('/api/database/backups', (req,res) => res.json({backups:[],backupPath:'Neon Console / PostgreSQL pg_dump'}));
app.post(['/api/database/backup','/api/database/restore'], (req,res) =>
    res.status(501).json({error:'Use Neon Console restore or PostgreSQL pg_dump/pg_restore for database backup and recovery.'}));

// ===== WORK ORDERS =====
// Get all work orders
app.get('/api/dashboard', async (req, res) => {
    const zone = req.query.zone || 'America/Los_Angeles';
    try {
        if (typeof zone !== 'string') throw new RangeError();
        new Intl.DateTimeFormat('en-US', { timeZone: zone });
    } catch {
        return res.status(400).json({ error: 'Invalid time zone' });
    }
    try {
        const { rows } = await db.pool.query(`
            SELECT count(*) FILTER (WHERE status IN ('approved','in_progress')) AS open,
                   count(*) FILTER (WHERE status='estimate') AS pending,
                   count(*) FILTER (WHERE status='completed' AND
                       (completed_at AT TIME ZONE $1)::date = (now() AT TIME ZONE $1)::date) AS finished
            FROM work_orders`, [zone]);
        res.json(rows[0]);
    } catch {
        res.status(500).json({ error: 'Unable to load the shop overview' });
    }
});

app.get('/api/work-orders', (req, res) => {
    const query = `
        SELECT wo.work_order_id, wo.customer_id, wo.vehicle_id, wo.created_at, wo.status, wo.total_cents, wo.completed_at,
               CONCAT(c.first_name, ' ', c.last_name) as customer_name,
               CONCAT(v.year, ' ', v.make, ' ', v.model) as vehicle_desc
        FROM work_orders wo
        JOIN customers c ON wo.customer_id = c.customer_id
        JOIN vehicles v ON wo.vehicle_id = v.vehicle_id
        ORDER BY wo.created_at DESC
    `;
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        
        // Transform database status to frontend format
        const statusMap = {
            'estimate': 'Estimate',
            'approved': 'Approved',
            'in_progress': 'Started',
            'completed': 'Complete',
            'cancelled': 'Cancelled'
        };
        
        const transformedResults = results.map(wo => ({
            ...wo,
            status: statusMap[wo.status] || wo.status
        }));
        
        res.json(transformedResults);
    });
});

// Create new work order/estimate
app.post('/api/work-orders', async (req, res) => {
    const {customer_id, vehicle_id, parts = [], labor = [], tax_rate, notes,
        current_mileage, signature_data, customer_signature_name, signature_type, signed_date} = req.body;
    if (!Array.isArray(parts) || !Array.isArray(labor) ||
        parts.some(item => !Number.isInteger(Number(item.quantity))) ||
        [...parts,...labor].some(item => !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0 ||
             !Number.isInteger(Number(item.cost_cents)) || Number(item.cost_cents) < 0)) {
        return res.status(400).json({error:'Invalid work order totals or items'});
    }
    const approved = req.body.status === 'approved' && !!signature_data && !!customer_signature_name;
    if ((req.body.status === 'approved' || signature_data) && (!approved || !paperwork.validSignature(req.body)))
        return res.status(400).json({error:'Enter your name and sign the work order.'});
    const lineTotal = (sum,item) => sum + Number(item.quantity) * Number(item.cost_cents);
    const partsTotal = parts.reduce(lineTotal,0);
    const subtotal = partsTotal + Math.round(labor.reduce(lineTotal,0));
    try {
        const {order, tax, emailId} = await db.transaction(async client => {
            const settings = await client.query('SELECT tax_rate FROM tax_settings WHERE id=1 FOR SHARE');
            const rate = settings.rows[0]?.tax_rate ?? 0.0875;
            // The shop separately lists parts and ordinary repair labor.
            // Calculate with integer basis points to round half cents consistently.
            const tax = Math.round(partsTotal * Math.round(rate * 10000) / 10000);
            if ((tax_rate !== undefined && Number(tax_rate) !== rate) ||
                (req.body.tax_cents !== undefined && Number(req.body.tax_cents) !== tax) ||
                (req.body.total_cents !== undefined && Number(req.body.total_cents) !== subtotal + tax)) {
                throw Object.assign(new Error('The sales tax or total changed. Reopen the order and review it before signing.'),{status:409});
            }
            const vehicle = await client.query('SELECT vehicle_id FROM vehicles WHERE vehicle_id=$1 AND customer_id=$2',[vehicle_id,customer_id]);
            if (!vehicle.rowCount) throw Object.assign(new Error('Vehicle does not belong to customer'),{status:400});
            const result = await client.query(
                'INSERT INTO work_orders (customer_id,vehicle_id,status,subtotal_cents,tax_cents,total_cents,tax_rate,notes,signature_data,customer_signature_name,signature_type,signed_date,inventory_deducted,taxable_sales_cents) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING work_order_id',
                [customer_id,vehicle_id,approved?'approved':'estimate',subtotal,tax,subtotal+tax,rate,notes,signature_data,customer_signature_name,signature_type,approved ? new Date() : null,approved,partsTotal]);
            const id = result.rows[0].work_order_id;
            if (current_mileage != null && current_mileage !== '') await client.query('UPDATE vehicles SET mileage=$1 WHERE vehicle_id=$2',[current_mileage,vehicle_id]);
            for (const part of parts) {
                await client.query('INSERT INTO work_order_parts (work_order_id,part_id,quantity,cost_cents,unit_cost_cents) VALUES ($1,$2,$3,$4,(SELECT cost_paid_cents FROM parts WHERE part_id=$2::integer))',[id,part.part_id,part.quantity,part.cost_cents]);
            }
            for (const item of labor) {
                await client.query('INSERT INTO work_order_labor (work_order_id,labor_id,quantity,cost_cents) VALUES ($1,$2,$3,$4)',[id,item.labor_id,item.quantity,item.cost_cents]);
            }
            if (approved) {
                await paperwork.freeze(client,id,req.body);
                await deductInventory(client,id);
            }
            return {order:id, tax, emailId:approved ? await automatic.queue(client,id,'signed') : null};
        });
        res.json({message:'Work order created successfully',work_order_id:order,total_cents:subtotal+tax,email_sent:false,...await automatic.deliver(db,emailId)});
    } catch (error) {
        console.error('Work order creation failed:',error.message);
        res.status(error.status || 500).json({error:error.status ? error.message : 'Unable to create work order; changes rolled back'});
    }
});
async function deductInventory(client,id) {
    await client.query(`UPDATE parts p SET quantity_on_hand=GREATEST(0,p.quantity_on_hand-used.quantity)
        FROM (SELECT part_id,SUM(quantity)::integer AS quantity FROM work_order_parts WHERE work_order_id=$1 GROUP BY part_id) used
        WHERE p.part_id=used.part_id`,[id]);
}

// Get single work order with details
app.get('/api/work-orders/:id', (req, res) => {
    const workOrderQuery = `
        SELECT wo.*, 
               CONCAT(c.first_name, ' ', c.last_name) as customer_name,
               c.phone as customer_phone,
               c.email as customer_email,
               CONCAT(v.year, ' ', v.make, ' ', v.model) as vehicle_desc,
               v.vin, v.license_plate, v.mileage
        FROM work_orders wo
        JOIN customers c ON wo.customer_id = c.customer_id
        JOIN vehicles v ON wo.vehicle_id = v.vehicle_id
        WHERE wo.work_order_id = $1
    `;
    
    const partsQuery = `
        SELECT wop.*, p.brand, p.item, p.part_number, p.description
        FROM work_order_parts wop
        JOIN parts p ON wop.part_id = p.part_id
        WHERE wop.work_order_id = $1 ORDER BY wop.id
    `;
    
    const laborQuery = `
        SELECT wol.*, l.labor_name, l.description, l.estimated_time_hours
        FROM work_order_labor wol
        JOIN labor l ON wol.labor_id = l.labor_id
        WHERE wol.work_order_id = $1 ORDER BY wol.id
    `;
    
    db.query(workOrderQuery, [req.params.id], (err, workOrderResult) => {
        if (err) {
            console.error(err);
            res.status(500).json({ error: 'Database error' });
            return;
        }
        if (workOrderResult.length === 0) {
            res.status(404).json({ error: 'Work order not found' });
            return;
        }
        
        db.query(partsQuery, [req.params.id], (err, partsResult) => {
            if (err) {
                console.error(err);
                res.status(500).json({ error: 'Database error' });
                return;
            }
            
            db.query(laborQuery, [req.params.id], (err, laborResult) => {
                if (err) {
                    console.error(err);
                    res.status(500).json({ error: 'Database error' });
                    return;
                }
                
                // Transform database status to frontend format
                const statusMap = {
                    'estimate': 'Estimate',
                    'approved': 'Approved',
                    'in_progress': 'Started',
                    'completed': 'Complete',
                    'cancelled': 'Cancelled'
                };
                
                const workOrder = workOrderResult[0];
                workOrder.status = statusMap[workOrder.status] || workOrder.status;
                
                res.json({
                    workOrder: workOrder,
                    parts: partsResult,
                    labor: laborResult
                });
            });
        });
    });
});

// Delete work order
app.delete('/api/work-orders/:id', async (req,res) => {
    try {
        const result=await db.pool.query('DELETE FROM work_orders WHERE work_order_id=$1',[req.params.id]);
        if(!result.rowCount) return res.status(404).json({error:'Work order not found'});
        res.json({message:'Work order deleted successfully',work_order_id:req.params.id});
    } catch { res.status(500).json({error:'Unable to delete work order'}); }
});
app.put('/api/work-orders/:id/status', async (req,res) => {
    const statusMap={Estimate:'estimate',Approved:'approved',Started:'in_progress',Complete:'completed',Cancelled:'cancelled'};
    const status=statusMap[req.body.status];
    if(!status) return res.status(400).json({error:'Invalid status value'});
    try {
        const {deducted,emailId}=await db.transaction(async client=>{
            const {rows}=await client.query('SELECT status,inventory_deducted FROM work_orders WHERE work_order_id=$1 FOR UPDATE',[req.params.id]);
            if(!rows.length) throw Object.assign(new Error('Work order not found'),{status:404});
            const current=rows[0];
            if(current.status==='estimate' && ['in_progress','completed'].includes(status))
                throw Object.assign(new Error('Work order must be Approved first'),{status:400});
            const shouldDeduct=status==='approved' && !current.inventory_deducted;
            if(shouldDeduct) await deductInventory(client,req.params.id);
            await client.query(`UPDATE work_orders SET status=$1::varchar, inventory_deducted=$2,
                completed_at=CASE WHEN $1::varchar='completed' THEN coalesce(completed_at,now()) ELSE NULL END
                WHERE work_order_id=$3`,[status,current.inventory_deducted || shouldDeduct,req.params.id]);
            return {deducted:current.inventory_deducted || shouldDeduct,
                emailId:current.status!==status ? await automatic.queue(client,req.params.id,status) : null};
        });
        res.json({message:'Work order status updated',work_order_id:req.params.id,status:req.body.status,inventory_deducted:deducted,...await automatic.deliver(db,emailId)});
    } catch(error) {res.status(error.status || 500).json({error:error.status ? error.message : 'Unable to update order status'});}
});

// Update work order with signature
app.put('/api/work-orders/:id/signature', async (req, res) => {
    const { signature_data, customer_signature_name, signature_type, status, signed_date } = req.body;
    const workOrderId = req.params.id;
    
    if (!paperwork.validSignature(req.body) || status !== 'approved') {
        return res.status(400).json({error:'A signature, name and approved status are required'});
    }
    let emailId;
    try {
        emailId=await db.transaction(async client => {
            const {rows}=await client.query('SELECT inventory_deducted,status,signature_data FROM work_orders WHERE work_order_id=$1 FOR UPDATE',[workOrderId]);
            if(!rows.length) throw Object.assign(new Error('Work order not found'),{status:404});
            if(rows[0].signature_data || !['estimate','approved'].includes(rows[0].status))
                throw Object.assign(new Error('Only unsigned estimates and approved orders can be signed.'),{status:409});
            await paperwork.freeze(client,workOrderId,req.body);
            if(!rows[0].inventory_deducted) await deductInventory(client,workOrderId);
            await client.query('UPDATE work_orders SET signature_data=$1,customer_signature_name=$2,signature_type=$3,status=$4,signed_date=$5,inventory_deducted=true,completed_at=NULL WHERE work_order_id=$6',
                [signature_data,customer_signature_name,signature_type,status,new Date(),workOrderId]);
            return automatic.queue(client,workOrderId,'signed');
        });
    } catch(error) { return res.status(error.status || 500).json({error:error.status ? error.message : 'Unable to save signature'}); }
    res.json({message:'Signature saved',work_order_id:workOrderId,signature_type,email_sent:false,...await automatic.deliver(db,emailId)});
});

paperwork.register(app,db);
automatic.register(app,db);
require('./services/customerEmail')(app, db);

// Serve the Vite production build and support React Router refreshes.
app.use('/api', (req,res) => res.status(404).json({error:'API route not found'}));
const frontend = path.resolve(__dirname, '../frontend/dist');
app.use(express.static(frontend));
app.get('*', (req,res) => {
    if (fs.existsSync(path.join(frontend,'index.html'))) return res.sendFile(path.join(frontend,'index.html'));
    res.status(404).send('Frontend build missing. Run npm run build or use Vite dev server.');
});
app.use((error,req,res,next) => {
    console.error('Request failed:',error.message);
    if (!res.headersSent) res.status(error.status || 500).json({error:'Request failed'});
    else next(error);
});
async function startServer() {
    if (process.env.NODE_ENV === 'production' && (!process.env.SHOP_USERNAME || !process.env.SHOP_PASSWORD)) {
        throw new Error('Configure SHOP_USERNAME and SHOP_PASSWORD before deploying');
    }
    await migrate();
    const catalog = await db.pool.query('SELECT 1 FROM vehicle_reference LIMIT 1');
    if (!catalog.rowCount) await require('./seed_comprehensive_vehicles')();

    automatic.recover(db).catch(()=>console.error('Could not recover queued emails'));
    return app.listen(port, '0.0.0.0', () => console.log('DH MotorWorks listening on port ' + port));
}
if (require.main === module) startServer().catch(error => {
    console.error('Startup failed:',error.message);
    db.pool.end().finally(() => { process.exitCode = 1; });
});
module.exports = { app, startServer };
