import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const MedicalRecords = () => {
  const { user } = useAuth();
  const [medicalRecords, setMedicalRecords] = useState([]);
  const [patients, setPatients] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [formData, setFormData] = useState({
    patient_id: '',
    doctor_id: user?.id || '',
    visit_date: new Date().toISOString().split('T')[0],
    diagnosis: '',
    prescription: '',
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, [user]);

  const fetchData = async () => {
    try {
      // Fetch patients for doctors
      if (user?.role === 'doctor') {
        const patientsResponse = await axios.get(`${API}/patients`);
        setPatients(patientsResponse.data);
      }

      // Fetch users for name mapping
      const usersResponse = await axios.get(`${API}/users`);
      setUsers(usersResponse.data);

      // Fetch medical records based on user role
      if (user?.role === 'patient') {
        // Get patient profile first
        const patientResponse = await axios.get(`${API}/patients`);
        const myPatient = patientResponse.data.find(p => p.user_id === user.id);
        if (myPatient) {
          const recordsResponse = await axios.get(`${API}/medical-records/patient/${myPatient.id}`);
          setMedicalRecords(recordsResponse.data);
        }
      } else {
        // For now, we'll need to implement a way to fetch all records for staff
        // This would require a new endpoint or modifications
        setMedicalRecords([]);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPatientRecords = async (patientId) => {
    try {
      const response = await axios.get(`${API}/medical-records/patient/${patientId}`);
      setMedicalRecords(response.data);
      setSelectedPatientId(patientId);
    } catch (error) {
      console.error('Error fetching patient records:', error);
    }
  };

  const handleCreateRecord = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/medical-records`, formData);
      setShowModal(false);
      setFormData({
        patient_id: '',
        doctor_id: user?.id || '',
        visit_date: new Date().toISOString().split('T')[0],
        diagnosis: '',
        prescription: '',
        notes: ''
      });
      if (selectedPatientId) {
        fetchPatientRecords(selectedPatientId);
      }
    } catch (error) {
      console.error('Error creating medical record:', error);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const getUserName = (userId) => {
    return users.find(u => u.id === userId)?.full_name || 'Unknown';
  };

  if (loading) {
    return <div className="loading-screen"><div className="loading-spinner"></div></div>;
  }

  if (user?.role === 'doctor') {
    return (
      <div>
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Medical Records</h1>
            <p className="text-gray-600">Manage patient medical records</p>
          </div>
          {selectedPatientId && (
            <button
              onClick={() => {
                setFormData({ ...formData, patient_id: selectedPatientId });
                setShowModal(true);
              }}
              className="btn btn-primary"
            >
              Add Record
            </button>
          )}
        </div>

        {!selectedPatientId ? (
          <div>
            <h2 className="text-lg font-semibold mb-4">Select a Patient</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {patients.map((patient) => {
                const patientUser = users.find(u => u.id === patient.user_id);
                return (
                  <div key={patient.id} className="card hover:shadow-lg transition-shadow cursor-pointer" 
                       onClick={() => fetchPatientRecords(patient.id)}>
                    <div className="card-body">
                      <h3 className="font-semibold">{patientUser?.full_name}</h3>
                      <p className="text-sm text-gray-600">ID: #{patient.id.slice(-6)}</p>
                      <p className="text-sm text-gray-600">{patient.gender}, Age: {new Date().getFullYear() - new Date(patient.date_of_birth).getFullYear()}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-center mb-4">
              <button
                onClick={() => {
                  setSelectedPatientId('');
                  setMedicalRecords([]);
                }}
                className="btn btn-outline btn-sm mr-4"
              >
                ← Back to Patients
              </button>
              <h2 className="text-lg font-semibold">
                Records for {getUserName(patients.find(p => p.id === selectedPatientId)?.user_id)}
              </h2>
            </div>

            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Visit Date</th>
                    <th>Diagnosis</th>
                    <th>Prescription</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {medicalRecords.map((record) => (
                    <tr key={record.id}>
                      <td>{record.visit_date}</td>
                      <td>{record.diagnosis}</td>
                      <td>{record.prescription}</td>
                      <td>{record.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {medicalRecords.length === 0 && (
              <div className="text-center py-8">
                <div className="text-4xl mb-4">📋</div>
                <p className="text-gray-600">No medical records found for this patient</p>
                <button
                  onClick={() => {
                    setFormData({ ...formData, patient_id: selectedPatientId });
                    setShowModal(true);
                  }}
                  className="btn btn-primary mt-4"
                >
                  Add First Record
                </button>
              </div>
            )}
          </div>
        )}

        {/* Add Record Modal */}
        {showModal && (
          <div className="modal-overlay" onClick={() => setShowModal(false)}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h2 className="modal-title">Add Medical Record</h2>
              </div>
              <div className="modal-body">
                <form onSubmit={handleCreateRecord}>
                  <div className="form-group">
                    <label className="form-label">Visit Date</label>
                    <input
                      type="date"
                      name="visit_date"
                      value={formData.visit_date}
                      onChange={handleChange}
                      className="form-input"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Diagnosis</label>
                    <textarea
                      name="diagnosis"
                      value={formData.diagnosis}
                      onChange={handleChange}
                      className="form-textarea"
                      rows="3"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Prescription</label>
                    <textarea
                      name="prescription"
                      value={formData.prescription}
                      onChange={handleChange}
                      className="form-textarea"
                      rows="3"
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Notes (Optional)</label>
                    <textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleChange}
                      className="form-textarea"
                      rows="2"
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
                      Add Record
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Patient view
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Medical Records</h1>
        <p className="text-gray-600">View your medical history and prescriptions</p>
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Visit Date</th>
              <th>Doctor</th>
              <th>Diagnosis</th>
              <th>Prescription</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {medicalRecords.map((record) => (
              <tr key={record.id}>
                <td>{record.visit_date}</td>
                <td>{getUserName(record.doctor_id)}</td>
                <td>{record.diagnosis}</td>
                <td>{record.prescription}</td>
                <td>{record.notes || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {medicalRecords.length === 0 && (
        <div className="text-center py-8">
          <div className="text-4xl mb-4">📋</div>
          <p className="text-gray-600">No medical records found</p>
          <p className="text-sm text-gray-500 mt-2">
            Your medical records will appear here after your doctor visits
          </p>
        </div>
      )}
    </div>
  );
};

export default MedicalRecords;