import CustomerEmail, {emailNotice} from './CustomerEmail.jsx';
import WorkOrderSignature, { DownloadOrder } from './WorkOrderSignature.jsx';
import React, { useState, useEffect } from 'react';

const API_BASE = '/api';

function WorkOrderDetail({ workOrderId, onClose, onDeleted, onStatusChanged }) {
  const [workOrderData, setWorkOrderData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [emailOpen,setEmailOpen] = useState(false);
  const [notice,setNotice] = useState('');
  const [signing, setSigning] = useState(false);

  useEffect(() => {
    if (workOrderId) {
      loadWorkOrderDetails();
    }
  }, [workOrderId]);

  const loadWorkOrderDetails = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/work-orders/${workOrderId}`);
      if (response.ok) {
        const data = await response.json();
        setWorkOrderData(data);
      } else {
        setError('Failed to load work order details');
      }
    } catch (error) {
      console.error('Error loading work order:', error);
      setError('Network error: Could not connect to server');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await fetch(`${API_BASE}/work-orders/${workOrderId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        onDeleted && onDeleted(workOrderId);
        onClose();
      } else {
        const error = await response.json();
        alert('Error deleting work order: ' + error.message);
      }
    } catch (error) {
      console.error('Error deleting work order:', error);
      alert('Network error: Could not delete work order');
    } finally {
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };


  const handleStatusChange = async (newStatus) => {
    // Validate workflow: cannot skip Approved status
    if (workOrderData?.workOrder?.status === 'Estimate' && (newStatus === 'Started' || newStatus === 'Complete')) {
      alert(
        '⚠️ Work Order Must Be Approved First\n\n' +
        'You cannot change from Estimate directly to Started or Complete.\n\n' +
        'Please change the status to "Approved" first, then proceed to "Started" or "Complete".\n\n' +
        'This ensures inventory is properly tracked and deducted.'
      );
      return;
    }
    

    await updateWorkOrderStatus(newStatus);
  };
  
  const updateWorkOrderStatus = async (newStatus) => {
    setIsUpdatingStatus(true);
    try {
      const response = await fetch(`${API_BASE}/work-orders/${workOrderId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });
      
      if (response.ok) {
        setNotice(emailNotice((await response.json()).email_state));
        // Reload work order data to show updated status
        loadWorkOrderDetails();
        // Notify parent component that status has changed
        if (onStatusChanged) {
          onStatusChanged(workOrderId, newStatus);
        }
      } else {
        const error = await response.json();
        alert('Error updating status: ' + (error.message || error.error));
      }
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Network error: Could not update status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };
  

  const formatCurrency = (cents) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(cents / 100);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Estimate': return '#FFD329';
      case 'Approved': return '#4CAF50';
      case 'Started': return '#FF9800';
      case 'Complete': return '#2196F3';
      case 'Cancelled': return '#f44336';
      default: return '#ccc';
    }
  };

  if (isLoading) {
    return (
      <div className="form-panel" style={{
        backgroundColor: '#333',
        borderRadius: '10px',
        padding: '40px',
        textAlign: 'center',
        color: '#FFD329'
      }}>
        <div style={{ fontSize: '18px' }}>Loading work order details...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="form-panel" style={{
        backgroundColor: '#333',
        borderRadius: '10px',
        padding: '40px',
        textAlign: 'center',
        color: '#f44336'
      }}>
        <div style={{ fontSize: '18px', marginBottom: '20px' }}>{error}</div>
        <button
          onClick={onClose}
          style={{
            backgroundColor: '#666',
            color: '#FFD329',
            padding: '10px 20px',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer'
          }}
        >
          Close
        </button>
      </div>
    );
  }

  if (!workOrderData) {
    return null;
  }

  const { workOrder, parts, labor } = workOrderData;

  return (
    <div className="order-view" style={{
      backgroundColor: '#333',
      borderRadius: '10px',
      padding: '30px',
      maxHeight: '80vh',
      overflowY: 'auto',
      color: '#FFD329'
    }}>
      {/* Header */}
      <div className="order-heading" style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start', flexWrap:'wrap', gap:'12px',
        marginBottom: '25px'
      }}>
        <div>
          <h2 style={{
            margin: '0 0 10px 0',
            color: '#FFD329',
            fontSize: '24px'
          }}>
            Work Order #{workOrder.work_order_id}
          </h2>
          <div style={{
            backgroundColor: getStatusColor(workOrder.status),
            color: workOrder.status === 'Estimate' ? 'black' : 'white',
            padding: '6px 12px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 'bold',
            textTransform: 'uppercase',
            width: 'fit-content',
            marginBottom: '10px'
          }}>
            {workOrder.status}
          </div>
          <div style={{ color: '#ccc', fontSize: '14px' }}>
            Created: {formatDate(workOrder.created_at)}
          </div>
          
          {/* Status Selector */}
          <div style={{ marginTop: '15px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '5px', 
              fontSize: '14px', 
              fontWeight: 'bold',
              color: '#FFD329'
            }}>
              Change Status:
            </label>
            <select
              value={workOrder.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              disabled={isUpdatingStatus}
              style={{
                padding: '8px 12px',
                borderRadius: '5px',
                border: '1px solid #666',
                backgroundColor: '#555',
                color: '#FFD329',
                fontSize: '14px',
                cursor: isUpdatingStatus ? 'not-allowed' : 'pointer'
              }}
            >
              <option value="Estimate">Estimate</option>
              <option value="Approved">Approved</option>
              <option value="Started">Started</option>
              <option value="Complete">Complete</option>
              <option value="Cancelled">Cancelled</option>
            </select>
            {isUpdatingStatus && (
              <div style={{ fontSize: '12px', color: '#ccc', marginTop: '5px' }}>
                Updating status...
              </div>
            )}
          </div>
        </div>
        <div className="order-buttons" style={{ display: 'flex', flexWrap:'wrap', gap: '10px' }}>
          <DownloadOrder id={workOrderId}/>
          <button type="button" className="order-action" onClick={()=>setEmailOpen(true)}>Email customer</button>
          {emailOpen && <CustomerEmail id={workOrderId} close={()=>setEmailOpen(false)}/>}
          {!workOrder.signature_data && ['Estimate','Approved'].includes(workOrder.status) &&
            <button className="order-action" onClick={()=>setSigning(true)}>Get signature</button>}
          <button
            className="order-delete" onClick={() => setShowDeleteConfirm(true)}
            style={{
              backgroundColor: '#f44336',
              color: 'white',
              padding: '8px 16px',
              fontSize: '14px',
              fontWeight: 'bold',
              border: 'none',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting...' : '🗑️ Delete'}
          </button>
          <button
            onClick={onClose}
            style={{
              backgroundColor: '#666',
              color: '#FFD329',
              padding: '8px 16px',
              fontSize: '14px',
              fontWeight: 'bold',
              border: '1px solid #888',
              borderRadius: '5px',
              cursor: 'pointer'
            }}
          >
            ✕ Close
          </button>
        </div>
      </div>

      <p style={{color:'#eee'}}>{notice || 'Choose Email customer to preview a message or check email history.'}</p>
      {/* Customer & Vehicle Info */}
      <div className="field-grid" style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '25px',
        marginBottom: '25px'
      }}>
        <div className="form-panel" style={{
          backgroundColor: '#444',
          padding: '20px',
          borderRadius: '8px'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#FFD329' }}>Customer Information</h3>
          <p><strong>Name:</strong> {workOrder.customer_name}</p>
          <p><strong>Phone:</strong> {workOrder.customer_phone}</p>
          {workOrder.customer_email && (
            <p><strong>Email:</strong> {workOrder.customer_email}</p>
          )}
        </div>
        <div className="form-panel" style={{
          backgroundColor: '#444',
          padding: '20px',
          borderRadius: '8px'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#FFD329' }}>Vehicle Information</h3>
          <p><strong>Vehicle:</strong> {workOrder.vehicle_desc}</p>
          {workOrder.license_plate && (
            <p><strong>License Plate:</strong> {workOrder.license_plate}</p>
          )}
          {workOrder.vin && (
            <p><strong>VIN:</strong> {workOrder.vin}</p>
          )}
          {workOrder.mileage && (
            <p><strong>Mileage:</strong> {workOrder.mileage.toLocaleString()} miles</p>
          )}
        </div>
      </div>

      {/* Parts Section */}
      {parts && parts.length > 0 && (
        <div className="form-panel" style={{
          backgroundColor: '#444',
          padding: '20px',
          borderRadius: '8px',
          marginBottom: '25px'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#FFD329' }}>Parts ({parts.length})</h3>
          <div style={{ display: 'grid', gap: '10px' }}>
            {parts.map((part, index) => (
              <div className="charge-line"
                key={index}
                style={{
                  backgroundColor: '#555',
                  padding: '15px',
                  borderRadius: '5px',
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr 1fr',
                  gap: '15px',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontWeight: 'bold' }}>
                    {part.brand} {part.item}
                  </div>
                  <div style={{ color: '#ccc', fontSize: '12px' }}>
                    Part #: {part.part_number}
                  </div>
                  {part.description && (
                    <div style={{ color: '#ccc', fontSize: '12px' }}>
                      {part.description}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'center' }}>
                  Qty: {part.quantity}
                </div>
                <div style={{ textAlign: 'center' }}>
                  {formatCurrency(part.cost_cents)} each
                </div>
                <div style={{ textAlign: 'right', fontWeight: 'bold' }}>
                  {formatCurrency(part.cost_cents * part.quantity)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Labor Section */}
      {labor && labor.length > 0 && (
        <div className="form-panel" style={{
          backgroundColor: '#444',
          padding: '20px',
          borderRadius: '8px',
          marginBottom: '25px'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#FFD329' }}>Labor ({labor.length})</h3>
          <div style={{ display: 'grid', gap: '10px' }}>
            {labor.map((laborItem, index) => (
              <div className="charge-line"
                key={index}
                style={{
                  backgroundColor: '#555',
                  padding: '15px',
                  borderRadius: '5px',
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr 1fr',
                  gap: '15px',
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontWeight: 'bold' }}>
                    {laborItem.labor_name}
                  </div>
                  {laborItem.description && (
                    <div style={{ color: '#ccc', fontSize: '12px' }}>
                      {laborItem.description}
                    </div>
                  )}
                  {laborItem.estimated_time_hours && (
                    <div style={{ color: '#ccc', fontSize: '12px' }}>
                      Est. Time: {laborItem.estimated_time_hours}h
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'center' }}>
                  Qty: {laborItem.quantity}
                </div>
                <div style={{ textAlign: 'center' }}>
                  {formatCurrency(laborItem.cost_cents)} each
                </div>
                <div style={{ textAlign: 'right', fontWeight: 'bold' }}>
                  {formatCurrency(laborItem.cost_cents * laborItem.quantity)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Totals */}
      <div className="form-panel" style={{
        backgroundColor: '#444',
        padding: '20px',
        borderRadius: '8px',
        marginBottom: '25px'
      }}>
        <h3 style={{ margin: '0 0 15px 0', color: '#FFD329' }}>Totals</h3>
        <div className="order-totals" style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: '10px',
          fontSize: '16px'
        }}>
          {workOrder.taxable_sales_cents != null && <>
            <div>Parts:</div><strong>{formatCurrency(workOrder.taxable_sales_cents)}</strong>
            <div>Labor:</div><strong>{formatCurrency(workOrder.subtotal_cents - workOrder.taxable_sales_cents)}</strong>
          </>}
          <div>Subtotal:</div>
          <div style={{ fontWeight: 'bold' }}>
            {formatCurrency(workOrder.subtotal_cents)}
          </div>
          <div>Sales tax{workOrder.taxable_sales_cents != null ? " on parts" : ""} ({(workOrder.tax_rate * 100).toFixed(2)}%):</div>
          <div style={{ fontWeight: 'bold' }}>
            {formatCurrency(workOrder.tax_cents)}
          </div>
          <div style={{ 
            borderTop: '1px solid #666', 
            paddingTop: '10px',
            fontSize: '18px',
            color: '#FFD329'
          }}>
            Total:
          </div>
          <div style={{ 
            borderTop: '1px solid #666',
            paddingTop: '10px',
            fontSize: '18px',
            fontWeight: 'bold',
            color: '#FFD329'
          }}>
            {formatCurrency(workOrder.total_cents)}
          </div>
        </div>
      </div>

      {/* Notes */}
      {workOrder.notes && (
        <div className="form-panel" style={{
          backgroundColor: '#444',
          padding: '20px',
          borderRadius: '8px',
          marginBottom: '25px'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#FFD329' }}>Notes</h3>
          <div style={{ color: '#ccc', lineHeight: 1.5 }}>
            {workOrder.notes}
          </div>
        </div>
      )}

      {/* Signature Information */}
      {workOrder.signature_data && (
        <div className="form-panel" style={{
          backgroundColor: '#444',
          padding: '20px',
          borderRadius: '8px'
        }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#FFD329' }}>Customer Signature</h3>
          
          {/* Signature Image */}
          <div className="form-panel" style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '8px',
            border: '2px solid #666',
            marginBottom: '20px',
            textAlign: 'center'
          }}>
            <img 
              src={workOrder.signature_data}
              alt="Customer Signature"
              style={{
                maxWidth: '100%',
                maxHeight: '200px',
                borderRadius: '4px'
              }}
            />
          </div>
          
          {/* Signature Details */}
          <div className="field-grid" style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: '15px',
            fontSize: '14px'
          }}>
            <div>
              <strong>Signed by:</strong><br />
              <span style={{ color: '#ccc' }}>{workOrder.customer_signature_name}</span>
            </div>
            <div>
              <strong>Signature Type:</strong><br />
              <span style={{ color: '#ccc' }}>
                {workOrder.signature_type === 'typed' ? '📝 Electronic Signature' : '✍️ Hand Drawn'}
              </span>
            </div>
            <div>
              <strong>Signed Date:</strong><br />
              <span style={{ color: '#ccc' }}>
                {workOrder.signed_date ? formatDate(workOrder.signed_date) : 'Not signed'}
              </span>
            </div>
          </div>
        </div>
      )}

      {signing && <WorkOrderSignature data={workOrderData} cancel={()=>setSigning(false)} done={()=>{
        setSigning(false);
        loadWorkOrderDetails();
        onStatusChanged?.(workOrderId,'Approved');
      }}/>}
      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="confirm-layer" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000
        }}>
          <div className="form-panel" style={{
            backgroundColor: '#333',
            padding: '30px',
            borderRadius: '10px',
            textAlign: 'center',
            maxWidth: '400px'
          }}>
            <h3 style={{ color: '#f44336', marginTop: 0 }}>Confirm Deletion</h3>
            <p style={{ color: '#FFD329', marginBottom: '25px' }}>
              Are you sure you want to delete Work Order #{workOrder.work_order_id}? 
              This action cannot be undone.
            </p>
            <div className="flow-row" style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                style={{
                  backgroundColor: '#f44336',
                  color: 'white',
                  padding: '12px 24px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer'
                }}
              >
                {isDeleting ? 'Deleting...' : 'Yes, Delete'}
              </button>
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={isDeleting}
                style={{
                  backgroundColor: '#666',
                  color: '#FFD329',
                  padding: '12px 24px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  border: '1px solid #888',
                  borderRadius: '5px',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkOrderDetail;