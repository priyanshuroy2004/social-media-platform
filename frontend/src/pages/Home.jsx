import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Post from '../components/Post';
import { useNavigate, Link } from 'react-router-dom';
import { UserPlus, User } from 'lucide-react';

export default function Home() {
  const [posts, setPosts] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const loggedInUserId = localStorage.getItem('user_id');
  const navigate = useNavigate();

  useEffect(() => {
    if (!loggedInUserId) {
      navigate('/login');
      return;
    }

    const fetchFeedAndSuggestions = async () => {
      try {
        const [feedResponse, suggestionsResponse] = await Promise.all([
          fetch(`http://127.0.0.1:8000/api/feed/${loggedInUserId}`),
          fetch(`http://127.0.0.1:8000/api/users/${loggedInUserId}/suggested`)
        ]);
        
        if (feedResponse.ok) {
          const data = await feedResponse.json();
          setPosts(data);
        }
        
        if (suggestionsResponse.ok) {
          const suggestions = await suggestionsResponse.json();
          setSuggestedUsers(suggestions);
        }
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchFeedAndSuggestions();
  }, [loggedInUserId, navigate]);

  return (
    <div className="home-container">
      <Navbar />
      
      <div className="home-layout" style={{ display: 'flex', justifyContent: 'center', position: 'relative', width: '100%' }}>
        <main className="feed-container">
          {loading && <div style={{ textAlign: 'center', marginTop: '2rem', color: 'var(--text-secondary)' }}>Loading feed...</div>}
          
          {!loading && posts.length === 0 && (
            <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
              <h2 className="gradient-text">Welcome to SocialVibe!</h2>
              <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>
                Your feed is empty. Follow some users or create a new post to get started!
              </p>
            </div>
          )}

          {!loading && posts.map(post => (
            <Post key={post.post_id} post={post} loggedInUserId={loggedInUserId} onDelete={(postId) => setPosts(prev => prev.filter(p => p.post_id !== postId))} />
          ))}
        </main>

        <aside className="suggestions-container" style={{ position: 'fixed', top: '90px', left: '50%', transform: 'translateX(260px)', width: '320px' }}>
          {!loading && suggestedUsers.length > 0 && (
            <div>
              <h3 style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '16px', paddingLeft: '8px', fontWeight: '600' }}>Suggested for you</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {suggestedUsers.map(user => (
                  <div key={user.user_id} className="glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: '12px' }}>
                    <div 
                      style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer', overflow: 'hidden' }}
                      onClick={() => navigate(`/profile/${user.username}`)}
                    >
                      {user.profile_photo_url ? (
                        <img src={user.profile_photo_url} alt={user.username} style={{ width: '44px', height: '44px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0, border: '2px solid var(--primary)' }} />
                      ) : (
                        <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: 'var(--surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)', flexShrink: 0, border: '2px solid var(--primary)' }}>
                          <User size={20} />
                        </div>
                      )}
                      <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        <span style={{ fontWeight: '600', fontSize: '0.95rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.username}</span>
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>New to SocialVibe</span>
                      </div>
                    </div>
                    <Link 
                      to={`/profile/${user.username}`}
                      style={{ color: 'var(--primary)', fontWeight: '600', fontSize: '0.85rem', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <UserPlus size={16} /> Follow
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
