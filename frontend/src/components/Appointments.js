import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Appointments = () => {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [formData, setFormData] = useState({
    doctor_id: '',
    appointment_date: '',
    appointment_time: '',
    reason: ''
  });

  useEffect(() => {
    fetchAppointments();
    if (user?.role === 'patient') {
      fetchDoctors();
    }
  }, [user]);

  const fetchAppointments = async () => {
    try {
      const response = await axios.get(`${API}/appointments`);
      setAppointments(response.data);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await axios.get(`${API}/users`);
      const doctorUsers = response.data.filter(user => user.role === 'doctor');
      setDoctors(doctorUsers);
    } catch (error) {
      console.error('Error fetching doctors:', error);
    }
  };

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/appointments`, formData);
      setShowModal(false);
      setFormData({
        doctor_id: '',
        appointment_date: '',
        appointment_time: '',
        reason: ''
      });
      fetchAppointments();
    } catch (error) {
      console.error('Error booking appointment:', error);
    }
  };

  const handleUpdateStatus = async (appointmentId, status, notes = '') => {
    try {
      await axios.put(`${API}/appointments/${appointmentId}`, { status, notes });
      fetchAppointments();
      setSelectedAppointment(null);
    } catch (error) {
      console.error('Error updating appointment:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  if (loading) {
    return <div className="loading-screen"><div className="loading-spinner"></div></div>;
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Appointments</h1>
          <p className="text-gray-600">
            {user?.role === 'patient' ? 'Book and manage your appointments' : 'Manage patient appointments'}
          </p>
        </div>
        {user?.role === 'patient' && (
          <button
            onClick={() => setShowModal(true)}
            className="btn btn-primary"
          >
            Book Appointment
          </button>
        )}
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Time</th>
              {user?.role !== 'patient' && <th>Patient ID</th>}
              {user?.role === 'patient' && <th>Doctor</th>}
              <th>Reason</th>
              <th>Status</th>
              {['doctor', 'receptionist'].includes(user?.role) && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {appointments.map((appointment) => (
              <tr key={appointment.id}>
                <td>{appointment.appointment_date}</td>
                <td>{appointment.appointment_time}</td>
                {user?.role !== 'patient' && (
                  <td>#{appointment.patient_id.slice(-6)}</td>
                )}
                {user?.role === 'patient' && (
                  <td>{doctors.find(d => d.id === appointment.doctor_id)?.full_name || 'Unknown Doctor'}</td>
                )}
                <td>{appointment.reason}</td>
                <td>
                  <span className={`status-badge status-${appointment.status}`}>
                    {appointment.status}
                  </span>
                </td>
                {['doctor', 'receptionist'].includes(user?.role) && (
                  <td>
                    <div className="flex space-x-2">
                      {appointment.status === 'pending' && (
                        <>
                          <button
                            onClick={() => handleUpdateStatus(appointment.id, 'confirmed')}
                            className="btn btn-success btn-sm"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(appointment.id, 'cancelled')}
                            className="btn btn-danger btn-sm"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {appointment.status === 'confirmed' && (
                        <button
                          onClick={() => handleUpdateStatus(appointment.id, 'completed')}
                          className="btn btn-primary btn-sm"
                        >
                          Complete
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {appointments.length === 0 && (
        <div className="text-center py-8">
          <div className="text-4xl mb-4">📅</div>
          <p className="text-gray-600">No appointments found</p>
          {user?.role === 'patient' && (
            <button
              onClick={() => setShowModal(true)}
              className="btn btn-primary mt-4"
            >
              Book Your First Appointment
            </button>
          )}
        </div>
      )}

      {/* Book Appointment Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Book Appointment</h2>
            </div>
            <div className="modal-body">
              <form onSubmit={handleBookAppointment}>
                <div className="form-group">
                  <label className="form-label">Doctor</label>
                  <select
                    name="doctor_id"
                    value={formData.doctor_id}
                    onChange={handleChange}
                    className="form-select"
                    required
                  >
                    <option value="">Select a doctor</option>
                    {doctors.map((doctor) => (
                      <option key={doctor.id} value={doctor.id}>
                        {doctor.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2" style={{ gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Date</label>
                    <input
                      type="date"
                      name="appointment_date"
                      value={formData.appointment_date}
                      onChange={handleChange}
                      className="form-input"
                      min={new Date().toISOString().split('T')[0]}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Time</label>
                    <select
                      name="appointment_time"
                      value={formData.appointment_time}
                      onChange={handleChange}
                      className="form-select"
                      required
                    >
                      <option value="">Select time</option>
                      <option value="09:00">09:00 AM</option>
                      <option value="10:00">10:00 AM</option>
                      <option value="11:00">11:00 AM</option>
                      <option value="14:00">02:00 PM</option>
                      <option value="15:00">03:00 PM</option>
                      <option value="16:00">04:00 PM</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Reason for Visit</label>
                  <textarea
                    name="reason"
                    value={formData.reason}
                    onChange={handleChange}
                    className="form-textarea"
                    rows="3"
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
                    Book Appointment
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

export default Appointments;