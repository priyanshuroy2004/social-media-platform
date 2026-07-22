import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Heart, MessageCircle, Play } from 'lucide-react';
import PostModal from '../components/PostModal';
import './Profile.css';

export default function HashtagPage() {
  const { hashtagName } = useParams();
  const navigate = useNavigate();
  const loggedInUserId = localStorage.getItem('user_id');
  
  const [hashtagData, setHashtagData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedPost, setSelectedPost] = useState(null);

  useEffect(() => {
    if (!loggedInUserId) {
      navigate('/login');
      return;
    }

    const fetchHashtag = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`http://127.0.0.1:8000/api/hashtags/${hashtagName}?viewer_id=${loggedInUserId}`);
        if (!res.ok) throw new Error('Hashtag not found');
        const data = await res.json();
        setHashtagData(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchHashtag();
  }, [hashtagName, loggedInUserId, navigate]);

  const handleFollowToggle = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/hashtags/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: parseInt(loggedInUserId),
          hashtag_id: hashtagData.hashtag_id
        })
      });
      const data = await response.json();
      if (response.ok) {
        setHashtagData(prev => ({
          ...prev,
          is_following: data.action === 'followed',
          followers: data.action === 'followed' ? prev.followers + 1 : prev.followers - 1
        }));
      }
    } catch (err) {
      console.error('Error toggling follow:', err);
    }
  };

  if (loading) return <div className="home-container"><Navbar /><div style={{textAlign: 'center', marginTop: '50px'}}>Loading hashtag...</div></div>;
  if (error) return <div className="home-container"><Navbar /><div style={{textAlign: 'center', color: 'red', marginTop: '50px'}}>{error}</div></div>;
  if (!hashtagData) return null;

  return (
    <div className="home-container">
      <Navbar />
      <div className="profile-wrapper">
        <header className="profile-header glass-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '2rem' }}>
          <div style={{ width: '80px', height: '80px', borderRadius: '50%', backgroundColor: 'var(--surface-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem', border: '2px solid var(--primary)' }}>
            <span style={{ fontSize: '2.5rem', fontWeight: 'bold', color: 'var(--primary)' }}>#</span>
          </div>
          <h1 className="profile-username" style={{ marginBottom: '1rem' }}>{hashtagData.hashtag_name}</h1>
          
          <div style={{ marginBottom: '1.5rem', color: 'var(--text-secondary)' }}>
            <strong>{hashtagData.posts.length}</strong> posts • <strong>{hashtagData.followers}</strong> followers
          </div>

          <button 
            className={`btn ${hashtagData.is_following ? 'btn-secondary' : 'btn-primary'}`} 
            onClick={handleFollowToggle}
            style={{ minWidth: '150px' }}
          >
            {hashtagData.is_following ? 'Following' : 'Follow'}
          </button>
        </header>

        <div className="profile-grid">
          {hashtagData.posts.length === 0 ? (
            <div className="no-posts" style={{gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)'}}>
              No posts for this hashtag yet.
            </div>
          ) : (
            hashtagData.posts.map(post => (
              <div key={post.post_id} className="profile-grid-item" style={{ cursor: 'pointer', position: 'relative' }} onClick={() => setSelectedPost(post)}>
                {post.video_url ? (
                  <>
                    <video src={post.video_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <div style={{ position: 'absolute', top: '10px', right: '10px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '50%', padding: '5px', display: 'flex' }}>
                      <Play size={16} color="white" fill="white" />
                    </div>
                  </>
                ) : (
                  <img src={post.photo_url || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500"} alt="Post" />
                )}
                <div className="profile-grid-overlay">
                  <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <Heart size={20} fill="white" color="white" />
                      <span style={{ fontWeight: 'bold', fontSize: '1.1rem', color: 'white' }}>{post.likes_count || 0}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <MessageCircle size={20} fill="white" color="white" />
                      <span style={{ fontWeight: 'bold', fontSize: '1.1rem', color: 'white' }}>{post.comments_count || 0}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {selectedPost && (
        <PostModal 
          post={selectedPost} 
          loggedInUserId={loggedInUserId} 
          onClose={() => setSelectedPost(null)} 
        />
      )}
    </div>
  );
}
