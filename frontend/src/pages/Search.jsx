import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { Search as SearchIcon, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Search() {
  const [query, setQuery] = useState('');
  const [userResults, setUserResults] = useState([]);
  const [hashtagResults, setHashtagResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Only search if there's a query
    if (!query) {
      setUserResults([]);
      setHashtagResults([]);
      return;
    }

    // Debounce the search to not overwhelm the backend
    const delayDebounceFn = setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`http://127.0.0.1:8000/api/search/all?query=${encodeURIComponent(query)}`);
        if (response.ok) {
          const data = await response.json();
          setUserResults(data.users || []);
          setHashtagResults(data.hashtags || []);
        }
      } catch (err) {
        console.error("Failed to search users:", err);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  return (
    <div className="home-container">
      <Navbar />
      <div className="glass-panel" style={{ padding: '2rem', width: '100%', maxWidth: '600px' }}>
        <h1 className="gradient-text" style={{ textAlign: 'center', marginBottom: '2rem' }}>Search Users</h1>
        
        <div className="input-group" style={{ marginBottom: '2rem' }}>
          <div className="input-icon-wrapper">
            <SearchIcon className="input-icon" size={18} />
            <input 
              type="text" 
              className="input-field with-icon" 
              placeholder="Search for a username..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div className="search-results">
          {loading && <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Searching...</div>}
          
          {!loading && query && userResults.length === 0 && hashtagResults.length === 0 && (
            <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
              No results found matching "{query}"
            </div>
          )}

          {!loading && hashtagResults.length > 0 && (
            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', paddingLeft: '12px' }}>Hashtags</h3>
              {hashtagResults.map(hash => (
                <div 
                  key={hash.hashtag_id} 
                  onClick={() => navigate(`/hashtag/${hash.hashtag_name}`)}
                  style={{
                    display: 'flex', 
                    alignItems: 'center', 
                    padding: '12px', 
                    borderBottom: '1px solid var(--surface-border)',
                    cursor: 'pointer',
                    transition: 'background 0.2s',
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '12px', fontSize: '1.2rem', fontWeight: 'bold', color: 'var(--primary)' }}>
                    #
                  </div>
                  <span style={{ fontWeight: '600' }}>{hash.hashtag_name}</span>
                </div>
              ))}
            </div>
          )}

          {!loading && userResults.length > 0 && (
            <div>
              <h3 style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', paddingLeft: '12px' }}>Users</h3>
              {userResults.map(user => (
                <div 
                  key={user.user_id} 
                  onClick={() => navigate(`/profile/${user.username}`)}
                  style={{
                    display: 'flex', 
                    alignItems: 'center', 
                    padding: '12px', 
                    borderBottom: '1px solid var(--surface-border)',
                    cursor: 'pointer',
                    transition: 'background 0.2s',
                  }}
                  onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'}
                  onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                >
                  {user.profile_photo_url ? (
                    <img 
                      src={user.profile_photo_url} 
                      alt={user.username} 
                      style={{ width: '40px', height: '40px', borderRadius: '50%', marginRight: '12px', objectFit: 'cover' }} 
                    />
                  ) : (
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '12px' }}>
                      <User size={20} color="var(--text-secondary)" />
                    </div>
                  )}
                  <span style={{ fontWeight: '600' }}>{user.username}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
