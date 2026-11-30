import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ToastProvider } from './components.jsx';

import Landing from './pages/Landing.jsx';
import PromptLibrary from './pages/PromptLibrary.jsx';
import Help from './pages/Help.jsx';

import Login from './pages/app/Login.jsx';
import Verify from './pages/app/Verify.jsx';
import Layout from './pages/app/Layout.jsx';
import Overview from './pages/app/Overview.jsx';
import Devices from './pages/app/Devices.jsx';
import Activity from './pages/app/Activity.jsx';
import Settings from './pages/app/Settings.jsx';
import Feedback from './pages/app/Feedback.jsx';
import { getToken } from './api.js';

function RequireAuth({ children }) {
  const location = useLocation();
  if (!getToken()) return <Navigate to="/app/login" state={{ from: location }} replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <div className="frost-bg" />
      <div className="frost-grid" />
      <Routes>
        {/* Public site */}
        <Route path="/" element={<Landing />} />
        <Route path="/library" element={<PromptLibrary />} />
        <Route path="/help" element={<Help />} />

        {/* Dashboard */}
        <Route path="/app/login" element={<Login />} />
        <Route path="/app/verify" element={<Verify />} />
        <Route path="/app" element={<RequireAuth><Layout /></RequireAuth>}>
          <Route index element={<Overview />} />
          <Route path="devices" element={<Devices />} />
          <Route path="activity" element={<Activity />} />
          <Route path="prompts" element={<Navigate to="/library" replace />} />
          <Route path="settings" element={<Settings />} />
          <Route path="feedback" element={<Feedback />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ToastProvider>
  );
}
