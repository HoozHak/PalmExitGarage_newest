import React from 'react';
import { Routes, Route } from 'react-router-dom';
import Estimate from './pages/Estimate.jsx';
import AddCustomer from './components/AddCustomer.jsx';
import AddVehicle from './components/AddVehicle.jsx';
import ExistingCustomer from './components/ExistingCustomer.jsx';
import InventoryManagerEnhanced from './components/InventoryManagerEnhanced.jsx';
import NewWorkOrder from './pages/NewWorkOrder.jsx';
import WorkOrderManagement from './pages/WorkOrderManagement.jsx';
import EmailSettings from './components/EmailSettings.jsx';
import Reports from './components/Reports.jsx';

import Home, { Vehicles, Help } from './pages/Home.jsx'

export default function App(){
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/vehicles" element={<Vehicles />} />
      <Route path="/help" element={<Help />} />
      <Route path="/estimate" element={<Estimate />} />
      <Route path="/customer/new" element={<AddCustomer />} />
      <Route path="/customer/existing" element={<ExistingCustomer />} />
      <Route path="/customer/add-vehicle" element={<AddVehicle />} />
      <Route path="/work-orders/new" element={<NewWorkOrder />} />
      <Route path="/work-orders" element={<WorkOrderManagement />} />
      <Route path="/inventory/edit" element={<InventoryManagerEnhanced />} />
      <Route path="/reports" element={<Reports />} />
      <Route path="/settings" element={<EmailSettings />} />
    </Routes>
  );
}
