import React, { useState, useEffect } from 'react';
import { useAuth } from '../App';
import { Link } from 'react-router-dom';
import axios from 'axios';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Dashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recentAppointments, setRecentAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Fetch stats for admin, doctor, receptionist
        if (['admin', 'doctor', 'receptionist'].includes(user?.role)) {
          const statsResponse = await axios.get(`${API}/dashboard/stats`);
          setStats(statsResponse.data);
        }

        // Fetch recent appointments
        const appointmentsResponse = await axios.get(`${API}/appointments`);
        setRecentAppointments(appointmentsResponse.data.slice(0, 5));
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [user]);

  if (loading) {
    return <div className="loading-screen"><div className="loading-spinner"></div></div>;
  }

  const renderPatientDashboard = () => (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Welcome back, {user?.full_name}
        </h1>
        <p className="text-gray-600">Manage your health records and appointments</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <Link to="/appointments" className="card hover:shadow-lg transition-shadow">
          <div className="card-body text-center">
            <div className="text-4xl mb-4">📅</div>
            <h3 className="text-lg font-semibold mb-2">My Appointments</h3>
            <p className="text-gray-600 text-sm">View and book appointments</p>
          </div>
        </Link>

        <Link to="/medical-records" className="card hover:shadow-lg transition-shadow">
          <div className="card-body text-center">
            <div className="text-4xl mb-4">📋</div>
            <h3 className="text-lg font-semibold mb-2">Medical Records</h3>
            <p className="text-gray-600 text-sm">Access your health records</p>
          </div>
        </Link>

        <Link to="/billing" className="card hover:shadow-lg transition-shadow">
          <div className="card-body text-center">
            <div className="text-4xl mb-4">💳</div>
            <h3 className="text-lg font-semibold mb-2">My Bills</h3>
            <p className="text-gray-600 text-sm">View and pay invoices</p>
          </div>
        </Link>

        <div className="card">
          <div className="card-body text-center">
            <div className="text-4xl mb-4">🏥</div>
            <h3 className="text-lg font-semibold mb-2">Hospital Info</h3>
            <p className="text-gray-600 text-sm">Contact: (555) 123-4567</p>
          </div>
        </div>
      </div>

      {recentAppointments.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h2 className="text-xl font-semibold mb-4">Recent Appointments</h2>
          </div>
          <div className="card-body">
            <div className="space-y-4">
              {recentAppointments.map((appointment) => (
                <div key={appointment.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                  <div>
                    <p className="font-medium">{appointment.appointment_date}</p>
                    <p className="text-sm text-gray-600">{appointment.reason}</p>
                  </div>
                  <span className={`status-badge status-${appointment.status}`}>
                    {appointment.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const renderStaffDashboard = () => (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Dashboard - {user?.role?.charAt(0).toUpperCase() + user?.role?.slice(1)}
        </h1>
        <p className="text-gray-600">Hospital management overview</p>
      </div>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="stats-card">
            <div className="stats-number">{stats.total_patients}</div>
            <div className="stats-label">Total Patients</div>
          </div>
          <div className="stats-card success">
            <div className="stats-number">{stats.completed_appointments}</div>
            <div className="stats-label">Completed Appointments</div>
          </div>
          <div className="stats-card warning">
            <div className="stats-number">{stats.pending_appointments}</div>
            <div className="stats-label">Pending Appointments</div>
          </div>
          <div className="stats-card success">
            <div className="stats-number">${stats.total_revenue?.toFixed(2) || '0.00'}</div>
            <div className="stats-label">Total Revenue</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        <Link to="/appointments" className="card hover:shadow-lg transition-shadow">
          <div className="card-body text-center">
            <div className="text-4xl mb-4">📅</div>
            <h3 className="text-lg font-semibold mb-2">Appointments</h3>
            <p className="text-gray-600 text-sm">Manage appointments</p>
          </div>
        </Link>

        <Link to="/patients" className="card hover:shadow-lg transition-shadow">
          <div className="card-body text-center">
            <div className="text-4xl mb-4">👥</div>
            <h3 className="text-lg font-semibold mb-2">Patients</h3>
            <p className="text-gray-600 text-sm">View patient records</p>
          </div>
        </Link>

        {['doctor', 'nurse'].includes(user?.role) && (
          <Link to="/medical-records" className="card hover:shadow-lg transition-shadow">
            <div className="card-body text-center">
              <div className="text-4xl mb-4">📋</div>
              <h3 className="text-lg font-semibold mb-2">Medical Records</h3>
              <p className="text-gray-600 text-sm">Patient health records</p>
            </div>
          </Link>
        )}

        {user?.role === 'admin' && (
          <Link to="/admin" className="card hover:shadow-lg transition-shadow">
            <div className="card-body text-center">
              <div className="text-4xl mb-4">⚙️</div>
              <h3 className="text-lg font-semibold mb-2">Admin Panel</h3>
              <p className="text-gray-600 text-sm">System administration</p>
            </div>
          </Link>
        )}

        <Link to="/billing" className="card hover:shadow-lg transition-shadow">
          <div className="card-body text-center">
            <div className="text-4xl mb-4">💳</div>
            <h3 className="text-lg font-semibold mb-2">Billing</h3>
            <p className="text-gray-600 text-sm">Manage invoices & payments</p>
          </div>
        </Link>
      </div>

      {recentAppointments.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h2 className="text-xl font-semibold mb-4">Recent Appointments</h2>
          </div>
          <div className="card-body">
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Patient</th>
                    <th>Reason</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAppointments.map((appointment) => (
                    <tr key={appointment.id}>
                      <td>{appointment.appointment_date}</td>
                      <td>{appointment.appointment_time}</td>
                      <td>Patient #{appointment.patient_id.slice(-6)}</td>
                      <td>{appointment.reason}</td>
                      <td>
                        <span className={`status-badge status-${appointment.status}`}>
                          {appointment.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return user?.role === 'patient' ? renderPatientDashboard() : renderStaffDashboard();
};

export default Dashboard;