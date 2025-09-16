import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Billing = () => {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    patient_id: '',
    amount: '',
    description: ''
  });

  useEffect(() => {
    fetchInvoices();
    if (['admin', 'doctor', 'receptionist'].includes(user?.role)) {
      fetchPatients();
    }
  }, [user]);

  const fetchInvoices = async () => {
    try {
      const response = await axios.get(`${API}/invoices`);
      setInvoices(response.data);
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPatients = async () => {
    try {
      const response = await axios.get(`${API}/patients`);
      setPatients(response.data);
    } catch (error) {
      console.error('Error fetching patients:', error);
    }
  };

  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/invoices`, formData);
      setShowModal(false);
      setFormData({
        patient_id: '',
        amount: '',
        description: ''
      });
      fetchInvoices();
    } catch (error) {
      console.error('Error creating invoice:', error);
    }
  };

  const handlePayInvoice = async (invoiceId) => {
    try {
      await axios.put(`${API}/invoices/${invoiceId}/pay`);
      fetchInvoices();
    } catch (error) {
      console.error('Error paying invoice:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const getPatientName = (patientId) => {
    const patient = patients.find(p => p.id === patientId);
    return patient ? `Patient #${patient.id.slice(-6)}` : 'Unknown Patient';
  };

  if (loading) {
    return <div className="loading-screen"><div className="loading-spinner"></div></div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            {user?.role === 'patient' ? 'My Bills & Invoices' : 'Billing Management'}
          </h1>
          <p className="text-gray-600">
            {user?.role === 'patient' ? 'View and pay your medical bills' : 'Manage patient invoices and payments'}
          </p>
        </div>
        {['admin', 'doctor', 'receptionist'].includes(user?.role) && (
          <button
            onClick={() => setShowModal(true)}
            className="btn btn-primary"
          >
            Create Invoice
          </button>
        )}
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Invoice ID</th>
              {user?.role !== 'patient' && <th>Patient</th>}
              <th>Description</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id}>
                <td>#{invoice.id.slice(-8)}</td>
                {user?.role !== 'patient' && (
                  <td>{getPatientName(invoice.patient_id)}</td>
                )}
                <td>{invoice.description}</td>
                <td>${invoice.amount.toFixed(2)}</td>
                <td>
                  <span className={`status-badge ${invoice.status === 'paid' ? 'status-confirmed' : 'status-pending'}`}>
                    {invoice.status.toUpperCase()}
                  </span>
                </td>
                <td>{new Date(invoice.created_at).toLocaleDateString()}</td>
                <td>
                  {invoice.status === 'unpaid' && (
                    <button
                      onClick={() => handlePayInvoice(invoice.id)}
                      className="btn btn-success btn-sm"
                    >
                      {user?.role === 'patient' ? 'Pay Now' : 'Mark as Paid'}
                    </button>
                  )}
                  {invoice.status === 'paid' && (
                    <span className="text-sm text-green-600">
                      Paid on {new Date(invoice.paid_at).toLocaleDateString()}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {invoices.length === 0 && (
        <div className="text-center py-8">
          <div className="text-4xl mb-4">💳</div>
          <p className="text-gray-600">No invoices found</p>
          {['admin', 'doctor', 'receptionist'].includes(user?.role) && (
            <button
              onClick={() => setShowModal(true)}
              className="btn btn-primary mt-4"
            >
              Create First Invoice
            </button>
          )}
        </div>
      )}

      {/* Create Invoice Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Create Invoice</h2>
            </div>
            <div className="modal-body">
              <form onSubmit={handleCreateInvoice}>
                <div className="form-group">
                  <label className="form-label">Patient</label>
                  <select
                    name="patient_id"
                    value={formData.patient_id}
                    onChange={handleChange}
                    className="form-select"
                    required
                  >
                    <option value="">Select a patient</option>
                    {patients.map((patient) => (
                      <option key={patient.id} value={patient.id}>
                        Patient #{patient.id.slice(-6)} - {patient.gender}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Amount ($)</label>
                  <input
                    type="number"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    className="form-input"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    className="form-textarea"
                    rows="3"
                    placeholder="e.g., Consultation fee, Lab tests, Medication..."
                    required
                  />
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="btn btn-outline"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    Create Invoice
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Billing;