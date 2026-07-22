import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import { useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, TrendingUp, Play } from 'lucide-react';
import PostModal from '../components/PostModal';
import './Profile.css'; 

export default function Explore() {
  const [trendingData, setTrendingData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState(null);
  const navigate = useNavigate();
  const loggedInUserId = localStorage.getItem('user_id');

  useEffect(() => {
    let isMounted = true;
    
    const fetchTrending = async () => {
      try {
        const url = loggedInUserId 
          ? `http://127.0.0.1:8000/api/explore/trending?viewer_id=${loggedInUserId}`
          : 'http://127.0.0.1:8000/api/explore/trending';
        const response = await fetch(url);
        if (response.ok) {
          const data = await response.json();
          if (isMounted) setTrendingData(data);
        }
      } catch (err) {
        console.error("Failed to fetch trending:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    
    fetchTrending();
    
    // Keep updating the explore section every 15 seconds
    const interval = setInterval(fetchTrending, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [loggedInUserId]);

  return (
    <div className="home-container">
      <Navbar />
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem 1rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
          <h1 className="gradient-text" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
            <TrendingUp size={32} /> Explore
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.5rem' }}>Discover top posts from trending hashtags.</p>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>Loading trends...</div>
        ) : trendingData.length === 0 ? (
          <div style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>No trending posts yet. Add hashtags to your posts!</div>
        ) : (
          trendingData.map((trend, index) => (
            <div key={trend.hashtag_id} className="glass-panel" style={{ marginBottom: '3rem', padding: '1.5rem', borderRadius: '16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 
                  style={{ color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}
                  onClick={() => navigate(`/hashtag/${trend.hashtag_name}`)}
                >
                  <span style={{ fontSize: '1.2rem', color: 'var(--text-secondary)' }}>#{index + 1}</span>
                  <span style={{ fontSize: '1.8rem', marginLeft: '0.5rem' }}>#</span>{trend.hashtag_name}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>Trending</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{trend.usage_count} {trend.usage_count === 1 ? 'post' : 'posts'}</span>
                </div>
              </div>
              
              <div className="profile-grid">
                {trend.posts.map(post => (
                  <div key={post.post_id} className="profile-grid-item" onClick={() => setSelectedPost(post)}>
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
                          <Heart size={16} fill="white" color="white" />
                          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: 'white' }}>{post.likes_count || 0}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <MessageCircle size={16} fill="white" color="white" />
                          <span style={{ fontWeight: 'bold', fontSize: '0.9rem', color: 'white' }}>{post.comments_count || 0}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {trend.posts.length >= 6 && (
                <div style={{ textAlign: 'center', marginTop: '1.5rem' }}>
                  <button 
                    className="btn btn-secondary" 
                    onClick={() => navigate(`/hashtag/${trend.hashtag_name}`)}
                  >
                    View all #{trend.hashtag_name} posts
                  </button>
                </div>
              )}
            </div>
          ))
        )}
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
