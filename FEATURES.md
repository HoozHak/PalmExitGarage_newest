# PalmExitGarage - Complete Feature List

## Customer & Vehicle Management

### Customer Operations
- **Add New Customers**: Full customer profile creation with contact info and address
- **Search & Filter**: Find customers by name, phone, email, or customer ID
- **Edit Customer Details**: Update customer information including contact and address
- **Delete with Safety**: Type "DELETE" confirmation prevents accidental removal
- **Cascade Deletion**: Automatically removes associated vehicles and work orders
- **Complete History**: View all vehicles and repair history for each customer

### Vehicle Management
- **Comprehensive Database**: 6,057 vehicles (2010-2025) from 27 major brands
- **Quick Add**: Select from pre-populated database with make/model/year
- **Custom Entry**: Add custom vehicles not in database
- **Edit Vehicle Details**: Update mileage, VIN, license plate, color, etc.
- **Automatic Mileage Updates**: Work orders automatically update vehicle mileage
- **Service History**: Track all work performed on each vehicle

---

## Work Orders & Estimates

### Work Order Creation
- **Professional Forms**: Build estimates with parts and labor
- **Real-time Calculations**: Automatic subtotal, tax, and total calculations
- **Parts Selection**: Choose from 88 professional parts with AutoZone pricing
- **Labor Services**: 31 pre-configured services from oil changes to major repairs
- **Custom Tax Rates**: Configurable tax rates with default CA rate (8.25%)
- **Service Notes**: Add detailed notes about repairs and customer concerns
- **Mileage Tracking**: Required current mileage field updates vehicle records

### Status Workflow
- **Estimate**: Initial quote creation
- **Approved**: Customer authorization (triggers inventory deduction)
- **Started**: Work in progress
- **Complete**: Finished work ready for pickup
- **Cancelled**: Abandoned work orders

### Workflow Validation
- **Enforced Progression**: Cannot skip "Approved" status
- **Inventory Protection**: Prevents bypassing inventory tracking
- **Clear Error Messages**: User-friendly alerts explain workflow requirements
- **Status Indicators**: Color-coded badges show current status

### Digital Signatures
- **Draw Mode**: Use mouse or touchscreen to draw signature
- **Type Mode**: Type name in cursive font for electronic signature
- **Instant Capture**: Signatures saved with timestamp
- **Professional Display**: Signatures shown on printed receipts

### Email Notifications
- **Completion Emails**: Automatic notifications when work is complete
- **Professional Templates**: Branded HTML emails with shop information
- **Receipt Emails**: Send detailed receipts on demand
- **Pickup Instructions**: Clear next steps for customer

---

## Inventory & Parts Management

### Professional Parts Catalog
- **88 Quality Parts**: AutoZone business pricing
- **11 Categories**: Engine, Brakes, Suspension, Electrical, Fluids, Filters, Belts/Hoses, Cooling, Exhaust, Interior, Exterior
- **27 Trusted Brands**: ACDelco, Bosch, Wagner, Monroe, Mobil 1, Interstate, Dorman, and more
- **Real Pricing**: Authentic AutoZone wholesale and retail prices
- **7% Profit Margins**: Realistic markup calculations

### Inventory Tracking
- **Real-time Updates**: Live stock quantities
- **Automatic Deduction**: Parts reduced when work orders approved
- **Smart Prevention**: Database flag prevents double-deduction
- **Negative Protection**: Inventory cannot go below zero
- **Search & Filter**: Find parts by brand, category, or part number
- **Stock Indicators**: Visual warnings for low stock items

### Inventory Management
- **Add New Parts**: Expand catalog with custom parts
- **Edit Details**: Update pricing, quantities, and descriptions
- **Delete Parts**: Remove obsolete items with confirmation
- **Bulk Operations**: Add multiple parts at once
- **Cost Tracking**: Monitor costs paid vs. charged

---

## Business Reports & Analytics

### Report Types

#### Parts Profit Report
- **Revenue Analysis**: Total sales by part
- **Cost Tracking**: Monitor wholesale costs
- **Profit Calculation**: Automatic profit margins
- **Quantity Sold**: Track popular parts
- **Summary Totals**: Overall profit/loss

