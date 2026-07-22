import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { Settings, Edit2, Key, User as UserIcon, Heart, MessageCircle, Play } from 'lucide-react';
import PostModal from '../components/PostModal';
import './Profile.css';

export default function Profile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const loggedInUsername = localStorage.getItem('username');
  const loggedInUserId = localStorage.getItem('user_id');
  
  const [userData, setUserData] = useState(null);
  const [posts, setPosts] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [activeTab, setActiveTab] = useState('posts');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  const [showUsersModal, setShowUsersModal] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalUsers, setModalUsers] = useState([]);
  
  const [selectedPost, setSelectedPost] = useState(null);
  
  const [isEditing, setIsEditing] = useState(false);
  const [editBio, setEditBio] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  const targetUsername = username || loggedInUsername;

  useEffect(() => {
    if (!targetUsername) {
      navigate('/login');
      return;
    }

    const fetchProfile = async () => {
      setLoading(true);
      setError('');
      try {
        const promises = [
          fetch(`http://127.0.0.1:8000/api/users/${targetUsername}?viewer_id=${loggedInUserId}`),
          fetch(`http://127.0.0.1:8000/api/users/${targetUsername}/posts?viewer_id=${loggedInUserId}`)
        ];
        
        if (targetUsername === loggedInUsername) {
          promises.push(fetch(`http://127.0.0.1:8000/api/users/${targetUsername}/bookmarks?viewer_id=${loggedInUserId}`));
        }

        const responses = await Promise.all(promises);
        const profileRes = responses[0];
        const postsRes = responses[1];

        if (!profileRes.ok) throw new Error('User not found');
        
        const profileData = await profileRes.json();
        const postsData = await postsRes.ok ? await postsRes.json() : [];

        setUserData(profileData);
        setPosts(postsData);
        setEditBio(profileData.user.bio || '');

        if (targetUsername === loggedInUsername && responses[2]) {
           const bookmarksData = await responses[2].ok ? await responses[2].json() : [];
           setBookmarks(bookmarksData);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [targetUsername, navigate]);

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError('');
    setEditSuccess('');

    const formData = new FormData();
    formData.append('user_id', loggedInUserId);
    if (editBio) formData.append('bio', editBio);
    if (oldPassword) formData.append('old_password', oldPassword);
    if (newPassword) formData.append('new_password', newPassword);
    if (profilePhoto) formData.append('profile_photo', profilePhoto);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/users/edit', {
        method: 'PUT',
        body: formData
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || 'Failed to update profile');

      setEditSuccess('Profile updated successfully!');
      
      // Update local state by re-fetching profile to get new photo URL
      const profileRes = await fetch(`http://127.0.0.1:8000/api/users/${targetUsername}?viewer_id=${loggedInUserId}`);
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        setUserData(profileData);
      }
      
      setOldPassword('');
      setNewPassword('');
      setProfilePhoto(null);
      setTimeout(() => setIsEditing(false), 2000);
    } catch (err) {
      setEditError(err.message);
    }
  };

  const handleFollowToggle = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/api/users/follow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          follower_id: parseInt(loggedInUserId),
          followee_id: userData.user.user_id
        })
      });
      const data = await response.json();
      if (response.ok) {
        setUserData(prev => ({
          ...prev,
          is_following: data.action === 'followed',
          followers: data.action === 'followed' ? prev.followers + 1 : prev.followers - 1
        }));
      }
    } catch (err) {
      console.error('Error toggling follow:', err);
    }
  };

  const handleOpenUsersModal = async (type) => {
    setModalTitle(type === 'followers' ? 'Followers' : 'Following');
    setShowUsersModal(true);
    setModalUsers([]);

    try {
      const response = await fetch(`http://127.0.0.1:8000/api/users/${targetUsername}/${type}`);
      if (response.ok) {
        const data = await response.json();
        setModalUsers(data);
      }
    } catch (err) {
      console.error(`Failed to fetch ${type}:`, err);
    }
  };

  if (loading) return <div className="home-container"><Navbar /><div style={{textAlign: 'center', marginTop: '50px'}}>Loading profile...</div></div>;
  if (error) return <div className="home-container"><Navbar /><div style={{textAlign: 'center', color: 'red', marginTop: '50px'}}>{error}</div></div>;
  if (!userData) return null;

  const isOwnProfile = loggedInUsername === targetUsername;

  return (
    <div className="home-container">
      <Navbar />
      <div className="profile-wrapper">
        <header className="profile-header glass-panel">
          <div className="profile-avatar-container">
            {userData.user.profile_photo_url ? (
              <img src={userData.user.profile_photo_url} alt={userData.user.username} className="profile-avatar" />
            ) : (
              <div className="profile-avatar-placeholder"><UserIcon size={40} /></div>
            )}
          </div>
          
          <div className="profile-info">
            <div className="profile-title-row">
              <h1 className="profile-username">{userData.user.username}</h1>
              {isOwnProfile ? (
                <button className="btn btn-secondary edit-btn" onClick={() => setIsEditing(!isEditing)}>
                  <Settings size={18} /> Edit Profile
                </button>
              ) : (
                <button 
                  className={`btn ${userData.is_following ? 'btn-secondary' : 'btn-primary'} edit-btn`} 
                  onClick={handleFollowToggle}
                >
                  {userData.is_following ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            <div className="profile-stats">
              <span><strong>{userData.posts_count}</strong> posts</span>
              <span onClick={() => handleOpenUsersModal('followers')} style={{cursor: 'pointer'}}><strong>{userData.followers}</strong> followers</span>
              <span onClick={() => handleOpenUsersModal('following')} style={{cursor: 'pointer'}}><strong>{userData.following}</strong> following</span>
            </div>

            <div className="profile-bio">
              {userData.user.bio ? <p>{userData.user.bio}</p> : <p style={{color: 'var(--text-secondary)'}}>No bio yet.</p>}
            </div>
          </div>
        </header>

        {isEditing && isOwnProfile && (
          <div className="glass-panel edit-profile-section">
            <h2 className="gradient-text" style={{marginBottom: '1rem'}}>Edit Profile</h2>
            {editError && <div style={{ color: '#ef4444', marginBottom: '1rem' }}>{editError}</div>}
            {editSuccess && <div style={{ color: '#10b981', marginBottom: '1rem' }}>{editSuccess}</div>}
            
            <form onSubmit={handleEditSubmit} className="auth-form" style={{ maxWidth: '400px', margin: '0 auto' }}>
              <div className="input-group">
                <label className="input-label">Profile Photo</label>
                <input 
                  type="file" 
                  accept="image/*"
                  onChange={e => setProfilePhoto(e.target.files[0])}
                  style={{ color: 'var(--text-primary)', marginBottom: '1rem', width: '100%' }}
                />
              </div>

              <div className="input-group">
                <label className="input-label">Bio</label>
                <div className="input-icon-wrapper">
                  <Edit2 className="input-icon" size={18} />
                  <input 
                    type="text" 
                    className="input-field with-icon" 
                    value={editBio}
                    onChange={e => setEditBio(e.target.value)}
                    placeholder="Tell us about yourself"
                  />
                </div>
              </div>

              <h3 style={{margin: '1.5rem 0 1rem', fontSize: '1rem', color: 'var(--text-secondary)'}}>Change Password (Optional)</h3>
              
              <div className="input-group">
                <label className="input-label">Current Password</label>
                <div className="input-icon-wrapper">
                  <Key className="input-icon" size={18} />
                  <input 
                    type="password" 
                    className="input-field with-icon" 
                    value={oldPassword}
                    onChange={e => setOldPassword(e.target.value)}
                    placeholder="Enter current password to change"
                  />
                </div>
              </div>

              <div className="input-group">
                <label className="input-label">New Password</label>
                <div className="input-icon-wrapper">
                  <Key className="input-icon" size={18} />
                  <input 
                    type="password" 
                    className="input-field with-icon" 
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary" style={{width: '100%'}}>Save Changes</button>
            </form>
          </div>
        )}

        {isOwnProfile && (
          <div className="profile-tabs" style={{ display: 'flex', justifyContent: 'center', gap: '2rem', borderBottom: '1px solid var(--surface-border)', marginBottom: '2rem', paddingBottom: '10px' }}>
            <button 
              onClick={() => setActiveTab('posts')} 
              style={{ background: 'none', border: 'none', color: activeTab === 'posts' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '10px 20px', cursor: 'pointer', borderBottom: activeTab === 'posts' ? '2px solid var(--primary)' : 'none', fontWeight: 'bold' }}>
              Posts
            </button>
            <button 
              onClick={() => setActiveTab('bookmarks')} 
              style={{ background: 'none', border: 'none', color: activeTab === 'bookmarks' ? 'var(--text-primary)' : 'var(--text-secondary)', padding: '10px 20px', cursor: 'pointer', borderBottom: activeTab === 'bookmarks' ? '2px solid var(--primary)' : 'none', fontWeight: 'bold' }}>
              Bookmarks
            </button>
          </div>
        )}

        <div className="profile-grid">
          {activeTab === 'posts' ? (
            posts.length === 0 ? (
              <div className="no-posts" style={{gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)'}}>
                No posts yet.
              </div>
            ) : (
              posts.map(post => (
                <div key={post.post_id} className="profile-grid-item" onClick={() => setSelectedPost(post)} style={{ cursor: 'pointer', position: 'relative' }}>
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
            )
          ) : (
            bookmarks.length === 0 ? (
              <div className="no-posts" style={{gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)'}}>
                No bookmarks yet.
              </div>
            ) : (
              bookmarks.map(post => (
                <div key={post.post_id} className="profile-grid-item" onClick={() => setSelectedPost(post)} style={{ cursor: 'pointer', position: 'relative' }}>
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
            )
          )}
        </div>
      </div>

      {/* Users Modal */}
      {showUsersModal && (
        <div className="modal-overlay" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={() => setShowUsersModal(false)}>
          <div className="modal-content glass-panel" style={{ width: '90%', maxWidth: '400px', maxHeight: '80vh', display: 'flex', flexDirection: 'column', padding: '1.5rem', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--surface-border)', paddingBottom: '0.5rem' }}>
              <h3 style={{ margin: 0 }}>{modalTitle}</h3>
              <button onClick={() => setShowUsersModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '1.5rem' }}>&times;</button>
            </div>
            <div style={{ overflowY: 'auto', flexGrow: 1 }}>
              {modalUsers.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '2rem 0' }}>No users found.</p>
              ) : (
                modalUsers.map(u => (
                  <div key={`${u.type || 'user'}-${u.id || u.user_id}`} style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem', cursor: 'pointer', padding: '0.5rem', borderRadius: '8px', transition: 'background-color 0.2s' }} onClick={() => { 
                    setShowUsersModal(false); 
                    if (u.type === 'hashtag') {
                      navigate(`/hashtag/${u.username}`);
                    } else {
                      navigate(`/profile/${u.username}`); 
                    }
                  }}>
                    {u.type === 'hashtag' ? (
                      <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 'bold' }}>
                        #
                      </div>
                    ) : u.profile_photo_url ? (
                      <img src={u.profile_photo_url} alt={u.username} style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: 'var(--surface-border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <UserIcon size={20} />
                      </div>
                    )}
                    <div>
                      <div style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>
                        {u.type === 'hashtag' ? `#${u.username}` : u.username}
                      </div>
                      {u.bio && <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>{u.bio}</div>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {selectedPost && (
        <PostModal 
          post={selectedPost} 
          loggedInUserId={loggedInUserId} 
          onClose={() => setSelectedPost(null)} 
          onDelete={(postId) => {
            setPosts(prev => prev.filter(p => p.post_id !== postId));
            setBookmarks(prev => prev.filter(p => p.post_id !== postId));
            setSelectedPost(null);
          }}
        />
      )}
    </div>
  );
}
