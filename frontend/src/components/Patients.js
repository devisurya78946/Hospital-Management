import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Patients = () => {
  const { user } = useAuth();
  const [patients, setPatients] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    fetchPatients();
    fetchUsers();
  }, []);

  const fetchPatients = async () => {
    try {
      const response = await axios.get(`${API}/patients`);
      setPatients(response.data);
    } catch (error) {
      console.error('Error fetching patients:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get(`${API}/users`);
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const getPatientUser = (userId) => {
    return users.find(u => u.id === userId) || {};
  };

  const handleViewPatient = (patient) => {
    setSelectedPatient(patient);
    setShowModal(true);
  };

  if (loading) {
    return <div className="loading-screen"><div className="loading-spinner"></div></div>;
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Patients</h1>
        <p className="text-gray-600">Manage patient records and information</p>
      </div>

      <div className="table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Patient ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Age</th>
              <th>Gender</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((patient) => {
              const patientUser = getPatientUser(patient.user_id);
              const birthDate = new Date(patient.date_of_birth);
              const age = new Date().getFullYear() - birthDate.getFullYear();
              
              return (
                <tr key={patient.id}>
                  <td>#{patient.id.slice(-6)}</td>
                  <td>{patientUser.full_name}</td>
                  <td>{patientUser.email}</td>
                  <td>{patientUser.phone}</td>
                  <td>{age}</td>
                  <td className="capitalize">{patient.gender}</td>
                  <td>
                    <button
                      onClick={() => handleViewPatient(patient)}
                      className="btn btn-primary btn-sm"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {patients.length === 0 && (
        <div className="text-center py-8">
          <div className="text-4xl mb-4">👥</div>
          <p className="text-gray-600">No patients found</p>
        </div>
      )}

      {/* Patient Details Modal */}
      {showModal && selectedPatient && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Patient Details</h2>
            </div>
            <div className="modal-body">
              {(() => {
                const patientUser = getPatientUser(selectedPatient.user_id);
                const birthDate = new Date(selectedPatient.date_of_birth);
                const age = new Date().getFullYear() - birthDate.getFullYear();
                
                return (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2" style={{ gap: '1rem' }}>
                      <div>
                        <label className="form-label">Full Name</label>
                        <p className="text-gray-900">{patientUser.full_name}</p>
                      </div>
                      <div>
                        <label className="form-label">Patient ID</label>
                        <p className="text-gray-900">#{selectedPatient.id.slice(-6)}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2" style={{ gap: '1rem' }}>
                      <div>
                        <label className="form-label">Email</label>
                        <p className="text-gray-900">{patientUser.email}</p>
                      </div>
                      <div>
                        <label className="form-label">Phone</label>
                        <p className="text-gray-900">{patientUser.phone}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2" style={{ gap: '1rem' }}>
                      <div>
                        <label className="form-label">Date of Birth</label>
                        <p className="text-gray-900">{selectedPatient.date_of_birth} (Age: {age})</p>
                      </div>
                      <div>
                        <label className="form-label">Gender</label>
                        <p className="text-gray-900 capitalize">{selectedPatient.gender}</p>
                      </div>
                    </div>

                    <div>
                      <label className="form-label">Address</label>
                      <p className="text-gray-900">{selectedPatient.address}</p>
                    </div>

                    <div>
                      <label className="form-label">Emergency Contact</label>
                      <p className="text-gray-900">{selectedPatient.emergency_contact}</p>
                    </div>

                    {selectedPatient.blood_type && (
                      <div>
                        <label className="form-label">Blood Type</label>
                        <p className="text-gray-900">{selectedPatient.blood_type}</p>
                      </div>
                    )}

                    {selectedPatient.allergies && (
                      <div>
                        <label className="form-label">Allergies</label>
                        <p className="text-gray-900">{selectedPatient.allergies}</p>
                      </div>
                    )}

                    {selectedPatient.medical_history && (
                      <div>
                        <label className="form-label">Medical History</label>
                        <p className="text-gray-900">{selectedPatient.medical_history}</p>
                      </div>
                    )}

                    <div>
                      <label className="form-label">Registration Date</label>
                      <p className="text-gray-900">
                        {new Date(selectedPatient.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>
            <div className="modal-footer">
              <button
                onClick={() => setShowModal(false)}
                className="btn btn-outline"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Patients;