#### Labor Revenue Report
- **Hours Tracking**: Total hours by service type
- **Revenue by Service**: Income breakdown by labor category
- **Rate Analysis**: Monitor labor rates
- **Service Popularity**: Identify most-requested services

#### California Tax Report
- **Tax Collection**: Total tax collected
- **Taxable Sales**: Complete sales subject to tax
- **Average Rate**: Calculated effective tax rate
- **Transaction Count**: Number of taxable transactions
- **Compliance Ready**: Formatted for state reporting

### Report Features
- **Date Range Filter**: Custom start and end dates
- **Multi-select Reports**: Generate multiple reports at once
- **Live Preview**: Review before printing or emailing
- **Professional Formatting**: Business-ready HTML design
- **Print Support**: Direct printing from browser
- **Email Delivery**: Send reports to any email address
- **Monthly Defaults**: Auto-sets to current month

---

## Database Management

### Backup System
- **Selective Backup**: Choose specific tables to export
- **Timestamped Files**: Automatic naming with date/time
- **SQL Export**: Standard SQL INSERT format
- **Organized Storage**: Saved to Documents/PalmExitGarage_Backups
- **Easy Access**: Browse backups from within application

### Restore System
- **One-click Restore**: Select backup and restore instantly
- **Preview Backups**: See backup dates before restoring
- **Confirmation Prompts**: Warning before overwriting data
- **Complete Restoration**: All selected tables restored atomically

### Database Deletion
- **Selective Deletion**: Choose which tables to clear
- **Safety Confirmations**: Multiple prompts prevent accidents
- **Relationship Handling**: Respects foreign key constraints
- **Record Counts**: See what will be deleted before confirming
- **Audit Logging**: Server logs all deletion activities

### Database Tables
- Customers
- Vehicles
- Parts
- Labor services
- Work orders
- Work order parts
- Work order labor
- Tax settings

---

## Email System

### Configuration
- **Gmail Integration**: Gmail SMTP support
- **App Password**: Secure authentication without main password
- **Custom Branding**: Configure shop name and sender email
- **Test Function**: Verify configuration before use
- **Persistent Storage**: Settings saved encrypted
- **Auto-load**: Automatically configures on startup

### Email Types

#### Work Order Completion
- **Automatic Trigger**: Sent when work order marked complete
- **Pickup Notice**: Informs customer vehicle is ready
- **Complete Details**: All parts, labor, and pricing included
- **Professional Design**: Branded HTML template
- **Payment Reminder**: Final amount due on pickup

#### Work Order Receipt
- **On-demand Sending**: Send receipts anytime
- **Complete Breakdown**: Itemized parts and labor
- **Digital Signature**: Signature included on receipt
- **Tax Information**: Detailed tax calculations
- **Service Notes**: Any notes included

#### Business Reports
- **Email to Anyone**: Send reports to any email address
- **Professional Format**: Clean HTML formatting
- **Complete Data**: All selected report sections included
- **Automatic Subject**: Descriptive subject line with date range

---

## User Interface

### Design
- **Modern UI**: Clean React-based interface
- **Responsive Layout**: Works on desktop and tablets
- **Dark Theme**: Black/gold Palm Exit Garage branding
- **Intuitive Navigation**: Clear menu structure
- **Status Indicators**: Color-coded badges and alerts

### Features
- **Search Everywhere**: Find customers, parts, vehicles quickly
- **Real-time Updates**: Instant feedback on all actions
- **Error Handling**: Clear error messages with solutions
- **Loading States**: Progress indicators during operations
- **Confirmations**: Important actions require user confirmation

### Accessibility
- **Keyboard Navigation**: Full keyboard support
- **Clear Labels**: All form fields properly labeled
- **Error Messages**: Specific, actionable error text
- **Help Text**: Contextual help throughout

---

## Security & Data Safety

### Security Features
- **SQL Injection Prevention**: Parameterized queries throughout
- **Input Validation**: Client and server-side validation
- **Secure Passwords**: App Password support for Gmail
- **CORS Protection**: API endpoints protected
- **Environment Variables**: Sensitive data in environment config

