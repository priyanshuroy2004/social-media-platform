import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Compass, PlusSquare, Heart, User, LogOut, Search } from 'lucide-react';
import './Navbar.css';

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const loggedInUsername = localStorage.getItem('username');

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    localStorage.removeItem('user_id');
    navigate('/login');
  };

  return (
    <>
      <nav className="navbar glass-panel">
        <div className="navbar-container">
          <Link to="/" className="navbar-logo gradient-text">
            SocialVibe
          </Link>
          
          <div className="navbar-links">
            <Link to="/" className={`nav-icon ${path === '/' ? 'active' : ''}`}><Home size={24} /></Link>
            <Link to="/search" className={`nav-icon ${path === '/search' ? 'active' : ''}`}><Search size={24} /></Link>
            <Link to="/explore" className={`nav-icon ${path === '/explore' ? 'active' : ''}`}><Compass size={24} /></Link>
            <Link to="/create" className={`nav-icon ${path === '/create' ? 'active' : ''}`}><PlusSquare size={24} /></Link>
            <Link to="/notifications" className={`nav-icon ${path === '/notifications' ? 'active' : ''}`}><Heart size={24} /></Link>
            <Link to="/profile" className={`nav-icon ${path === '/profile' ? 'active' : ''}`}><User size={24} /></Link>
            
            <button className="nav-icon logout" onClick={() => setShowLogoutConfirm(true)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
              <LogOut size={22} />
            </button>
          </div>
        </div>
      </nav>

      {showLogoutConfirm && (
        <div className="modal-overlay" style={{position: 'fixed', top:0, left:0, right:0, bottom:0, backgroundColor: 'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex: 9999}}>
          <div className="glass-panel" style={{padding: '2rem', textAlign: 'center', borderRadius: '16px', maxWidth: '350px'}}>
            <h3 style={{marginBottom: '1rem', color: 'var(--text-primary)'}}>Log Out</h3>
            <p style={{marginBottom: '2rem', color: 'var(--text-secondary)'}}>Are you sure you want to log out of <strong>{loggedInUsername}'s</strong> account?</p>
            <div style={{display: 'flex', gap: '1rem', justifyContent: 'center'}}>
              <button className="btn btn-secondary" onClick={() => setShowLogoutConfirm(false)}>Cancel</button>
              <button className="btn btn-primary" style={{backgroundColor: 'var(--danger)', borderColor: 'var(--danger)'}} onClick={handleLogout}>Yes, Log Out</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
