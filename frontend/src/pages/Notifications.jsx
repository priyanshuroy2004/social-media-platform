import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { User, Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const loggedInUserId = localStorage.getItem('user_id');
  const navigate = useNavigate();

  useEffect(() => {
    if (!loggedInUserId) {
      navigate('/login');
      return;
    }

    const fetchNotifications = async () => {
      try {
        const response = await fetch(`http://127.0.0.1:8000/api/notifications/${loggedInUserId}`);
        if (response.ok) {
          const data = await response.json();
          setNotifications(data);
        }
      } catch (err) {
        console.error("Failed to fetch notifications:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchNotifications();
  }, [loggedInUserId, navigate]);

  const handleFollowBack = async (senderId, index) => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/users/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          follower_id: parseInt(loggedInUserId),
          followee_id: senderId
        })
      });
      
      const data = await response.json();
      if (response.ok && data.action === 'followed') {
        // Update the UI immediately
        const newNotifs = [...notifications];
        newNotifs[index].is_following_back = 1;
        setNotifications(newNotifs);
      }
    } catch (err) {
      console.error('Error following back:', err);
    }
  };

  return (
    <div className="home-container">
      <Navbar />
      <div className="glass-panel" style={{ padding: '2rem', width: '100%', maxWidth: '600px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '2rem' }}>
          <Bell className="gradient-text" size={28} />
          <h1 className="gradient-text" style={{ margin: 0 }}>Notifications</h1>
        </div>
        
        {loading && <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Loading notifications...</div>}
        
        {!loading && notifications.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem' }}>
            You have no new notifications.
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {!loading && notifications.map((notif, index) => (
            <div key={notif.id} style={{
              display: 'flex', 
              alignItems: 'center', 
              padding: '16px', 
              borderRadius: '12px',
              backgroundColor: notif.is_read ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.08)',
              border: '1px solid var(--surface-border)'
            }}>
              
              <div 
                onClick={() => navigate(`/profile/${notif.sender_username}`)}
                style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}
              >
                {notif.sender_photo ? (
                  <img 
                    src={notif.sender_photo} 
                    alt={notif.sender_username} 
                    style={{ width: '45px', height: '45px', borderRadius: '50%', marginRight: '15px', objectFit: 'cover', border: '2px solid var(--primary)' }} 
                  />
                ) : (
                  <div style={{ width: '45px', height: '45px', borderRadius: '50%', backgroundColor: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '15px', border: '2px solid var(--primary)' }}>
                    <User size={20} color="var(--text-secondary)" />
                  </div>
                )}
              </div>

              <div style={{ flexGrow: 1 }}>
                <p style={{ margin: '0 0 4px 0', fontSize: '0.95rem' }}>
                  <strong 
                    style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/profile/${notif.sender_username}`)}
                  >
                    {notif.sender_username}
                  </strong> {notif.type === 'follow' ? 'started following you.' : notif.message}
                </p>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {new Date(notif.created_at).toLocaleDateString()}
                </span>
              </div>

              {notif.type === 'follow' && notif.is_following_back === 0 && (
                <button 
                  className="btn btn-primary" 
                  style={{ padding: '6px 16px', fontSize: '0.85rem' }}
                  onClick={() => handleFollowBack(notif.sender_id, index)}
                >
                  Follow Back
                </button>
              )}
              
              {notif.type === 'follow' && notif.is_following_back > 0 && (
                <button 
                  className="btn btn-secondary" 
                  style={{ padding: '6px 16px', fontSize: '0.85rem', cursor: 'default' }}
                  disabled
                >
                  Following
                </button>
              )}

            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