### Data Safety
- **Cascade Protection**: Smart relationship handling
- **Confirmation Prompts**: Type-to-confirm for destructive actions
- **Foreign Keys**: Database-level integrity constraints
- **Audit Logging**: Server logs all critical operations
- **Backup System**: Easy data backup and restoration
- **Undo Prevention**: Clear warnings before data loss

---

## Performance & Reliability

### Database
- **MySQL 8.0**: Industry-standard database
- **Indexed Queries**: Optimized for fast searches
- **Connection Pooling**: Efficient database connections
- **Transaction Support**: ACID compliance

### Application
- **React 18**: Latest React features
- **Vite Build**: Fast development and production builds
- **API Caching**: Reduced server load
- **Lazy Loading**: Components loaded on demand

### Deployment
- **Docker Support**: Easy containerization
- **Portable Installation**: Windows installer included
- **Environment Config**: Easy configuration management
- **Hot Reload**: Development mode supports live updates

---

## Installation Options

### Portable Windows Installer
- **Automated Setup**: Downloads Node.js and Docker automatically
- **Database Population**: Pre-loads 6,057 vehicles and 88 parts
- **Desktop Shortcuts**: Easy access after installation
- **No Technical Knowledge**: Anyone can install

### Development Setup
- **Docker Compose**: Database in container
- **npm Scripts**: Simple command structure
- **Hot Reload**: Frontend and backend auto-refresh
- **Debug Support**: Full debugging capabilities

---

## Business Benefits

### For Shop Owners
- **Time Savings**: Automated workflows reduce manual work
- **Professional Image**: Branded emails and reports
- **Better Tracking**: Complete history of all work
- **Inventory Control**: Never lose track of parts
- **Financial Insights**: Clear profit/loss visibility

### For Mechanics
- **Easy Work Orders**: Quick estimate creation
- **Parts Lookup**: Fast access to catalog
- **Service History**: See previous work on vehicles
- **Digital Signatures**: No paper work orders

### For Customers
- **Email Updates**: Automatic pickup notifications
- **Professional Receipts**: Detailed breakdowns
- **Service History**: Track vehicle maintenance
- **Digital Signatures**: Convenient approval process

---

## Workflow Example

### Complete Customer Journey

1. **Customer Arrives**
   - Search for existing customer or add new
   - Add vehicle if first visit (or select existing)

2. **Create Estimate**
   - Select vehicle and enter current mileage
   - Add parts needed (searches catalog)
   - Add labor services required
   - Add service notes
   - Review total with customer

3. **Customer Approval**
   - Customer reviews estimate
   - Digital signature capture (draw or type)
   - Work order automatically created
   - Status: "Approved"
   - Inventory automatically deducted

4. **Perform Repairs**
   - Change status to "Started"
   - Complete repair work
   - Update status to "Complete"

5. **Customer Pickup**
   - Email automatically sent to customer
   - Customer receives professional notification
   - Payment collected at pickup
   - Receipt emailed on request

6. **Business Reporting**
   - Generate monthly reports
   - Review parts profit
   - Analyze labor revenue
   - Track tax collection
   - Email reports to accountant

---

## Technical Specifications

### Frontend
- React 18.3.1
- React Router 7.1.1
- Vite 6.0.5
- Modern JavaScript (ES2020+)

### Backend
- Node.js 18+
- Express 4.21.2
- MySQL2 3.11.5
- Nodemailer 6.10.0

### Database
- MySQL 8.0
- InnoDB Engine
- Foreign Key Constraints
- ACID Transactions

### System Requirements
- Windows 10/11 (64-bit)
- 4GB RAM minimum
- 2GB disk space
- Internet connection (initial setup)

---

## Documentation

### Included Documentation
- README.md - Project overview and quick start
- FEATURES.md - This complete feature list
- deployment/README.md - Installation guide
- Inline code comments
- API endpoint documentation

### Support Resources
- GitHub Issues for bug reports
- Email configuration guides
- Database backup procedures
- Common troubleshooting steps

---

© 2025 PalmExitGarage - Professional Auto Repair Shop Management System
