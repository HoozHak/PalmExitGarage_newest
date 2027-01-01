import React, { useState, useEffect } from 'react';
import Navigation from './Navigation.jsx';
import {
  loadTimeSettings,
  saveTimeSettings,
  getCurrentTime,
  formatTimeForDisplay,
  getTimezoneDisplayName,
  getCommonTimezones,
  timeZoneObservesDST,
  toInputDateTime
} from '../utils/timeSettings.js';

const API_BASE = '/api';

function EmailSettings() {
  // Time settings state
  const [timeSettings, setTimeSettings] = useState({
    useCustomTime: false,
    customDate: '',
    customTime: '',
    timezone: 'America/New_York',
    autoDetectTimezone: true,
    enableDST: true
  });
  const [currentDisplayTime, setCurrentDisplayTime] = useState('');
  const [timeMessage, setTimeMessage] = useState('');
  const [timeError, setTimeError] = useState('');

  // Tax settings state
  const [taxSettings, setTaxSettings] = useState({
    tax_rate: 0.0875,
    state: 'CA',
    description: 'San Bernardino sales tax'
  });
  const [taxRateInput, setTaxRateInput] = useState('8.75'); // Separate state for input display
  const [taxMessage, setTaxMessage] = useState('');
  const [taxError, setTaxError] = useState('');
  const [isSavingTax, setIsSavingTax] = useState(false);

  useEffect(() => {
    loadTimeSettingsData();
    loadTaxSettings();
    updateDisplayTime();

    // Update display time every second
    const timeInterval = setInterval(updateDisplayTime, 1000);
    return () => clearInterval(timeInterval);
  }, []);

  const loadTimeSettingsData = () => {
    try {
      const settings = loadTimeSettings();
      setTimeSettings(settings);
      
      // If using custom time, populate the input fields
      if (settings.useCustomTime && settings.customDate && settings.customTime) {
        // Settings already contain the date and time strings
      } else if (settings.useCustomTime) {
        // Set to current time if custom time is enabled but no date/time set
        const current = getCurrentTime();
        const inputDateTime = toInputDateTime(current);
        setTimeSettings(prev => ({
          ...prev,
          customDate: inputDateTime.date,
          customTime: inputDateTime.time
        }));
      }
    } catch (error) {
      console.error('Error loading time settings:', error);
      setTimeError('Error loading time settings');
    }
  };

  const updateDisplayTime = () => {
    try {
      const displayTime = formatTimeForDisplay();
      setCurrentDisplayTime(displayTime);
    } catch (error) {
      console.error('Error updating display time:', error);
      setCurrentDisplayTime('Error loading time');
    }
  };

  const handleTimeSettingChange = (field, value) => {
    setTimeSettings(prev => ({
      ...prev,
      [field]: value
    }));
    
    // Clear any previous messages
    setTimeMessage('');
    setTimeError('');
  };

  const handleSaveTimeSettings = () => {
    setTimeMessage('');
    setTimeError('');
    
    try {
      // Validate custom time if enabled
      if (timeSettings.useCustomTime) {
        if (!timeSettings.customDate || !timeSettings.customTime) {
          setTimeError('Please set both date and time when using custom time');
          return;
        }
        
        // Validate date format
        const testDate = new Date(`${timeSettings.customDate}T${timeSettings.customTime}`);
        if (isNaN(testDate.getTime())) {
          setTimeError('Invalid date or time format');
          return;
        }
      }
      
      const success = saveTimeSettings(timeSettings);
      if (success) {
        setTimeMessage('Time settings saved successfully!');
        updateDisplayTime(); // Update the display immediately
      } else {
        setTimeError('Failed to save time settings');
      }
    } catch (error) {
      console.error('Error saving time settings:', error);
      setTimeError('Error saving time settings: ' + error.message);
    }
  };

  const handleResetToSystemTime = () => {
    const systemTime = new Date();
    const inputDateTime = toInputDateTime(systemTime);
    
    setTimeSettings(prev => ({
      ...prev,
      useCustomTime: false,
      customDate: inputDateTime.date,
      customTime: inputDateTime.time,
      autoDetectTimezone: true,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
    }));
    
    setTimeMessage('Reset to system time');
    setTimeError('');
  };

  // Tax Settings Functions
  const loadTaxSettings = async () => {
    try {
      const response = await fetch(`${API_BASE}/settings/tax`);
      if (!response.ok) throw new Error('Unable to read sales tax');
      const data = await response.json();
      setTaxSettings(data);
      setTaxRateInput((data.tax_rate * 100).toFixed(2));
    } catch (error) {
      console.error('Error loading tax settings:', error);
      setTaxError('Failed to load tax settings');
    }
  };

  const handleTaxSettingChange = (field, value) => {
    if (field === 'tax_rate') {
      // Handle tax rate input specially
      setTaxRateInput(value); // Update input display immediately
      // Convert percentage to decimal for storage
      const decimalValue = parseFloat(value) / 100;
      if (!isNaN(decimalValue)) {
        setTaxSettings(prev => ({
          ...prev,
          tax_rate: decimalValue
        }));
      }
    } else {
      setTaxSettings(prev => ({
        ...prev,
        [field]: value
      }));
    }
    // Clear messages when user makes changes
    setTaxMessage('');
    setTaxError('');
  };

  const saveTaxSettings = async () => {
    // Validate tax rate from input
    const taxRatePercent = parseFloat(taxRateInput);
    if (isNaN(taxRatePercent) || taxRatePercent < 0 || taxRatePercent > 100) {
      setTaxError('Tax rate must be between 0% and 100%');
      return;
    }
    
    const taxRateDecimal = taxRatePercent / 100;

    if (!taxSettings.state.trim()) {
      setTaxError('State is required');
      return;
    }

    setIsSavingTax(true);
    setTaxMessage('');
    setTaxError('');

    try {
      const response = await fetch(`${API_BASE}/settings/tax`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          tax_rate: taxRateDecimal,
          state: taxSettings.state.trim(),
          description: taxSettings.description.trim() || `${taxSettings.state} sales tax`
        })
      });

      if (response.ok) {
        const data = await response.json();
        setTaxSettings(data);
        setTaxRateInput((parseFloat(data.tax_rate || 0) * 100).toFixed(2));
        setTaxMessage('Tax settings saved successfully! New work orders will use this tax rate.');
      } else {
        const error = await response.json();
        setTaxError('Failed to save tax settings: ' + error.error);
      }
    } catch (error) {
      console.error('Error saving tax settings:', error);
      setTaxError('Network error: Could not save tax settings');
    } finally {
      setIsSavingTax(false);
    }
  };

  return (
    <div style={{
      backgroundColor: 'black',
      minHeight: '100vh',
      color: '#FFD329'
    }}>
      <Navigation />
      <div className="form-panel" style={{ padding: '20px' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          
          {/* Header */}
          <div style={{
            marginBottom: '30px'
          }}>
            <h2 style={{
              fontSize: '28px',
              color: '#FFD329',
              margin: 0,
              marginBottom: '10px'
            }}>
              ⚙️ Settings
            </h2>
            <p style={{ color: '#ccc', margin: 0 }}>
              Manage time and tax settings for work orders
            </p>
          </div>

          <p>To email a work order, choose Work Orders → View → Download PDF. Attach the file in your email app. No messages are sent automatically.</p>
          {/* Time & Date Settings Section */}
          <div className="form-panel" style={{
            backgroundColor: '#333',
            padding: '25px',
            borderRadius: '10px',
            marginBottom: '30px',
            border: '2px solid #FFD329'
          }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px', color: '#FFD329' }}>
              🕰️ Time & Date Settings
            </h3>

            {/* Current Time Display */}
            <div style={{
              backgroundColor: '#444',
              padding: '15px',
              borderRadius: '8px',
              marginBottom: '20px',
              border: '1px solid #666'
            }}>
              <div className="flow-row" style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span style={{ color: '#ccc' }}>Current Time:</span>
                <strong style={{ color: '#FFD329', fontSize: '18px' }}>
                  {currentDisplayTime}
                </strong>
              </div>
              {timeSettings.useCustomTime && (
                <div style={{
                  marginTop: '8px',
                  fontSize: '12px',
                  color: '#FF9800',
                  fontStyle: 'italic'
                }}>
                  ⚠️ Using custom time for work orders
                </div>
              )}
            </div>

            {/* Time Messages */}
            {timeMessage && (
              <div style={{
                backgroundColor: '#2d5a2d',
                color: '#90ee90',
                padding: '12px',
                borderRadius: '5px',
                marginBottom: '15px',
                border: '1px solid #4CAF50',
                fontSize: '14px'
              }}>
                {timeMessage}
              </div>
            )}

            {timeError && (
              <div style={{
                backgroundColor: '#5a2d2d',
                color: '#ff9999',
                padding: '12px',
                borderRadius: '5px',
                marginBottom: '15px',
                border: '1px solid #f44336',
                fontSize: '14px'
              }}>
                {timeError}
              </div>
            )}

            {/* Custom Time Toggle */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: 'bold'
              }}>
                <input
                  type="checkbox"
                  checked={timeSettings.useCustomTime}
                  onChange={(e) => handleTimeSettingChange('useCustomTime', e.target.checked)}
                  style={{
                    width: '18px',
                    height: '18px',
                    cursor: 'pointer'
                  }}
                />
                <span style={{ color: '#FFD329' }}>Use Custom Time for Work Orders</span>
              </label>
              <p style={{
                fontSize: '12px',
                color: '#ccc',
                margin: '5px 0 0 28px'
              }}>
                When enabled, work orders will use your custom date/time instead of the current system time
              </p>
            </div>

            {/* Custom Date and Time Inputs */}
            {timeSettings.useCustomTime && (
              <div className="form-panel" style={{
                backgroundColor: '#444',
                padding: '20px',
                borderRadius: '8px',
                marginBottom: '20px',
                border: '1px solid #666'
              }}>
                <div className="field-grid" style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '15px',
                  marginBottom: '15px'
                }}>
                  <div>
                    <label style={{
                      display: 'block',
                      marginBottom: '5px',
                      fontWeight: 'bold',
                      color: '#FFD329'
                    }}>
                      Custom Date
                    </label>
                    <input
                      type="date"
                      value={timeSettings.customDate}
                      onChange={(e) => handleTimeSettingChange('customDate', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px',
                        borderRadius: '5px',
                        border: '1px solid #666',
                        backgroundColor: '#555',
                        color: '#FFD329',
                        fontSize: '14px',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{
                      display: 'block',
                      marginBottom: '5px',
                      fontWeight: 'bold',
                      color: '#FFD329'
                    }}>
                      Custom Time
                    </label>
                    <input
                      type="time"
                      value={timeSettings.customTime}
                      onChange={(e) => handleTimeSettingChange('customTime', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px',
                        borderRadius: '5px',
                        border: '1px solid #666',
                        backgroundColor: '#555',
                        color: '#FFD329',
                        fontSize: '14px',
                        boxSizing: 'border-box'
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Timezone Settings */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                marginBottom: '8px',
                fontWeight: 'bold',
                color: '#FFD329'
              }}>
                Timezone
              </label>
              <select
                value={timeSettings.timezone}
                onChange={(e) => handleTimeSettingChange('timezone', e.target.value)}
                disabled={timeSettings.autoDetectTimezone}
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '5px',
                  border: '1px solid #666',
                  backgroundColor: timeSettings.autoDetectTimezone ? '#555' : '#444',
                  color: timeSettings.autoDetectTimezone ? '#999' : '#FFD329',
                  fontSize: '14px',
                  cursor: timeSettings.autoDetectTimezone ? 'not-allowed' : 'pointer',
                  boxSizing: 'border-box'
                }}
              >
                {getCommonTimezones().map(tz => (
                  <option key={tz} value={tz}>
                    {getTimezoneDisplayName(tz)}
                  </option>
                ))}
              </select>

              <div style={{ marginTop: '10px' }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}>
                  <input
                    type="checkbox"
                    checked={timeSettings.autoDetectTimezone}
                    onChange={(e) => handleTimeSettingChange('autoDetectTimezone', e.target.checked)}
                    style={{ cursor: 'pointer' }}
                  />
                  <span style={{ color: '#ccc' }}>Auto-detect timezone from system</span>
                </label>
              </div>

              <div style={{ marginTop: '8px' }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}>
                  <input
                    type="checkbox"
                    checked={timeSettings.enableDST}
                    onChange={(e) => handleTimeSettingChange('enableDST', e.target.checked)}
                    style={{ cursor: 'pointer' }}
                  />
                  <span style={{ color: '#ccc' }}>Enable automatic daylight saving time adjustments</span>
                </label>
                {timeSettings.enableDST && timeZoneObservesDST(timeSettings.timezone) && (
                  <div style={{
                    fontSize: '12px',
                    color: '#4CAF50',
                    marginLeft: '26px',
                    marginTop: '4px'
                  }}>
                    ✓ This timezone observes daylight saving time
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flow-row" style={{
              display: 'flex',
              gap: '15px',
              justifyContent: 'flex-start'
            }}>
              <button
                onClick={handleSaveTimeSettings}
                style={{
                  backgroundColor: '#FFD329',
                  color: 'black',
                  padding: '12px 24px',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer'
                }}
              >
                💾 Save Time Settings
              </button>

              <button
                onClick={handleResetToSystemTime}
                style={{
                  backgroundColor: '#666',
                  color: '#FFD329',
                  padding: '12px 24px',
                  fontSize: '14px',
                  border: '1px solid #888',
                  borderRadius: '5px',
                  cursor: 'pointer'
                }}
              >
                🔄 Reset to System Time
              </button>
            </div>
          </div>

          {/* Tax Settings Section */}
          <div className="form-panel" style={{
            backgroundColor: '#333',
            padding: '25px',
            borderRadius: '10px',
            marginBottom: '30px',
            border: '2px solid #FFD329'
          }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px', color: '#FFD329' }}>
              Sales Tax
            </h3>
            <p style={{ color: '#ccc', marginBottom: '20px', fontSize: '14px' }}>
              Use the combined city sales tax rate. State, county and district taxes are included.
            </p>

            {/* Tax Messages */}
            {taxMessage && (
              <div style={{
                backgroundColor: '#2d5a2d',
                color: '#90ee90',
                padding: '12px',
                borderRadius: '5px',
                marginBottom: '15px',
                border: '1px solid #4CAF50',
                fontSize: '14px'
              }}>
                {taxMessage}
              </div>
            )}

            {taxError && (
              <div style={{
                backgroundColor: '#5a2d2d',
                color: '#ff9999',
                padding: '12px',
                borderRadius: '5px',
                marginBottom: '15px',
                border: '1px solid #f44336',
                fontSize: '14px'
              }}>
                {taxError}
              </div>
            )}

            {/* Tax Rate Display */}
            <div style={{
              backgroundColor: '#444',
              padding: '15px',
              borderRadius: '8px',
              marginBottom: '20px',
              border: '1px solid #666'
            }}>
              <div className="flow-row" style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <span style={{ color: '#ccc' }}>Sales tax on parts:</span>
                <strong style={{ color: '#FFD329', fontSize: '18px' }}>
                  {(parseFloat(taxSettings.tax_rate || 0) * 100).toFixed(2)}% ({taxSettings.state || 'N/A'})
                </strong>
              </div>
              <div style={{
                fontSize: '12px',
                color: '#ccc',
                marginTop: '5px'
              }}>
                {taxSettings.description || 'No description'}
              </div>
            </div>

            {/* Tax Settings Form */}
            <div className="field-grid" style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '20px',
              marginBottom: '20px'
            }}>
              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: 'bold',
                  color: '#FFD329'
                }}>
                  Combined sales tax (%) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={taxRateInput}
                  onChange={(e) => handleTaxSettingChange('tax_rate', e.target.value)}
                  placeholder="8.75"
                  style={{
                    width: '100%',
                    padding: '12px',
                    borderRadius: '5px',
                    border: '1px solid #666',
                    backgroundColor: '#444',
                    color: '#FFD329',
                    fontSize: '16px',
                    boxSizing: 'border-box'
                  }}
                />
                <div style={{
                  fontSize: '12px',
                  color: '#ccc',
                  marginTop: '5px'
                }}>
                  Enter as percentage (e.g., 8.75 for 8.75%)
                </div>
              </div>

              <div>
                <label style={{
                  display: 'block',
                  marginBottom: '8px',
                  fontWeight: 'bold',
                  color: '#FFD329'
                }}>
                  State/Region *
                </label>
                <input
                  type="text"
                  value={taxSettings.state || ''}
                  onChange={(e) => handleTaxSettingChange('state', e.target.value)}
                  placeholder="CA"
                  maxLength="50"
                  style={{
                    width: '100%',
                    padding: '12px',
                    borderRadius: '5px',
                    border: '1px solid #666',
                    backgroundColor: '#444',
                    color: '#FFD329',
                    fontSize: '16px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={{
                display: 'block',
                marginBottom: '8px',
                fontWeight: 'bold',
                color: '#FFD329'
              }}>
                Description (optional)
              </label>
              <input
                type="text"
                value={taxSettings.description || ''}
                onChange={(e) => handleTaxSettingChange('description', e.target.value)}
                placeholder="San Bernardino sales tax"
                maxLength="255"
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '5px',
                  border: '1px solid #666',
                  backgroundColor: '#444',
                  color: '#FFD329',
                  fontSize: '16px',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            {/* Save Button */}
            <div style={{ textAlign: 'left' }}>
              <button
                onClick={saveTaxSettings}
                disabled={isSavingTax}
                style={{
                  backgroundColor: isSavingTax ? '#666' : '#4CAF50',
                  color: 'white',
                  padding: '12px 24px',
                  fontSize: '16px',
                  fontWeight: 'bold',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: isSavingTax ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px'
                }}
              >
                {isSavingTax ? (
                  <>
                    <span>⏳</span>
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <span>💾</span>
                    <span>Save Tax Settings</span>
                  </>
                )}
              </button>
            </div>

            {/* Info Box */}
            <div style={{
              backgroundColor: '#2a2a2a',
              padding: '15px',
              borderRadius: '8px',
              marginTop: '20px',
              border: '1px solid #555'
            }}>
              <div style={{
                color: '#FFD329',
                fontWeight: 'bold',
                marginBottom: '8px'
              }}>
                ℹ️ Important Information
              </div>
              <ul style={{ color: '#ccc', fontSize: '13px', margin: 0, paddingLeft: '20px' }}>
                <li>New quotes and work orders apply sales tax to parts only.</li>
                <li>Existing work orders will keep their original tax rates</li>
                <li>Ordinary repair labor and installation on used vehicles are excluded.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default EmailSettings;